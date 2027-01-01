import { CardThemed } from '@genshin-optimizer/common/ui'

import { KeyboardArrowDown, KeyboardArrowUp } from '@mui/icons-material'
import { alpha, Box, Stack, Typography } from '@mui/material'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  DatabaseSummary,
  DriveDatabaseAdapter,
  PreparedDriveSnapshotSlot,
} from './driveBackupConfig'

const columns = [
  { key: 'beforeRestore', accent: 'info' },
  { key: 'afterRestore', accent: 'success' },
] as const
const columnLayout = {
  display: 'grid',
  gap: 1,
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
} as const

export function DriveRestoreComparison<T>({
  databases,
  replacements,
  adapter: { summarizeDatabase, countLabels, countNamespace },
}: {
  databases: readonly T[]
  replacements: readonly PreparedDriveSnapshotSlot[]
  adapter: DriveDatabaseAdapter<T>
}) {
  const { t } = useTranslation('drive')
  const { t: tCount } = useTranslation(countNamespace)
  const labels = Object.entries(countLabels).map(
    ([key, label]) => [key, tCount(label).trim()] as const
  )
  const id = useId()
  return (
    <Stack spacing={1.5}>
      <Typography component="h3" variant="subtitle1">
        {t('driveBackup.comparison')}
      </Typography>
      <Box sx={columnLayout}>
        {columns.map(({ key, accent }) => (
          <Typography
            key={key}
            id={`${id}-${key}`}
            component="h4"
            variant="subtitle2"
            align="center"
            sx={{
              p: 0.75,
              borderRadius: 1,
              borderBottom: 2,
              borderColor: `${accent}.main`,
              bgcolor: (theme) => alpha(theme.palette[accent].main, 0.16),
              overflowWrap: 'anywhere',
            }}
          >
            {t(`driveBackup.${key}`)}
          </Typography>
        ))}
      </Box>
      {replacements.map(({ slot, summary }) => {
        const current = summarizeDatabase(databases[slot - 1])
        const countsMatch = labels.every(
          ([key]) => current.counts[key] === summary.counts[key]
        )
        const summaries = { beforeRestore: current, afterRestore: summary }
        return (
          <Stack
            key={slot}
            component="section"
            aria-labelledby={`${id}-${slot}`}
            spacing={0.5}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                columnGap: 1,
              }}
            >
              <Typography
                id={`${id}-${slot}`}
                component="h4"
                variant="subtitle2"
              >
                {t('driveBackup.slot', { slot })}
              </Typography>
              {countsMatch && (
                <Typography variant="caption" color="text.secondary">
                  {t('driveBackup.matchingCounts')}
                </Typography>
              )}
            </Box>
            <Box sx={columnLayout}>
              {columns.map(({ key, accent }) => (
                <SummaryCard
                  key={key}
                  headingId={`${id}-${key}`}
                  accent={accent}
                  dimmed={countsMatch}
                  summary={summaries[key]}
                  labels={labels}
                  previousCounts={
                    key === 'afterRestore' ? current.counts : undefined
                  }
                />
              ))}
            </Box>
          </Stack>
        )
      })}
    </Stack>
  )
}

function SummaryCard({
  headingId,
  accent,
  dimmed,
  summary: { name, counts },
  previousCounts,
  labels,
}: {
  headingId: string
  accent: (typeof columns)[number]['accent']
  dimmed: boolean
  summary: DatabaseSummary
  previousCounts?: DatabaseSummary['counts']
  labels: readonly (readonly [string, string])[]
}) {
  const { t } = useTranslation('drive')
  return (
    <CardThemed
      bgt={dimmed ? 'dark' : 'light'}
      variant="outlined"
      component="section"
      aria-labelledby={headingId}
      sx={{
        p: { xs: 1, sm: 1.5 },
        overflowWrap: 'anywhere',
        color: dimmed ? 'text.secondary' : 'text.primary',
        borderColor: (theme) =>
          alpha(theme.palette[accent].main, dimmed ? 0.35 : 1),
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {name.trim() ? name : t('driveBackup.unnamedDatabase')}
      </Typography>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 7.5rem), 1fr))',
          columnGap: 1,
        }}
      >
        {labels.map(([key, label]) => {
          const count = counts[key]
          const change = previousCounts ? count - previousCounts[key] : 0
          const increased = change > 0
          const Chevron = increased ? KeyboardArrowUp : KeyboardArrowDown
          return (
            <Typography component="div" variant="body2" key={key}>
              <Box component="dt" sx={{ display: 'inline' }}>
                {label}
              </Box>{' '}
              <Box
                component="dd"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  m: 0,
                  fontWeight: 'bold',
                }}
              >
                {count.toLocaleString()}
                {change !== 0 && (
                  <Chevron
                    color={increased ? 'success' : 'error'}
                    sx={{ fontSize: '1.2em' }}
                    titleAccess={t(
                      increased
                        ? 'driveBackup.countIncreases'
                        : 'driveBackup.countDecreases',
                      {
                        count: Math.abs(change),
                      }
                    )}
                  />
                )}
              </Box>
            </Typography>
          )
        })}
      </Box>
    </CardThemed>
  )
}
