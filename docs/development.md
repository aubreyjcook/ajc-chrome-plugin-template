# Development

Use the sample as the skeleton, then replace the banner with the thing your plugin does. The usual order is: identity, where the code runs, permissions, then one feature end to end. Build each feature the way the banner is built: settings in `src/shared/settings.ts` if the UI has to remember something, a message in `src/shared/messages.ts` only if one context needs an answer from another, and the side effect in the context that is allowed to perform it.

Run `npm run dev`, keep `dist/` loaded as an unpacked extension, and use the reload rules in [Setup](setup.md).

## Rename the extension

In `package.json`, change `name`, `description`, and `version`. The manifest copies all three.

`name` must stay a valid npm package name if you leave the manifest wired to `pkg.name`: lowercase, hyphens, no spaces. That string is the toolbar label and the zip file name (`npm run package` writes `<name>-<version>.zip`).

For a toolbar title with spaces or punctuation, set the manifest field yourself and stop reading it from the package name:

```ts
name: 'My Extension',
description: pkg.description,
version: pkg.version,
```

Reload the extension after a manifest change. Chrome keeps the previous name until you do.

Replace `public/icons/icon-16.png`, `icon-32.png`, `icon-48.png`, and `icon-128.png`. Keep the filenames, or update both `icons` and `action.default_icon` in `manifest.config.ts`.

Search the repo for `chrome-plugin-template` and `Hello from the extension` and replace the leftovers: the banner host id in `src/content/banner.ts`, the default banner text, and the HTML document titles.

## Narrow where the content script runs

In `manifest.config.ts`, replace the sample matches before you treat this as your extension:

```ts
content_scripts: [
  {
    matches: ['https://example.com/*'],
    js: ['src/content/index.ts'],
  },
],
```

Reload the extension, then load a URL that should match and one that should not. A content script that "does nothing" is usually a match pattern that does not cover the URL you are looking at, including the scheme (`https` vs `http`) or a missing `/*`.

If your plugin should not touch the page until the user clicks the toolbar button, delete `content_scripts` and inject from the popup with `chrome.scripting.executeScript` under the `activeTab` and `scripting` permissions. That is a different architecture from this sample. Keep the declared content script if the page should update in the background, the way the banner does.

## Add a setting

Settings are one object under the `settings` key. Adding a field is four edits.

1. Extend the type and the default in `src/shared/settings.ts`.

```ts
export interface Settings {
  enabled: boolean
  bannerText: string
  accent: string
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  bannerText: 'Hello from the extension',
  accent: '#1d4ed8',
}
```

2. Teach `readSettings` about the field, including a fallback when the stored object predates it. Existing users will have a saved object without `accent`. The fallback is what makes an update safe.

3. Add a control to `src/options/index.html` and read it in the submit handler in `src/options/main.ts`. `setSettings` accepts a partial object and merges it, so you can pass the new field next to the ones you already save.

4. Use the field where it takes effect. For a banner color, that is `renderBanner` in the content script. Read it inside `applySettings`, which already runs on load and on `chrome.storage.onChanged`.

Do not invent a second storage key for each feature. One object keeps `onChanged` simple: every listener already wakes up when `SETTINGS_KEY` changes. Split a key out only when a value is large or has a different lifetime (for example, a cache in `chrome.storage.local`).

The popup writes `enabled` immediately because a checkbox in a popup that closes on blur should not need a Save button. The options page saves on submit so a half-edited form is not published on each keystroke. Use the pattern that matches the control.

## Add a message

Add a message when the popup or options page needs data that only another context has, or when the worker must perform an API the caller cannot use.

1. Add a member to `ExtensionRequest` and a response type in `src/shared/messages.ts`.

```ts
export type ExtensionRequest =
  | { type: 'GET_PAGE_INFO' }
  | { type: 'PING' }
  | { type: 'SET_BADGE'; text: string }
```

2. Update `isExtensionRequest` so the new `type` passes the guard. A request that fails the guard is ignored by every listener.

3. Handle it in exactly one listener. If the worker should do it, extend the listener in `src/background/index.ts`. If the page should do it, extend the listener in `src/content/index.ts`. Return `false` after a synchronous `sendResponse`. Return `true` if you will call `sendResponse` later, including after any `await`, and call it exactly once.

4. Send it with the matching API. `chrome.runtime.sendMessage` for the worker. `chrome.tabs.sendMessage` for a content script. Add a helper next to `sendToBackground` and `sendToActiveTab` so callers do not reimplement the error envelope.

