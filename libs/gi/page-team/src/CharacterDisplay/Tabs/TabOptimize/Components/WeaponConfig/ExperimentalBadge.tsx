import { SqBadge } from '@genshin-optimizer/common/ui'
import { Science } from '@mui/icons-material'
import { useTranslation } from 'react-i18next'

export function ExperimentalBadge() {
  const { t } = useTranslation('page_character_optimize')
  return (
    <SqBadge color="warning" sx={{ display: 'inline-flex', gap: 0.5 }}>
      <Science sx={{ fontSize: '1em' }} /> {t('weaponOpt.experimental')}
    </SqBadge>
  )
}
