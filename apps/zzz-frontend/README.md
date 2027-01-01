# zzz-frontend

Frontend code for static Zenless Optimizer.

## Dev Server

Run `nx serve zzz-frontend`

## Preview

To preview the production build locally, run `nx build zzz-frontend` and then `nx preview zzz-frontend`

## Google Drive backups (optional)

1. In Google Cloud, enable the Google Drive API, configure the OAuth consent screen, and create a **Web application** OAuth client. The app requests only `https://www.googleapis.com/auth/drive.appdata`, which gives it access to its own hidden application data, not the user's general Drive files.
2. Add `https://frzyc.github.io` as an Authorized JavaScript origin for [Zenless Optimizer on GitHub Pages](https://frzyc.github.io/zenless-optimizer/). For a fork or custom domain, use the origin that serves the app. Do not include the `/zenless-optimizer/` path; the popup flow does not need a redirect URI. For local testing, add `http://localhost:4200` for dev and `http://localhost:4300` for preview as needed. If the consent screen is in Testing, add your account as a test user.
3. For local builds, set `VITE_GOOGLE_DRIVE_CLIENT_ID` in the gitignored `apps/zzz-frontend/.env.local`. For GitHub Pages builds, add a `VITE_GOOGLE_DRIVE_CLIENT_ID=…` line to the repository's existing `ZO_ENVFILE` Actions variable, which the build workflow writes to that same file. Build or restart the dev server after changing the value.

The client ID is public and is included in the frontend build. Do not commit credentials or configure a client secret or API key. Leave `VITE_GOOGLE_DRIVE_CLIENT_ID` unset or empty for a build without Drive backups.

Zenless Optimizer lists only its own backups and stores its session and backup settings separately from Genshin Optimizer. If both builds use the same OAuth client, that listing filter is not a Drive permission boundary.

## Adding new assets

Either add assets to `apps/zzz-frontend/assets` or configure the call to `viteStaticCopy` in `vite.config.mts` to copy library assets to the `assets` folder.

You can then reference them without any leading path, e.g. `notification.mp3`.
