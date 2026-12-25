import {
  BootstrapTooltip,
  CardThemed,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import {
  charKeyToLocCharKey,
  charKeyToLocGenderedCharKey,
} from '@genshin-optimizer/gi/consts'
import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import {
  TeamCharacterContext,
  useDatabase,
  useDBMeta,
  useOptConfig,
} from '@genshin-optimizer/gi/db-ui'
import { getWeaponStat } from '@genshin-optimizer/gi/stats'
import {
  CheckBox,
  CheckBoxOutlineBlank,
  Replay,
  Science,
} from '@mui/icons-material'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  CardContent,
  Grid,
  TextField,
  Typography,
} from '@mui/material'
import {
  useCallback,
  useContext,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { getWeaponBlockReason } from '../../weaponPool'
import { useWeaponSelection } from './useWeaponSelection'
import type { WeaponCondStatus } from './WeaponCondStatus'
import { WeaponCondBadge, WeaponCondWarning } from './WeaponCondStatus'
import { WeaponSelectCard } from './WeaponSelectCard'

const rarityQuickSelect = [5, 4, 3] as const

export function WeaponConfigModalContent({
  disabled,
  usableWeapons,
  currentWeaponId,
  teammateWeaponIds,
  selectedWeaponCount,
  weaponCandidateCount,
  optimizeWeapons,
  setOptimizeWeapons,
  condStatus,
}: {
  disabled: boolean
  usableWeapons: readonly ICachedWeapon[]
  currentWeaponId: string | undefined
  teammateWeaponIds: Record<string, CharacterKey>
  selectedWeaponCount: number
  weaponCandidateCount: number
  optimizeWeapons: boolean
  setOptimizeWeapons: (v: boolean) => void
  condStatus: WeaponCondStatus
}) {
  const { t } = useTranslation([
    'page_character_optimize',
    'weaponNames_gen',
    'charNames_gen',
  ])
  const { gender } = useDBMeta()
  const database = useDatabase()
  const {
    teamCharId,
    teamChar: { conditional, optConfigId, key: characterKey },
  } = useContext(TeamCharacterContext)
  const optConfig = useOptConfig(optConfigId)!
  const { useTeammateWeapons, useOtherCharWeapons } = optConfig
  const { selected, toggle, select, unselect, reset } =
    useWeaponSelection(currentWeaponId)
  const getBlockReason = useCallback(
    (w: ICachedWeapon) =>
      getWeaponBlockReason(w, optConfig, characterKey, teammateWeaponIds),
    [optConfig, characterKey, teammateWeaponIds]
  )
  const isBlocked = useCallback(
    (w: ICachedWeapon) => !!getBlockReason(w),
    [getBlockReason]
  )
  const locKey = charKeyToLocCharKey(characterKey)
  const numTeammateWeapons = usableWeapons.filter(
    ({ id }) => id in teammateWeaponIds
  ).length
  const numOtherCharWeapons = usableWeapons.filter(
    ({ id, location }) =>
      !(id in teammateWeaponIds) && !!location && location !== locKey
  ).length
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)

  // Equipped weapon first, then by rarity/name/level. The order does not
  // depend on the selection, so cards do not jump around when clicked.
  const sortedWeapons = useMemo(
    () =>
      [...usableWeapons].sort(
        (a, b) =>
          +(b.id === currentWeaponId) - +(a.id === currentWeaponId) ||
          getWeaponStat(b.key).rarity - getWeaponStat(a.key).rarity ||
          a.key.localeCompare(b.key) ||
          b.level - a.level ||
          b.refinement - a.refinement
      ),
    [usableWeapons, currentWeaponId]
  )
  const weapons = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase()
    if (!term) return sortedWeapons
    return sortedWeapons.filter((w) => {
      // Match on the displayed (translated) weapon and owner names, and also
      // on the keys ("FavoniusSword" / "favonius sword")
      const owner = w.location
        ? database.chars.LocationToCharacterKey(w.location)
        : undefined
      const texts = [
        w.key,
        w.key.replace(/([a-z])([A-Z])/g, '$1 $2'),
        t(`weaponNames_gen:${w.key}`),
        ...(owner
          ? [
              owner,
              t(`charNames_gen:${charKeyToLocGenderedCharKey(owner, gender)}`),
            ]
          : []),
      ]
      return texts.some((text) => text.toLowerCase().includes(term))
    })
  }, [sortedWeapons, deferredSearch, database, t, gender])

  // Bulk selections skip blocked weapons (teammate / other character)
  const toggleRarity = useCallback(
    (rarity: number) => {
      const ids = usableWeapons
        .filter((w) => getWeaponStat(w.key).rarity === rarity && !isBlocked(w))
        .map(({ id }) => id)
      if (ids.every((id) => selected.has(id))) unselect(ids)
      else select(ids)
    },
    [usableWeapons, selected, select, unselect, isBlocked]
  )

  const resetWeaponConds = useCallback(() => {
    const keys = new Set<string>(usableWeapons.map(({ key }) => key))
    const tconditional = Object.fromEntries(
      Object.entries(conditional).filter(([k]) => !keys.has(k))
    )
    database.teamChars.set(teamCharId, (teamChar) => {
      teamChar.conditional = tconditional
    })
  }, [database, teamCharId, conditional, usableWeapons])

  return (
    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Alert severity="warning" variant="outlined" icon={<Science />}>
        {t('weaponOpt.runWarning')}
      </Alert>
      <CardThemed bgt="light">
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <Button
              disabled={disabled}
              startIcon={
                optimizeWeapons ? <CheckBox /> : <CheckBoxOutlineBlank />
              }
              color={optimizeWeapons ? 'success' : 'secondary'}
              onClick={() => setOptimizeWeapons(!optimizeWeapons)}
            >
              {t('weaponOpt.toggle')}
            </Button>
            <SqBadge color={selectedWeaponCount ? 'success' : 'warning'}>
              {t('weaponOpt.selectedCount', {
                count: selectedWeaponCount,
                total: usableWeapons.length,
              })}
            </SqBadge>
            <SqBadge color="info">
              {t('weaponOpt.distinctCount', { count: weaponCandidateCount })}
            </SqBadge>
            <Typography component="span">
              {t('weaponOpt.conds')} <WeaponCondBadge status={condStatus} />
            </Typography>
          </Box>
          <WeaponCondWarning status={condStatus} />
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <Button
              size="small"
              disabled={disabled}
              startIcon={
                useOtherCharWeapons ? <CheckBox /> : <CheckBoxOutlineBlank />
              }
              color={useOtherCharWeapons ? 'success' : 'secondary'}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  useOtherCharWeapons: !useOtherCharWeapons,
                })
              }
            >
              {t('weaponOpt.useOtherChar', { count: numOtherCharWeapons })}
            </Button>
            <Button
              size="small"
              disabled={disabled}
              startIcon={
                useTeammateWeapons ? <CheckBox /> : <CheckBoxOutlineBlank />
              }
              color={useTeammateWeapons ? 'warning' : 'secondary'}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  useTeammateWeapons: !useTeammateWeapons,
                })
              }
            >
              {t('weaponOpt.useTeammate', { count: numTeammateWeapons })}
            </Button>
          </Box>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <TextField
              size="small"
              label={t('weaponOpt.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: 220 }}
            />
            <ButtonGroup size="small" disabled={disabled}>
              {rarityQuickSelect.map((r) => {
                // Same eligible weapons as toggleRarity (blocked ones skipped)
                const ofRarity = usableWeapons.filter(
                  (w) => getWeaponStat(w.key).rarity === r && !isBlocked(w)
                )
                const all =
                  !!ofRarity.length &&
                  ofRarity.every(({ id }) => selected.has(id))
                return (
                  <BootstrapTooltip
                    key={r}
                    title={
                      <Typography>
                        {t(
                          all
                            ? 'weaponOpt.unselectRarity'
                            : 'weaponOpt.selectRarity',
                          { rarity: r }
                        )}
                      </Typography>
                    }
                  >
                    <Button
                      color={all ? 'success' : 'secondary'}
                      disabled={!ofRarity.length}
                      onClick={() => toggleRarity(r)}
                    >
                      {r} <StarRoundedIcon fontSize="inherit" />
                    </Button>
                  </BootstrapTooltip>
                )
              })}
            </ButtonGroup>
            <Button
              size="small"
              color="success"
              disabled={disabled || !weapons.length}
              onClick={() =>
                select(weapons.filter((w) => !isBlocked(w)).map(({ id }) => id))
              }
            >
              {deferredSearch.trim()
                ? t('weaponOpt.selectShown')
                : t('weaponOpt.selectAll')}
            </Button>
            <Button
              size="small"
              color="secondary"
              disabled={disabled}
              onClick={reset}
            >
              {t('weaponOpt.clearButEquipped')}
            </Button>
            <Button
              size="small"
              color="error"
              disabled={disabled}
              startIcon={<Replay />}
              onClick={resetWeaponConds}
            >
              {t('weaponOpt.resetConds')}
            </Button>
          </Box>
        </CardContent>
      </CardThemed>

      <Grid container spacing={1} columns={{ xs: 1, sm: 2, md: 3, lg: 4 }}>
        {weapons.map((w) => (
          <Grid size={1} key={w.id}>
            <WeaponSelectCard
              weapon={w}
              selected={selected.has(w.id)}
              isCurrent={w.id === currentWeaponId}
              teammate={teammateWeaponIds[w.id]}
              blockReason={getBlockReason(w)}
              onToggle={toggle}
              disabled={disabled}
            />
          </Grid>
        ))}
      </Grid>
      {!weapons.length && (
        <Typography color="text.secondary">
          {t('weaponOpt.noWeapon')}
        </Typography>
      )}
    </CardContent>
  )
}
