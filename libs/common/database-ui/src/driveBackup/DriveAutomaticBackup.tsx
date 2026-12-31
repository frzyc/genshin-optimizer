import { DriveRequestError } from '@genshin-optimizer/common/database'
import { Alert, Snackbar } from '@mui/material'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDriveSession } from './DriveSessionProvider'
import {
  automaticBackupStorage,
  type DriveDatabaseAdapter,
} from './driveBackupConfig'

export function DriveAutomaticBackup<T>({
  databases,
  serializeDriveSnapshot,
}: {
  databases: readonly T[]
  serializeDriveSnapshot: DriveDatabaseAdapter<T>['serializeDriveSnapshot']
}) {
  const drive = useDriveSession()
  const currentDatabases = useRef(databases)
  useLayoutEffect(() => {
    currentDatabases.current = databases
  }, [databases])

  const { t } = useTranslation('drive', { useSuspense: false })
  const [toastOpen, setToastOpen] = useState(false)
  const {
    clientId,
    session,
    automaticBackupAccount,
    clearSession,
    recordBackupCompletion,
    config,
  } = drive ?? {}

  useEffect(() => {
    if (!config) return
    const { automaticBackupSchedule, api, appName } = config
    const account = session?.account?.trim().toLowerCase()
    if (
      !clientId ||
      !session ||
      !account ||
      !clearSession ||
      !recordBackupCompletion ||
      automaticBackupAccount !== account
    )
      return
    const { token } = session
    const controller = new AbortController()
    // Let the page render before exporting the live databases.
    const timer = window.setTimeout(() => {
      void automaticBackupSchedule
        .run({
          clientId,
          account,
          storage: automaticBackupStorage,
          locks: navigator.locks,
          signal: controller.signal,
          canBackup: () => api.getStoredDriveSession(clientId)?.token === token,
          prepare: () =>
            serializeDriveSnapshot(currentDatabases.current, controller.signal),
          upload: async (snapshot) => {
            await api.createDriveBackup(
              token,
              snapshot,
              `${appName} - Automatic Backup`
            )
            recordBackupCompletion('automatic')
            setToastOpen(true)
          },
        })
        .catch((error: unknown) => {
          if (error instanceof DriveRequestError && error.status === 401)
            clearSession(token)
        })
    }, 1000)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [
    clientId,
    session,
    automaticBackupAccount,
    clearSession,
    recordBackupCompletion,
    config,
    serializeDriveSnapshot,
  ])

  return (
    <Snackbar
      open={toastOpen}
      autoHideDuration={4000}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') setToastOpen(false)
      }}
    >
      <Alert severity="success" variant="filled" role="status">
        {t('driveBackup.automaticSaved')}
      </Alert>
    </Snackbar>
  )
}
