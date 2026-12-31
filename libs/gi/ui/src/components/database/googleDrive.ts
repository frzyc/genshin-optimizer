import { createDriveBackupConfig } from '@genshin-optimizer/common/database-ui'

export {
  DriveAccountMismatchError,
  type DriveBackup,
  type DriveBackupPage,
  DriveRequestError,
  type DriveSession,
} from '@genshin-optimizer/common/database'

export const genshinDriveConfig = createDriveBackupConfig({
  appName: 'Genshin Optimizer',
  storageNamespace: 'genshinOptimizer',
  backupKind: 'genshin-optimizer-all-databases',
})

export const {
  accountStorageKey: DRIVE_ACCOUNT_STORAGE_KEY,
  sessionStorageKey: DRIVE_SESSION_STORAGE_KEY,
} = genshinDriveConfig

export const {
  loadGoogleIdentity,
  connectGoogleDrive,
  getStoredDriveSession,
  storeDriveSession,
  clearStoredDriveSession,
  getRememberedDriveAccount,
  rememberDriveAccount,
  listDriveBackups,
  createDriveBackup,
  updateDriveBackup,
  deleteDriveBackup,
  readDriveBackup,
} = genshinDriveConfig.api
