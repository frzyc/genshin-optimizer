# frontend

Frontend code for static Genshin Optimizer.

## Dev Server

Run `nx serve frontend`

## Preview

To preview the production build locally, run `nx build frontend` and then `nx preview frontend`

## Google Drive backups (optional)

1. In Google Cloud, enable the Google Drive API, configure the OAuth consent screen, and create a **Web application** OAuth client. The only scope the app requests is `https://www.googleapis.com/auth/drive.appdata`.
2. Add `https://frzyc.github.io` as an Authorized JavaScript origin for production. The `/genshin-optimizer/` path is not part of the origin, and the popup flow does not need a redirect URI. For local testing, add `http://localhost:4200` to a development OAuth client and add your account as a test user if the consent screen is in Testing.
3. Set `VITE_GOOGLE_DRIVE_CLIENT_ID` in `apps/frontend/.env`. The same setting is used by local and GitHub Pages builds; no separate GitHub Actions variable is needed. You can override it locally in `apps/frontend/.env.local`. The client ID is public; do not configure a client secret or API key. The Drive button is hidden when no client ID is set.

The Google Drive card in Settings saves all four database slots together, including empty slots, as one snapshot in the user's hidden Drive application data. The Drive dialog only lists full snapshots. Restoring one replaces all four slots after confirmation. You can name or rename a snapshot, favorite it, or permanently delete one or more snapshots from Drive without changing local data. **Select all shown** selects only the backups loaded in the current list. Creating a backup does not overwrite previous snapshots or sync changes across devices. The browser caches the short-lived Drive access token in local storage and reuses it across reloads until it expires. No refresh token is stored. The connected email address helps skip account selection when users reconnect. **Forget saved account** clears both the cached access token and email from this browser. Scripts running on the app's origin can read the cached token, so forget the account when finished on a shared device. The existing JSON download/import still works without Google.

**Automatic daily backup** is off by default. It checks whether a snapshot is due when you enable the setting for a connected account, when the app opens with a still-valid cached token, or when you reconnect to Drive. It attempts at most one upload in a rolling 24-hour window per browser and app configuration. It never opens a sign-in popup or runs a periodic sync. The setting and cooldown use local storage, and Web Locks prevent simultaneous tabs from making duplicate attempts. An upload attempt counts toward the limit even if the outcome is uncertain; manual backups are not limited. A successful automatic upload shows a toast. The Settings card and the header tooltip show the last successful manual or automatic upload recorded on this browser. **Forget saved account** also turns off automatic backup on this browser.

Drive backups store the four-slot snapshot as gzip-compressed JSON encoded in Base64. The default backup name has no file extension. The app decodes and decompresses it before showing the restore preview. Plain JSON is not supported by Drive restore; the separate manual JSON download/import is unchanged.

The app uses Drive's multipart upload method, which Google recommends for files up to [5 MB](https://developers.google.com/workspace/drive/api/guides/manage-uploads). The app does not enforce a separate size cap or implement the resumable uploads Google recommends for larger files. The [Drive API's 5,120 GB per-file maximum](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create) is not a practical limit for this app. Drive account storage quotas still apply.

## Adding new assets

Either add assets to `apps/frontend/assets` or configure the call to `viteStaticCopy` in `vite.config.mts` to copy library assets to the `assets` folder.

You can then reference them without any leading path, e.g. `notification.mp3`.
