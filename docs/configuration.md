# Configuration

The source of truth for the extension is [`manifest.config.ts`](../manifest.config.ts). CRXJS reads it, follows every file path, and writes `dist/manifest.json` plus the bundles those paths point at. You do not maintain a second manifest by hand. When the built manifest looks wrong, change the TypeScript file and rebuild.

`defineManifest` checks the same fields Chrome will read. Paths are relative to the directory that contains `vite.config.ts`. Do not prefix them with `./` or `/`. CRXJS rejects that shape.

```ts
export default defineManifest({
  manifest_version: 3,
  name: pkg.name,
  description: pkg.description,
  version: pkg.version,
  // icons, action, options_ui, background, content_scripts, permissions
})
```

`pkg` is `package.json`. The name, description, and version of the extension are those three fields, so the toolbar label, the extension card, and `npm run package` stay in step. Chrome's `version` must be one to four dot-separated integers (`0.1.0` is valid, `0.1.0-beta` is not). npm will accept the prerelease form and Chrome will refuse the manifest.

`name` is also the npm package name, so it has to be a valid package name: lowercase, no spaces. The toolbar shows that string. To show a title with spaces, set `name` inside `defineManifest` to a literal and leave `package.json`'s `name` as the package and zip name. [Development](development.md) shows that edit.

## Fields in the sample

### `manifest_version`

`3`. Do not set `2`. Chrome rejects new Manifest V2 extensions.

### `icons` and `action.default_icon`

Both point at the same four PNGs:

| File | Use |
| --- | --- |
| `public/icons/icon-16.png` | Favicon-sized, toolbar on dense displays |
| `public/icons/icon-32.png` | Windows and some toolbar scales |
| `public/icons/icon-48.png` | Extensions page |
| `public/icons/icon-128.png` | Install dialog and the Chrome Web Store |

Replace the files and keep the paths, or change the paths in both `icons` and `action.default_icon`. Chrome does not scale one image into every slot cleanly. Provide all four.

`action.default_title` is the tooltip. `action.default_popup` is `src/popup/index.html`. That HTML file is an entry. Its `<script type="module" src="./main.ts">` is the popup program. There is no separate input list in `vite.config.ts`. If a page is not referenced from the manifest, CRXJS does not bundle it.

### `options_ui`

```ts
options_ui: {
  page: 'src/options/index.html',
  open_in_tab: true,
}
```

`open_in_tab` opens options as a normal tab. That is easier to lay out than the small embedded card Chrome uses when the flag is false. The popup calls `chrome.runtime.openOptionsPage()` so it does not hardcode this path. `options_page` is the older key. Prefer `options_ui`.

### `background`

```ts
background: {
  service_worker: 'src/background/index.ts',
  type: 'module',
},
```

`type: 'module'` is what allows `import` in the service worker. Without it, Chrome treats the worker as a classic script and module syntax fails. There is one service worker per extension. It is not a persistent background page. See [Architecture](architecture.md) for how that affects initialization.

### `content_scripts`

```ts
content_scripts: [
  {
    matches: ['http://*/*', 'https://*/*'],
    js: ['src/content/index.ts'],
  },
],
```

Chrome injects `src/content/index.ts` into pages whose URL matches. The default `run_at` is `document_idle`, so `document.documentElement` exists when the sample runs. Set `run_at: 'document_start'` only when you must run before the page's own scripts, and expect the DOM to be incomplete.

The sample matches every `http` and `https` URL so you can try it on any normal site. That is a broad grant. Narrow it before you publish. Match patterns are documented at [Match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns). Examples:

| Goal | `matches` |
| --- | --- |
| One site | `['https://example.com/*']` |
| One site, any subdomain | `['https://*.example.com/*']` |
| Several sites | `['https://a.example/*', 'https://b.example/*']` |

`http://*/*` does not match `https`, and neither pattern matches `chrome://`, `chrome-extension://`, or the Chrome Web Store. You cannot inject into those.

A declared content script does not need `host_permissions`. Add `host_permissions` when extension code outside the content script (the service worker, or `fetch` from the popup) needs to touch those origins.

### `permissions`

The sample asks for two permissions.

