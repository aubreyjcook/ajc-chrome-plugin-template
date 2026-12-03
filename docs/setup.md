# Setup

This is the initialization path: install dependencies, produce a `dist/` folder Chrome can load, and keep that folder in sync while you edit.

## Prerequisites

- Node.js 20 or newer. The `engines` field in `package.json` records that requirement. Check with `node -v`.
- npm, which ships with Node.
- A current Chrome. The template targets Manifest V3, which Chrome requires for new extensions. Edge can load the same unpacked folder. Firefox is not a target of this template.

Clone the repository, then work from its root. Every command below assumes that directory.

## Install

```bash
npm install
```

That installs Vite, CRXJS, TypeScript, `chrome-types`, ESLint, and the zip tool. It does not download Chrome and it does not register the extension.

## Two builds, one output folder

Both commands write the extension to `dist/`.

| Command | When to use it |
| --- | --- |
| `npm run dev` | Day to day. Vite stays running, rebuilds on save, and CRXJS tries to reload the extension. |
| `npm run build` | A production build with minified bundles. Use this before you zip the extension. `npm run package` runs it for you. |

`dist/` is gitignored. It is a build product, not source. Load that folder in Chrome. Do not load the repository root. The root has `manifest.config.ts`, not the `manifest.json` Chrome reads.

The first time you start the dev server, wait until Vite prints that it is ready before you load the extension. Chrome reads whatever is in `dist/` at the moment you click **Load unpacked**.

## Load the unpacked extension

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the `dist/` directory inside this project.
5. Pin the extension from the puzzle-piece menu so the toolbar button stays visible.

Confirm the card on `chrome://extensions` shows the name and version from `package.json` (`chrome-plugin-template` and `0.1.0` in the stock template). If the name is wrong, you loaded an old `dist/` or a different folder.

## Try the sample

1. Open a normal page such as `https://example.com`. The content script does not run on `chrome://` pages, the Chrome Web Store, or most built-in PDF viewer pages.
2. A blue banner at the top of the page reads `Hello from the extension`.
3. Click the toolbar button. The popup shows the page title, the URL, and a **Show banner** checkbox. The badge on the icon reads `ON`.
4. Clear the checkbox. The badge clears and the banner disappears without a page refresh.
5. Click **Extension options**. Change the banner text, save, and go back to the page. The banner updates while the page stays open.

The banner is drawn in a shadow root, so the page's CSS does not restyle it and the banner's CSS does not leak into the page.

## What reloads by itself

CRXJS hooks the dev server so Chrome picks up many edits without another **Load unpacked**.

| You changed | What to expect |
| --- | --- |
| Popup or options HTML, CSS, or TypeScript | The page hot-reloads the next time it is open. Close the popup and open it again if it looks stale. |
| Content script | Reload the web page. The script is injected when that page loads. |
| Service worker | Chrome often needs the reload button on the extension card. The worker has no DOM, and a replaced worker does not keep running in the old one. |
| `manifest.config.ts` (permissions, matches, new pages) | Reload the extension from `chrome://extensions`. A permission change is not applied to an already loaded extension until you do. |

If the popup says the service worker is not responding, or the page never got the new content script, click the reload control on the extension card and refresh the web page. That is the reliable reset.

The dev server's CORS setting allows `chrome-extension://` origins to reach Vite. That is what lets the popup and the options page hot-reload. It is not part of the extension you ship. `npm run build` does not start a server.

## Checks before you commit

```bash
npm run typecheck
npm run lint
npm run build
```

`typecheck` runs `tsc` twice: once for `src/` (`tsconfig.json`) and once for `vite.config.ts` and `manifest.config.ts` (`tsconfig.node.json`).

## When the first load fails

**Chrome says the manifest is missing or unreadable.** You selected the repository root, or `dist/` was empty because the dev server had not finished. Select `dist/` after Vite is ready.

**There is no toolbar button.** Manifest V3 uses `action`, not `browser_action`. This template sets `action.default_popup`. Confirm the extension is enabled on `chrome://extensions`, then pin it.

**The banner never appears.** The address must match `http://*/*` or `https://*/*`. `chrome://extensions`, `chrome://newtab`, and `about:blank` will not. Open the service worker's console from the extension card (Inspect views: service worker) and the page's DevTools console. Content-script logs show up in the page console, on their own context.

**`npm run dev` is running but edits do nothing.** Another process may be serving a different project, or Chrome is pointed at a `dist/` from a different checkout. On the extension card, **Remove** it and load this project's `dist/` again.
