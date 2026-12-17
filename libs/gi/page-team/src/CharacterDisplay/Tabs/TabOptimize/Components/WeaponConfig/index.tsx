import { useBoolState } from '@genshin-optimizer/common/react-util'
import {
  CardThemed,
  InfoTooltip,
  ModalWrapper,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import type { CharacterKey, WeaponKey } from '@genshin-optimizer/gi/consts'
import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import {
  TeamCharacterContext,
  useDatabase,
  useOptConfig,
} from '@genshin-optimizer/gi/db-ui'
import { DataContext } from '@genshin-optimizer/gi/ui'
import { CheckBox, CheckBoxOutlineBlank } from '@mui/icons-material'
import CloseIcon from '@mui/icons-material/Close'
import SettingsIcon from '@mui/icons-material/Settings'
import {
  Box,
  Button,
  CardContent,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import { useCallback, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { getWeaponCondInfo } from '../../weaponConditionals'
import { filterWeapons } from '../../weaponPool'
import { ExperimentalBadge } from './ExperimentalBadge'
import type { WeaponCondStatus } from './WeaponCondStatus'
import { WeaponCondBadge, WeaponCondWarning } from './WeaponCondStatus'
import { WeaponConfigModalContent } from './WeaponConfigModalContent'

export default function WeaponConfig({
  disabled = false,
  usableWeapons,
  currentWeaponId,
  teammateWeaponIds,
  selectedWeaponCount,
  weaponCandidateCount,
}: {
  disabled?: boolean
  usableWeapons: readonly ICachedWeapon[]
  currentWeaponId: string | undefined
  /** Weapons used by teammates of the current team -> teammate */
  teammateWeaponIds: Record<string, CharacterKey>
  /** Selected weapons that will actually be tested */
  selectedWeaponCount: number
  weaponCandidateCount: number
}) {
  const { t } = useTranslation('page_character_optimize')
  const database = useDatabase()
  const {
    teamChar: { optConfigId, conditional, key: characterKey },
  } = useContext(TeamCharacterContext)
  const optConfig = useOptConfig(optConfigId)!
  const { optimizeWeapons } = optConfig
  const [show, onShow, onHide] = useBoolState(false)
  const charData = useContext(DataContext).data?.data[0]

  // Only the tested weapons matter. Conditionals are saved per weapon key: a
  // key has conditionals if any tested copy has them, and is set if any tested
  // copy has one enabled. Not computed while weapon optimization is off.
  const condStatus = useMemo((): WeaponCondStatus => {
    if (!optimizeWeapons) return { withConds: 0, enabled: 0, missing: [] }
    const hasConds = new Set<WeaponKey>()
    const isSet = new Set<WeaponKey>()
    for (const w of filterWeapons(
      usableWeapons,
      optConfig,
      currentWeaponId,
      characterKey,
      teammateWeaponIds
    )) {
      const info = getWeaponCondInfo(w, charData, conditional)
      if (info.hasConds) hasConds.add(w.key)
      if (info.numActive) isSet.add(w.key)
    }
    const withConds = [...hasConds]
    const missing = withConds.filter((k) => !isSet.has(k))
    return {
      withConds: withConds.length,
      enabled: withConds.length - missing.length,
      missing,
    }
  }, [
    optimizeWeapons,
    optConfig,
    currentWeaponId,
    characterKey,
    teammateWeaponIds,
    usableWeapons,
    conditional,
    charData,
  ])

  const setOptimizeWeapons = useCallback(
    (v: boolean) =>
      database.optConfigs.set(optConfigId, { optimizeWeapons: v }),
    [database, optConfigId]
  )

  return (
    <>
      <CardThemed bgt="light" sx={{ display: 'flex', width: '100%' }}>
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography sx={{ flexGrow: 1 }}>
                <strong>{t('weaponOpt.title')}</strong>
              </Typography>
              <ExperimentalBadge />
              <InfoTooltip
                title={<Typography>{t('weaponOpt.tooltip')}</Typography>}
              />
            </Box>
            {optimizeWeapons && (
              <Stack spacing={0.5} sx={{ mt: 1 }}>
                <Typography>
                  {t('weaponOpt.weaponsSelected')}{' '}
                  <SqBadge color={selectedWeaponCount ? 'success' : 'warning'}>
                    {selectedWeaponCount}/{usableWeapons.length}
                  </SqBadge>
                </Typography>
                <Typography>
                  {t('weaponOpt.distinctToTest')}{' '}
                  <SqBadge color="info">{weaponCandidateCount || 1}</SqBadge>
                </Typography>
                <Typography>
                  {t('weaponOpt.weaponConds')}{' '}
                  <WeaponCondBadge status={condStatus} />
                </Typography>
                <WeaponCondWarning status={condStatus} />
                {!selectedWeaponCount && (
                  <Typography variant="caption" color="warning.main">
                    {t('weaponOpt.noneSelected')}
                  </Typography>
                )}
              </Stack>
            )}
          </CardContent>
          <Button
            fullWidth
            disabled={disabled}
            startIcon={
              optimizeWeapons ? <CheckBox /> : <CheckBoxOutlineBlank />
            }
            color={optimizeWeapons ? 'success' : 'secondary'}
            onClick={() => setOptimizeWeapons(!optimizeWeapons)}
            sx={{ borderRadius: 0 }}
          >
            {t('weaponOpt.toggle')}
          </Button>
        </Box>
        <Button
          onClick={onShow}
          disabled={disabled || !optimizeWeapons}
          color="info"
          sx={{ borderRadius: 0, flexShrink: 1, minWidth: 40 }}
        >
          <SettingsIcon />
        </Button>
      </CardThemed>

      <ModalWrapper
        open={show}
        onClose={onHide}
        containerProps={{ maxWidth: 'xl' }}
      >
        <CardThemed>
          <CardContent sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Typography variant="h6">{t('weaponOpt.title')}</Typography>
            <ExperimentalBadge />
            <IconButton onClick={onHide} sx={{ ml: 'auto' }}>
              <CloseIcon />
            </IconButton>
          </CardContent>
          <Divider />
          {show && (
            <WeaponConfigModalContent
              disabled={disabled}
              usableWeapons={usableWeapons}
              currentWeaponId={currentWeaponId}
              teammateWeaponIds={teammateWeaponIds}
              selectedWeaponCount={selectedWeaponCount}
              weaponCandidateCount={weaponCandidateCount}
              optimizeWeapons={optimizeWeapons}
              setOptimizeWeapons={setOptimizeWeapons}
              condStatus={condStatus}
            />
          )}
        </CardThemed>
      </ModalWrapper>
    </>
  )
}
