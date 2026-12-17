import { SqBadge } from '@genshin-optimizer/common/ui'
import type { WeaponKey } from '@genshin-optimizer/gi/consts'
import { WeaponName } from '@genshin-optimizer/gi/ui'
import { Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

export type WeaponCondStatus = {
  /** Tested weapon keys whose passive has conditionals */
  withConds: number
  /** Tested weapon keys with at least one conditional enabled */
  enabled: number
  /** Tested weapon keys with conditionals, but none enabled */
  missing: WeaponKey[]
}

export function WeaponCondBadge({ status }: { status: WeaponCondStatus }) {
  const { t } = useTranslation('page_character_optimize')
  const { withConds, enabled } = status
  if (!withConds)
    return <SqBadge color="info">{t('weaponOpt.condsNoneNeeded')}</SqBadge>
  return (
    <SqBadge color={enabled === withConds ? 'success' : 'warning'}>
      {t('weaponOpt.condsSet', { enabled, total: withConds })}
    </SqBadge>
  )
}

export function WeaponCondWarning({
  status: { missing },
}: {
  status: WeaponCondStatus
}) {
  const { t } = useTranslation('page_character_optimize')
  if (!missing.length) return null
  return (
    <Typography variant="caption" color="warning.main" component="div">
      {t('weaponOpt.condsOff')}{' '}
      {missing.slice(0, 3).map((k, i) => (
        <span key={k}>
          {i > 0 && ', '}
          <WeaponName weaponKey={k} />
        </span>
      ))}
      {missing.length > 3 && ` +${missing.length - 3}`}
    </Typography>
  )
}
