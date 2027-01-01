import {
  createAutomaticBackupSchedule,
  createBackupHistory,
  createGoogleDriveClient,
  type PreparedDatabaseSnapshotSlot,
} from '@genshin-optimizer/common/database'

export type DatabaseSummary = { name: string; counts: Record<string, number> }
export type PreparedDriveSnapshotSlot = PreparedDatabaseSnapshotSlot & {
  summary: DatabaseSummary
}

export type DriveDatabaseAdapter<T> = {
  serializeDriveSnapshot: (
    databases: readonly T[],
    signal?: AbortSignal
  ) => Promise<string>
  prepareDriveRestore: (
    snapshot: string,
    signal?: AbortSignal
  ) => Promise<PreparedDriveSnapshotSlot[] | undefined>
  applyDriveRestore: (
    databases: readonly T[],
    replacements: readonly PreparedDatabaseSnapshotSlot[]
  ) => T[]
  summarizeDatabase: (database: T) => DatabaseSummary
  countNamespace: string
  countLabels: Readonly<Record<string, string>>
}

export function createDriveBackupConfig({
  appName,
  storageNamespace,
  backupKind,
}: {
  appName: string
  storageNamespace: string
  backupKind: string
}) {
  const accountStorageKey = `${storageNamespace}.googleDriveAccount`
  const sessionStorageKey = `${storageNamespace}.googleDriveSession`
  return {
    appName,
    accountStorageKey,
    sessionStorageKey,
    api: createGoogleDriveClient({
      backupKind,
      defaultBackupName: `${appName} - All Databases`,
      accountStorageKey,
      sessionStorageKey,
    }),
    automaticBackupSchedule: createAutomaticBackupSchedule(storageNamespace),
    driveBackupHistory: createBackupHistory(storageNamespace),
  }
}

export type DriveBackupConfig = ReturnType<typeof createDriveBackupConfig>

// Storage access can throw even before the first read, e.g. if it is blocked.
export const automaticBackupStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) =>
    window.localStorage.setItem(key, value),
}
