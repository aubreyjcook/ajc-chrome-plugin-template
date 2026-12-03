# Architecture

A Chrome extension is several programs that share a package and a storage area, and that do not share a JavaScript heap. The sample keeps settings in `chrome.storage.sync` and uses messages only when one context needs an answer from another.

```mermaid
flowchart LR
  popup[Popup]
  options[OptionsPage]
  worker[ServiceWorker]
  content[ContentScript]
  storage[chrome.storage.sync]
  page[HostPage]
  popup -->|tabs.sendMessage GET_PAGE_INFO| content
  popup -->|runtime.sendMessage PING| worker
  options -->|read and write settings| storage
  popup -->|read and write settings| storage
  content -->|read settings| storage
  worker -->|seed defaults and badge| storage
  content -->|shadow banner| page
```

## The four contexts

| Context | Source | Lifetime | Can touch the page DOM |
| --- | --- | --- | --- |
| Service worker | `src/background/index.ts` | Starts when an event arrives, then Chrome may stop it | No |
| Popup | `src/popup/` | While the toolbar popup is open | No |
| Options page | `src/options/` | While that tab is open | No |
| Content script | `src/content/` | From injection until the page navigates or the frame unloads | Yes, the DOM only |

Extension pages and the service worker can use `chrome.*` APIs allowed by the manifest. A content script can use a smaller set (`runtime`, `storage`, and messaging) plus the page DOM. It cannot use `chrome.action`, `chrome.tabs`, or most other extension APIs. If a feature needs one of those, do the work in the service worker and message it.

The content script and the page share the DOM and do not share JavaScript objects. A `const` in the content script is invisible to the page, and the page's libraries are invisible to the content script. `window.fetch` in the content script is the extension's fetch, subject to host permissions, not the page's fetch.

## What runs, and when

There is no single `main()` for the extension.

**First install, and the first wake-up.** Chrome starts the service worker to deliver `chrome.runtime.onInstalled`. The sample also calls `start()` at the top of the worker module, so the same setup runs whenever the worker starts:

1. If `chrome.storage.sync` has no `settings` key, write `DEFAULT_SETTINGS`.
2. Read settings back and set the toolbar badge to `ON` or to an empty string.

Writing defaults from the worker, instead of from the popup, means the banner is correct even if the user never opens the popup. `getSettings()` in `src/shared/settings.ts` still returns those defaults in memory if it is called before the write lands, so the content script can render on the first page load.

**Browser startup.** Chrome does not keep the worker alive across browser restarts. It starts the worker again when something happens (an event, a message, an extension page opening). Badge text itself is stored by Chrome and survives. The sample sets it again on startup so it matches storage after an update.

**A matching page loads.** Chrome injects the content script at `document_idle`. The script reads settings and either mounts the shadow banner or removes it. It stays alive until navigation.

**The user clicks the toolbar icon.** Chrome opens the popup. Because the user invoked the action, `activeTab` applies to that tab for this gesture. The popup reads settings, asks the content script for the page title and URL, and pings the worker.

**The user edits options.** The options page writes `settings`. Every context that listens to `chrome.storage.onChanged` sees the change: the content script redraws the banner, and the worker updates the badge. The page does not reload.

## The service worker goes idle

Manifest V3 workers are event-driven. Chrome stops the worker after a short idle period (on the order of 30 seconds, and sooner under memory pressure). Module-level variables disappear with it. The sample does not keep state in the worker. Settings are in `chrome.storage.sync`, which is the state that survives.

Consequences:

- Do not hold timers, caches, or open connections in global variables and expect them later.
- `onInstalled` is for one-time setup, not for "the browser is running."
- A port from `chrome.runtime.connect` keeps the worker alive only while the port is connected. The sample does not need a port. Request/response messages are enough.
- Async work must finish in the event that started it. The sample's `onMessage` handler answers `PING` synchronously. If you add an async handler, return `true` from the listener so the message channel stays open until you call `sendResponse`.

## Storage is the source of truth

`src/shared/settings.ts` is the only module that reads and writes the `settings` key.

```ts
export interface Settings {
  enabled: boolean
  bannerText: string
}

export const SETTINGS_KEY = 'settings'
```

