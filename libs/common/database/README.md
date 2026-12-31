# database

This library was generated with [Nx](https://nx.dev).

## Drive backup integration

- Configure `createGoogleDriveClient` per optimizer. Use distinct Drive backup kinds, account-hint keys, and session-cache keys for GO and ZO. The backup kind filters the listing; OAuth still controls access.
- Give each optimizer a snapshot format identifier and a worker entry point that calls `processDatabaseSnapshotRequest`. Supply a slot adapter that validates the optimizer's export and returns its normalized sandbox storage entries. `createDatabaseSnapshotWorker` calls that entry point without depending on the UI or receiving OAuth credentials.
- Use `createAutomaticBackupSchedule` with an optimizer-specific namespace for opt-in settings, cross-tab coordination, and the per-browser cooldown. The UI supplies the current session check and the snapshot and upload callbacks.
- After confirmation, call `applyDatabaseSnapshot` with the optimizer's database constructor and storage type (`'zzz'` for ZO). This keeps the final browser-storage writes and rollback together on the main thread.

## Running unit tests

Run `nx test database` to execute the unit tests via [Jest](https://jestjs.io).
