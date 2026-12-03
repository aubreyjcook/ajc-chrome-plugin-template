# Chrome plugin template

Manifest V3 Chrome extension starter in TypeScript. [Vite](https://vite.dev) and [CRXJS](https://crxjs.dev) bundle the popup, options page, service worker, and content script from a manifest you edit. The sample draws a banner on web pages. You can hide that banner from the popup and rename it from the options page.

This repository is licensed under [AGPL-3.0](LICENSE). An extension you build from this template is a modified version of the program, so the same license applies. Read it before you publish, including if the extension will be closed source.

## Start

You need Node.js 20 or newer, and Chrome.

```bash
npm install
npm run dev
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and select the `dist/` directory in this project.
4. Open any normal `http` or `https` page. A banner appears at the top.
5. Click the extension's toolbar button to hide the banner, or open the options page to change its text.

Leave that `dist/` folder loaded while `npm run dev` is running. The dev server rebuilds into the same directory. Details, including what does not hot-reload, are in [docs/setup.md](docs/setup.md).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Vite. Load unpacked `dist/` in Chrome. |
| `npm run build` | Write a production extension to `dist/`. |
| `npm run typecheck` | Typecheck the extension, the manifest, and the Vite config. |
| `npm run lint` | Run ESLint on TypeScript files. |
| `npm run package` | Production build, then zip `dist/` so `manifest.json` is at the root of the archive. |

## Documentation

- [Setup](docs/setup.md) covers install, the first load, and the dev loop.
- [Configuration](docs/configuration.md) covers the manifest, permissions, match patterns, and icons.
- [Architecture](docs/architecture.md) covers extension contexts, startup, storage, and messages.
- [Development](docs/development.md) is the path from this sample to your own plugin.
- [Publishing](docs/publishing.md) covers the zip layout and a Chrome Web Store checklist.

## What the sample does

Settings live in `chrome.storage.sync` under one key, `settings`:

```ts
{ enabled: boolean, bannerText: string }
```

The content script draws the banner in a shadow root when `enabled` is true. The popup toggles that flag and shows the open page's title and URL. The options page edits both fields. The service worker writes the defaults the first time it runs, sets the toolbar badge to `ON` while the banner is enabled, and answers a `PING` message from the popup.
