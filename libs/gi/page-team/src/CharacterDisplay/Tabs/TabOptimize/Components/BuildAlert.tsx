import { timeStringMs } from '@genshin-optimizer/common/util'
import type { WeaponKey } from '@genshin-optimizer/gi/consts'
import { WeaponName } from '@genshin-optimizer/gi/ui'
import { Alert, Grid, LinearProgress, styled, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'

export const warningBuildNumber = 10000000
export type BuildStatus = {
  type: 'active' | 'inactive'
  tested: number // tested, including `failed`
  failed: number // tested but fail the filter criteria, e.g., not enough EM
  skipped: number
  total: number
  testedPerSecond: number // number of configs tested in the last second (none are skipped)
  skippedPerSecond: number // number of configs skipped in the last second (none are tested)
  startTime?: number
  finishTime?: number
  weaponsTotal?: number // number of (distinct) weapons being tested
  weaponsDone?: number // number of weapons whose optimization is complete
  currentWeaponKey?: WeaponKey // weapon currently being optimized
  weaponProgress?: number // overall progress across all weapons, in [0, 1]
}

const Monospace = styled('strong')({
  fontFamily: 'monospace',
})

const BorderLinearProgress = styled(LinearProgress)(() => ({
  height: 10,
  borderRadius: 5,
}))
export default function BuildAlert({
  status: {
    type,
    tested,
    failed: _,
    skipped,
    total,
    testedPerSecond,
    skippedPerSecond,
    startTime,
    finishTime,
    weaponsTotal = 1,
    weaponsDone = 0,
    currentWeaponKey,
    weaponProgress,
  },
  characterName,
}: {
  status: BuildStatus
  characterName: ReactNode
}) {
  const { t } = useTranslation('page_character_optimize')
  const multiWeapon = weaponsTotal > 1
  const hasTotal = multiWeapon || Number.isFinite(total)

  const generatingBuilds = type !== 'inactive'
  const unskipped = total - skipped

  const testedString = <Monospace>{tested.toLocaleString()}</Monospace>
  const unskippedString = <Monospace>{unskipped.toLocaleString()}</Monospace>
  const skippedText = !!skipped && (
    <span>
      (<b>{<Monospace>{skipped.toLocaleString()}</Monospace>}</b> skipped)
    </span>
  )

  const durationString = (
    <Monospace>
      {timeStringMs(
        Math.round(
          (finishTime ?? performance.now()) - (startTime ?? Number.NaN)
        )
      )}
    </Monospace>
  )

  const avgTestedPerSecond =
    (tested / ((finishTime ?? 1) - (startTime ?? 0))) * 1000
  const avgSkippedPerSecond =
    (skipped / ((finishTime ?? 1) - (startTime ?? 0))) * 1000
  const avgTestedPerSecondString = (
    <Monospace>
      {Number.parseFloat(avgTestedPerSecond.toFixed(1)).toLocaleString()}
    </Monospace>
  )
  const avgSkippedPerSecondString = (
    <Monospace>
      {Number.parseFloat(avgSkippedPerSecond.toFixed(1)).toLocaleString()}
    </Monospace>
  )
  const testedPerSecondString = (
    <Monospace>
      {Number.parseFloat(testedPerSecond.toFixed(1)).toLocaleString()}
    </Monospace>
  )
  const skippedPerSecondString = (
    <Monospace>
      {Number.parseFloat(skippedPerSecond.toFixed(1)).toLocaleString()}
    </Monospace>
  )

  const color = 'success' as 'success' | 'warning' | 'error'
  let title = '' as ReactNode
  let subtitle = '' as ReactNode
  let progress = undefined as undefined | number

  if (generatingBuilds) {
    progress = multiWeapon
      ? (weaponProgress ?? 0) * 100
      : ((tested + skipped) / total) * 100
    title = (
      <Typography>
        Generating and testing {testedString}
        {!multiWeapon && hasTotal ? <>/{unskippedString}</> : undefined} build
        configurations against the criteria for <b>{characterName}</b>.{' '}
        {skippedText}
      </Typography>
    )
    if (multiWeapon)
      title = (
        <>
          {title}
          <Typography>
            <Trans
              t={t}
              i18nKey="weaponOpt.progress.weapon"
              values={{
                current: Math.min(weaponsDone + 1, weaponsTotal),
                total: weaponsTotal,
              }}
            >
              Weapon <Monospace>{'{{current}}/{{total}}'}</Monospace>
            </Trans>
            {currentWeaponKey && (
              <>
                : <WeaponName weaponKey={currentWeaponKey} />
              </>
            )}
          </Typography>
        </>
      )
    subtitle = (
      <Typography>
        Time elapsed: {durationString} | {testedPerSecondString} builds tested
        (+{skippedPerSecondString} skipped) per second
      </Typography>
    )
  } else if (tested + skipped) {
    progress = 100
    title = (
      <Typography>
        Generated and tested {testedString} Build configurations against the
        criteria for <b>{characterName}</b>
        {multiWeapon && (
          <>
            {' '}
            <Trans
              t={t}
              i18nKey="weaponOpt.progress.acrossWeapons"
              values={{ count: weaponsTotal }}
            >
              across <Monospace>{'{{count}}'}</Monospace> weapons
            </Trans>
          </>
        )}
        . {skippedText}
      </Typography>
    )
    subtitle = (
      <Typography>
        Total duration: {durationString} | Average {avgTestedPerSecondString}{' '}
        builds tested (+{avgSkippedPerSecondString} skipped) per second
      </Typography>
    )
  } else {
    return null
  }

  return (
    <Alert
      severity={color}
      variant="filled"
      sx={{
        '& .MuiAlert-message': {
          flexGrow: 1,
        },
      }}
    >
      {title}
      {subtitle}
      {progress !== undefined && (
        <Grid
          container
          spacing={1}
          sx={{
            alignItems: 'center',
          }}
        >
          {hasTotal && (
            <Grid>
              <Typography>{`${progress.toFixed(1)}%`}</Typography>
            </Grid>
          )}
          <Grid
            sx={{
              flexGrow: 1,
            }}
          >
            <BorderLinearProgress
              variant={hasTotal ? 'determinate' : 'indeterminate'}
              value={progress}
              color="primary"
            />
          </Grid>
        </Grid>
      )}
    </Alert>
  )
}
