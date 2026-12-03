# Publishing

Ship the production build. The dev server output in `dist/` while `npm run dev` is running is for unpacked loading, not for the Chrome Web Store.

## Build a zip

```bash
npm run package
```

That runs `vite build`, then `scripts/package.mjs`. The script writes `<name>-<version>.zip` in the project root, using the `name` and `version` from `package.json`. The archive is gitignored.

The zip contains the files that are inside `dist/`, with `manifest.json` at the root of the archive. It must not contain a top-level `dist/` folder. Chrome and the store both reject a zip whose manifest is nested.

Unzip it once and check:

- `manifest.json` is at the top.
- `name`, `description`, and `version` match what you meant to ship.
- `permissions` and `content_scripts[].matches` are the narrow set from [Configuration](configuration.md), not the sample's all-sites patterns, unless your extension truly needs those.
- The popup, options page, service worker, and content script files referenced by the manifest are present.

Load that unpacked production `dist/` (run `npm run build` or `npm run package`, then **Load unpacked** on `dist/`) and click through the popup, options, and a matching page. The dev server's reload client is not in this build. If something only works under `npm run dev`, it is not ready.

## Version

Bump `version` in `package.json` before each upload. Chrome compares versions numerically and refuses an upload that does not increase it. Use only dot-separated integers, up to four parts. `0.2.0` is valid. `0.2.0-beta.1` is not a legal extension version.

An update replaces the previous version for users who installed from the store. `chrome.runtime.onInstalled` runs with `reason === 'update'`. The sample's `start()` does not overwrite existing settings, because it writes defaults only when the `settings` key is absent. Keep that check if you add migrations: branch on `details.reason` and on `details.previousVersion`, and do not reset storage on update.

## Permission warnings

The store listing and the install dialog repeat the warning Chrome derives from the manifest. Before uploading, read the unpacked extension's warning on `chrome://extensions` (the details for the extension). If it says the extension can read and change data on all sites, that is the sample match pattern. Narrow `content_scripts[].matches` and drop any `host_permissions` you added while experimenting.

Justify each remaining permission in the store's privacy fields. "Because the sample had it" will not pass review. `storage` matches settings sync. `activeTab` matches a user click on the toolbar button. A content script match should name the sites the extension actually changes.

## Store checklist

This template does not log into the Chrome Web Store or submit the zip. The upload itself is a manual step in the [developer dashboard](https://chrome.google.com/webstore/devconsole).

Before you pay for a developer account and upload:

- The name, summary, and description match the behavior. The sample description is a placeholder.
- Icons are your own, at 16, 32, 48, and 128. The store also asks for screenshots. Take them from the production build.
- The zip is from `npm run package`, and you installed that build locally.
- Permissions and match patterns are as narrow as the feature allows.
- You have a privacy policy if the extension handles user data. `chrome.storage.sync` stores the settings object in the user's Chrome sync account. Say so if you keep using `sync`. If the data should stay on the device, switch the sample to `chrome.storage.local` before you ship. See [Architecture](architecture.md).
- The extension does not contain analytics keys, backend secrets, or source maps you did not mean to publish. This template does not inline secrets. A dependency might. Unpack the zip and look.
- The [AGPL-3.0](../LICENSE) license on this repository applies to the extension you derived from it. Shipping a closed-source build, including a store listing that does not offer source, conflicts with that license. If you need different terms, replace the license before you publish, and only if you are allowed to relicense what you copied.

## After it is live

A later code change does not reach installed browsers until you upload a higher version. Unpacked copies on your machine stay on whatever `dist/` you loaded. They do not auto-update from the store while the unpacked copy is installed. Remove the unpacked extension when you want to test the listed one.