`chrome.runtime.sendMessage` is also delivered to content scripts. A listener that does not recognize the type must return without calling `sendResponse`. Otherwise two listeners answer one message and the sender gets an uncaught error.

## Add behavior on the page

Page changes belong in `src/content/`. Keep DOM construction in its own module when it grows past a few lines, the way `banner.ts` is separate from `index.ts`.

- Prefer a shadow root for anything that looks like extension UI.
- To restyle an element the page already has, a content-script CSS file is enough. Add it with a `css` array on the same `content_scripts` entry (`css: ['src/content/page.css']`). Those rules are in the page's world and can be overridden by the page.
- To run in the page's own JavaScript world (to see page variables, or to patch a page function), set `world: 'MAIN'` on that content script. MAIN-world scripts do not get the extension's isolated `chrome.runtime` messaging in the same way, and CRXJS hot reload does not cover them. Most plugins never need this. The sample stays in the default isolated world.
- Listen for page updates you care about (`MutationObserver`, navigation events) in the content script. Do not poll from the service worker. The worker is the wrong lifetime, and it cannot see the DOM.

## Add another extension page

A new HTML page is a new manifest entry, not a new Vite input.

Side panel, as a pattern for any extra page:

1. Create `src/sidepanel/index.html`, `main.ts`, and `styles.css` on the same pattern as `src/options/`. Module script, no inline JavaScript.
2. Add the permission and the page to `manifest.config.ts`.

```ts
permissions: ['storage', 'activeTab', 'sidePanel'],
side_panel: {
  default_path: 'src/sidepanel/index.html',
},
```

3. Reload the extension. Chrome registers the side panel from the manifest. Open it from the toolbar context menu, or call `chrome.sidePanel.open` from a user gesture in the popup.
4. Import `getSettings` and the message helpers the same way the popup does. The side panel is an extension page: it may use `chrome.tabs` and `chrome.action`, and it may not touch a page's DOM except through a content script.

The same steps apply to a DevTools page (`devtools_page`) or any other HTML entry the manifest can name. If the manifest does not point at the HTML file, the file is not part of the extension.

## Where `chrome` may be used

`src/shared/` is bundled into every entry that imports it. Only call APIs that all of those entries are allowed to call.

| API | Worker | Popup and options | Content script |
| --- | --- | --- | --- |
| `chrome.storage` | Yes | Yes | Yes |
| `chrome.runtime.sendMessage` / `onMessage` | Yes | Yes | Yes |
| `chrome.runtime.openOptionsPage` | No | Yes | No |
| `chrome.tabs` | Yes | Yes | No |
| `chrome.action` | Yes | Yes | No |

The sample follows that table. The badge is updated in the worker. The content script never imports a function that calls `chrome.action`.

## Failures you will hit

**Extension context invalidated.** The extension was reloaded, or updated, while a page still had the old content script. The next `chrome.runtime` or `chrome.storage` call from that script throws this. Refresh the page. You cannot recover the old script. A `try/catch` around storage reads is worth it once your content script does more than the sample, so a stale page fails quietly instead of throwing in the page console.

**The popup cannot see the tab URL.** `chrome.tabs.query` without the `tabs` permission returns the active tab's `id` and omits `url` and `title`, except through `activeTab` right after a user gesture. The sample does not read `tab.url`. It asks the content script, which can see `location.href` for a page it was injected into. If you need the URL of tabs the user did not click the extension on, add the `tabs` permission and accept the extra warning, or restrict yourself to `activeTab`.

**The content script does not run.** Match pattern, wrong scheme, or a page Chrome blocks (`chrome://`, Web Store, most PDF viewer URLs). Confirm the built manifest: open `dist/manifest.json` and read `content_scripts[0].matches`. Then look at the page URL you actually loaded.

**The service worker looks dead.** Idle workers show as inactive on `chrome://extensions`. That is normal. Click the service worker link to wake it and open its console. A syntax error or an uncaught exception during startup keeps it inactive. `npm run typecheck` does not execute the worker. The console does.

**Hot reload did not pick up a permission or a new file.** Manifest changes need an extension reload. A brand-new content script file does nothing until it is listed under `content_scripts` and the extension is reloaded.

**Inline script refused to run.** Extension pages block inline scripts. Move the code into the module file referenced by the HTML.

**A shared helper throws in the content script only.** The helper calls an API from the worker column above. Move that call into `src/background/` and message it.