`getSettings()` always returns a complete `Settings` object. Missing or malformed stored values fall back field by field to `DEFAULT_SETTINGS`. `setSettings(patch)` reads, merges, and writes the whole object so a caller cannot persist a partial record by accident.

`chrome.storage.sync` is available in every context, including the content script, once the `storage` permission is granted. Synced storage follows the user when they are signed into Chrome, with quotas (8 KB per item, on the order of 100 KB total). The sample's payload is one small object. Use `chrome.storage.local` instead when the data is large, sensitive, or should stay on this profile. The call shape is the same. Change the area in `getSettings`, `setSettings`, and every `onChanged` filter that checks `area !== 'sync'`.

`chrome.storage.session` lasts until the browser closes and is not visible to content scripts unless you set `setAccessLevel`. The sample does not use it.

Prefer storage over messages for data the UI displays. The popup can close mid-message. Storage writes are still there when it opens again.

## Messages

`src/shared/messages.ts` defines a closed set of requests:

| Request | Sender | Receiver | Response |
| --- | --- | --- | --- |
| `{ type: 'PING' }` | Popup, via `chrome.runtime.sendMessage` | Service worker | `{ type: 'PONG' }` |
| `{ type: 'GET_PAGE_INFO' }` | Popup, via `chrome.tabs.sendMessage` | Content script in the active tab | `{ type: 'PAGE_INFO', title, url }` |

Failures become `{ type: 'ERROR', error }` instead of a thrown error, so popup code can render them. `sendToActiveTab` turns Chrome's "Receiving end does not exist" into a short explanation. That error means the content script is not on the tab: the URL does not match, the page is a Chrome page, or the extension was reloaded and the old page still has the previous content script.

Two delivery rules matter:

- `chrome.runtime.sendMessage` delivers to the service worker and to extension pages, and also to content scripts of this extension. Each listener must ignore types it does not handle and must not call `sendResponse` for those. The sample's content script returns immediately unless the type is `GET_PAGE_INFO`. The worker returns immediately unless the type is `PING`.
- `chrome.tabs.sendMessage` delivers only to content scripts in that tab. The worker does not see it.

Listeners type-narrow with `isExtensionRequest` before reading `message.type`. Do not trust the shape of a message just because it came from `chrome.runtime`. A future content script on a hostile page cannot spoof extension messages into `onMessage` (Chrome only delivers extension messages there), but a sloppy cast still hides bugs. The guards are cheap.

The popup does not message anyone to toggle the banner. It calls `setSettings`. The content script is subscribed to storage. That keeps "what should the banner do?" in one place.

## How the banner is mounted

`src/content/banner.ts` creates one host element, `#chrome-plugin-template-banner`, on `document.documentElement`. The host is zero-size and `pointer-events: none`, so it does not participate in the page's layout. The visible bar lives in an open shadow root, `position: fixed` against the viewport, with `pointer-events: auto` so the bar itself can be hit if you later add buttons.

`renderBanner` updates the text if the host is already there. `removeBanner` removes the host. Calling `renderBanner` again after a removal creates a new host. Storage changes call one or the other from `applySettings` in `src/content/index.ts`.

Use a shadow root for UI you inject into pages. A stylesheet listed on the content script (`content_scripts[].css`) is simpler for tiny style tweaks to the page's own elements, and those rules share the page's cascade. The sample does not ship a content-script CSS file because the banner must not fight the page.

## What each file is for

| File | Role |
| --- | --- |
| `manifest.config.ts` | Permissions, matches, and entrypoints. |
| `src/shared/settings.ts` | The settings type and the only storage access. |
| `src/shared/messages.ts` | Message types, guards, and send helpers. |
| `src/background/index.ts` | Install-time defaults, badge, `PING`. |
| `src/content/index.ts` | Apply settings and answer `GET_PAGE_INFO`. |
| `src/content/banner.ts` | Shadow DOM for the banner. |
| `src/popup/` | Toggle and page info. |
| `src/options/` | Edit both settings with an explicit save. |

Shared modules may call `chrome.*`. They run inside whichever entry imported them, so a helper that calls `chrome.action` will throw if a content script imports it. Keep privileged calls in the worker or in an extension page, and keep `src/shared/` limited to APIs every importer is allowed to use (`storage` and `runtime` in this template).
