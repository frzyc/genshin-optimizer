import type { DriveBackup } from '@genshin-optimizer/common/database'
import {
  CheckCircleOutlined,
  ErrorOutlined,
  Schedule,
} from '@mui/icons-material'
import {
  CircularProgress,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import { useTranslation } from 'react-i18next'

export type BatchDeleteStatus = 'deleting' | 'deleted' | 'failed'

export function DriveBatchDeleteProgress({
  backups,
  statuses,
}: {
  backups: readonly DriveBackup[]
  statuses?: ReadonlyMap<string, BatchDeleteStatus>
}) {
  const { t } = useTranslation('drive')
  let deleted = 0
  let failed = 0
  for (const status of statuses?.values() ?? []) {
    if (status === 'deleted') deleted++
    if (status === 'failed') failed++
  }
  const processed = deleted + failed
  const total = backups.length
  const summary = t('driveBackup.deleteProgress', { deleted, processed, total })

  return (
    <Stack spacing={1}>
      {statuses && (
        <>
          <Typography role="status" variant="body2">
            {summary}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={total ? (100 * processed) / total : 0}
            aria-label={t('driveBackup.deleteProgressLabel')}
            aria-valuetext={summary}
          />
        </>
      )}
      <List
        dense
        disablePadding
        aria-label={t('driveBackup.selectedBackups')}
        sx={{ maxHeight: 240, overflow: 'auto' }}
      >
        {backups.map(({ id, name }) => {
          const status = statuses?.get(id) ?? 'pending'
          return (
            <ListItem key={id} sx={{ overflowWrap: 'anywhere' }}>
              {statuses && (
                <ListItemIcon sx={{ minWidth: 32 }}>
                  {status === 'deleting' ? (
                    <CircularProgress size={18} aria-hidden="true" />
                  ) : status === 'deleted' ? (
                    <CheckCircleOutlined fontSize="small" color="success" />
                  ) : status === 'failed' ? (
                    <ErrorOutlined fontSize="small" color="error" />
                  ) : (
                    <Schedule fontSize="small" />
                  )}
                </ListItemIcon>
              )}
              <ListItemText
                primary={name}
                secondary={statuses && t(`driveBackup.deleteStatus.${status}`)}
              />
            </ListItem>
          )
        })}
      </List>
    </Stack>
  )
}
