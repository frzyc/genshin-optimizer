import CloudIcon from '@mui/icons-material/Cloud'
import { Badge, Box, Stack, Tooltip, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useDriveSession } from './DriveSessionProvider'
import { useDriveBackupTimestamp } from './useDriveBackupTimestamp'

export function DriveTokenIndicator({
  showLabel = false,
}: {
  showLabel?: boolean
}) {
  const drive = useDriveSession()
  const backupTimestamp = useDriveBackupTimestamp(drive?.lastBackup)
  if (!drive) return null
  return (
    <Indicator
      active={!!drive.session && drive.session.expiresAt > Date.now()}
      showLabel={showLabel}
      backupTimestamp={backupTimestamp}
    />
  )
}

function Indicator({
  active,
  showLabel,
  backupTimestamp,
}: {
  active: boolean
  showLabel: boolean
  backupTimestamp: string
}) {
  const { t } = useTranslation('drive')
  const label = t(
    active ? 'driveBackup.tokenActive' : 'driveBackup.tokenInactive'
  )
  const color = active ? 'success' : 'error'

  if (showLabel)
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box
          aria-hidden="true"
          component="span"
          sx={{
            width: 12,
            height: 12,
            borderRadius: '50%',
            bgcolor: `${color}.main`,
          }}
        />
        <Typography variant="body2">{label}</Typography>
      </Stack>
    )

  return (
    <Tooltip
      title={
        <>
          <div>{label}</div>
          <div>{backupTimestamp}</div>
        </>
      }
      describeChild
      arrow
    >
      <Badge
        component="span"
        role="img"
        aria-label={label}
        tabIndex={0}
        color={color}
        variant="dot"
      >
        <CloudIcon fontSize="small" />
      </Badge>
    </Tooltip>
  )
}