| Permission | Why it is here |
| --- | --- |
| `storage` | Read and write `chrome.storage.sync`. |
| `activeTab` | After the user clicks the toolbar button, the extension may use the active tab for that gesture. The popup uses it when it messages the content script. |

Permissions you do not have yet, and when you would add them:

| Permission | Add it when |
| --- | --- |
| `host_permissions` | The service worker or an extension page fetches or observes specific sites. Prefer exact origins over `<all_urls>`. |
| `scripting` | You inject a file with `chrome.scripting.executeScript` instead of listing it under `content_scripts`. Pair it with `activeTab` for a click-to-run tool, or with host permissions for unprompted injection. |
| `tabs` | You need `url` or `title` from `chrome.tabs.query` on tabs the user did not just invoke the extension on. The sample gets the title and URL from the content script instead, which avoids this permission. |
| `sidePanel` | You add a side panel. [Development](development.md) has the steps. |

Chrome shows a permission warning based on this list and on content-script matches. A content script on `http://*/*` and `https://*/*` warns that the extension can read and change data on all sites. That warning is accurate. Narrow `matches` until it describes the product.

Removing a permission from the manifest does not revoke it for an already installed copy until the extension is reloaded (unpacked) or updated (store).

## Icons, HTML, and other static files

Files referenced by the manifest are bundled. Icon paths include the `public/` prefix (`public/icons/icon-16.png`) because that is the path from the Vite project root. `vite.config.ts` sets `publicDir: false` so Vite does not also copy `public/` to the root of `dist/`. A file in `public/` is only packaged when the manifest (or an import) names it.

Popup and options styles are plain `<link rel="stylesheet">` tags next to each HTML file. Do not put CSS or scripts inline in those HTML files.

## Content Security Policy

Manifest V3 extensions get a strict default policy. Extension pages (popup, options) cannot use inline `<script>` or inline event handlers (`onclick`). The template loads each page with `<script type="module" src="./main.ts">`. Keep that pattern for any new page.

The content script runs in the page's isolated world, not as an extension page, so building DOM nodes in `src/content/banner.ts` is allowed. It still should not inject inline scripts into the page. A `<script>` element inserted into the page DOM does not run under Chrome's extension rules.

`eval` and `new Function` are unavailable in extension pages. If a dependency needs them, it will fail at runtime even when TypeScript compiles.

## TypeScript and Chrome APIs

`tsconfig.json` includes `src/` and pulls Chrome's API types from the `chrome-types` package (`"types": ["chrome-types"]`). DOM types come from `"lib"`, so the popup, options page, and content script can use `document`. The service worker is typechecked with the same config. It does not touch the DOM. Avoid calling DOM APIs in `src/background/`.

`npm run typecheck` also checks `vite.config.ts` and `manifest.config.ts` with `tsconfig.node.json`.

ESLint uses the flat config in `eslint.config.js` and the TypeScript recommended rules. `dist/` is ignored.

## Vite

`vite.config.ts` only registers CRXJS and allows the dev server to answer `chrome-extension://` pages:

```ts
export default defineConfig({
  plugins: [crx({ manifest })],
  publicDir: false,
  server: {
    cors: {
      origin: [/chrome-extension:\/\//],
    },
  },
})
```

There is no `build.rollupOptions.input`. Adding an entry means adding it to the manifest. Shared modules under `src/shared/` are imported by each entry that needs them. Vite bundles a copy into each entry. That is what you want: a content script cannot import a module URL from the service worker at runtime.

`vite.config.ts` imports `manifest.config.ts` with an explicit `.ts` extension, and the manifest imports `package.json` with `with { type: 'json' }`. Vite's native config loader requires both. Keep them if you edit those imports.

## What `dist/manifest.json` changes

CRXJS keeps your name, description, version, permissions, and match patterns. It rewrites entry paths to the files it emitted. The service worker field points at a loader (`service-worker-loader.js`) that starts the bundled module. The content script field points at a loader under `assets/`, and the modules that script imports are added to `web_accessible_resources`, limited to the same match patterns, because the page has to fetch those chunks. That block is expected. Do not delete it, and do not put secrets in any file the content script imports. Those files can be read by pages that match the content script.

## Environment variables

Anything Vite inlines at build time is visible to users who unpack the extension. Do not put secrets, API keys, or private tokens in `import.meta.env` or in source. A published extension is a public client.
