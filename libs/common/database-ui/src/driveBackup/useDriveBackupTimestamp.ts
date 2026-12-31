import type { BackupCompletion } from '@genshin-optimizer/common/database'
import { useTranslation } from 'react-i18next'

export function useDriveBackupTimestamp(lastBackup?: BackupCompletion) {
  const { t } = useTranslation('drive')
  if (!lastBackup) return t('driveBackup.noBackupRecorded')
  return t(
    lastBackup.kind === 'automatic'
      ? 'driveBackup.lastAutomaticBackup'
      : 'driveBackup.lastManualBackup',
    { date: new Date(lastBackup.completedAt).toLocaleString() }
  )
}
