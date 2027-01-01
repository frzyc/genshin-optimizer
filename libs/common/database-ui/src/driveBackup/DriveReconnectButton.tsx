import CloudSyncIcon from '@mui/icons-material/CloudSync'
import { Alert, Button, IconButton, Snackbar, Tooltip } from '@mui/material'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDriveSession } from './DriveSessionProvider'

export function DriveReconnectButton({
  iconOnly = false,
}: {
  iconOnly?: boolean
}) {
  const { t } = useTranslation('drive')
  const drive = useDriveSession()
  const [error, setError] = useState<string>()
  const account = drive?.rememberedAccount
  const active = !!drive?.session && drive.session.expiresAt > Date.now()
  const loadIdentity = drive?.loadIdentity

  useEffect(() => {
    if (account && !active) void loadIdentity?.()
    setError(undefined)
  }, [account, active, loadIdentity])

  if (!drive || !account || active) return null

  const retryingScript = drive.identity === 'error'
  const label = t(
    retryingScript ? 'driveBackup.retrySignIn' : 'driveBackup.reconnect'
  )
  const loading =
    drive.connecting ||
    drive.identity === 'idle' ||
    drive.identity === 'loading'
  async function reconnect() {
    if (!drive || !account || loading) return
    setError(undefined)
    if (retryingScript) {
      if (!(await drive.loadIdentity())) setError('driveBackup.error.script')
      return
    }
    setError(await drive.connect(account))
  }

  return (
    <>
      <Tooltip
        describeChild
        arrow
        title={
          retryingScript
            ? t('driveBackup.error.script')
            : t('driveBackup.reconnectAccount', { email: account })
        }
      >
        <span>
          {iconOnly ? (
            <IconButton
              size="small"
              color="warning"
              aria-label={label}
              loading={loading}
              onClick={reconnect}
            >
              <CloudSyncIcon fontSize="small" />
            </IconButton>
          ) : (
            <Button
              size="small"
              color="warning"
              variant="outlined"
              startIcon={<CloudSyncIcon />}
              loading={loading}
              onClick={reconnect}
            >
              {label}
            </Button>
          )}
        </span>
      </Tooltip>
      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={(_, reason) => {
          if (reason !== 'clickaway') setError(undefined)
        }}
      >
        <Alert
          severity="error"
          variant="filled"
          onClose={() => setError(undefined)}
        >
          {error && t(error)}
        </Alert>
      </Snackbar>
    </>
  )
}
