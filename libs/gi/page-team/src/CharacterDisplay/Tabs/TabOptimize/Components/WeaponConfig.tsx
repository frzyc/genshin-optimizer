import { useBoolState } from '@genshin-optimizer/common/react-util'
import {
  BootstrapTooltip,
  CardThemed,
  InfoTooltip,
  ModalWrapper,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import type { CharacterKey, WeaponKey } from '@genshin-optimizer/gi/consts'
import { charKeyToLocCharKey } from '@genshin-optimizer/gi/consts'
import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import {
  TeamCharacterContext,
  useDatabase,
  useDBMeta,
  useOptConfig,
} from '@genshin-optimizer/gi/db-ui'
import { getWeaponSheet } from '@genshin-optimizer/gi/sheets'
import { getWeaponStat } from '@genshin-optimizer/gi/stats'
import {
  CharacterName,
  CharIconSide,
  DataContext,
  DocumentDisplay,
  getTeamDataCalc,
  WeaponCardObj,
  WeaponName,
} from '@genshin-optimizer/gi/ui'
import {
  CheckBox,
  CheckBoxOutlineBlank,
  Replay,
  Science,
  Tune,
} from '@mui/icons-material'
import CloseIcon from '@mui/icons-material/Close'
import SettingsIcon from '@mui/icons-material/Settings'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  CardContent,
  Checkbox,
  Divider,
  Grid,
  IconButton,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  Suspense,
  useCallback,
  useContext,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'
import { getWeaponCondInfo } from '../weaponConditionals'
import type { WeaponBlockReason } from '../weaponPool'
import {
  filterWeapons,
  getSelectedWeaponIds,
  getWeaponBlockReason,
} from '../weaponPool'

function ExperimentalBadge() {
  return (
    <SqBadge color="warning" sx={{ display: 'inline-flex', gap: 0.5 }}>
      <Science sx={{ fontSize: '1em' }} /> Experimental
    </SqBadge>
  )
}

type WeaponCondStatus = {
  /** Tested weapon keys whose passive has conditionals */
  withConds: number
  /** Tested weapon keys with at least one conditional enabled */
  enabled: number
  /** Tested weapon keys with conditionals, but none enabled */
  missing: WeaponKey[]
}

function WeaponCondBadge({ status }: { status: WeaponCondStatus }) {
  const { withConds, enabled } = status
  if (!withConds) return <SqBadge color="info">none needed</SqBadge>
  return (
    <SqBadge color={enabled === withConds ? 'success' : 'warning'}>
      {enabled}/{withConds} set
    </SqBadge>
  )
}

function WeaponCondWarning({
  status: { missing },
}: {
  status: WeaponCondStatus
}) {
  if (!missing.length) return null
  return (
    <Typography variant="caption" color="warning.main" component="div">
      Conditionals off:{' '}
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

/** Read/update the selection of weapons used by the weapon optimization. */
function useWeaponSelection(currentWeaponId: string | undefined) {
  const database = useDatabase()
  const {
    teamChar: { optConfigId },
  } = useContext(TeamCharacterContext)
  const { weaponSelection } = useOptConfig(optConfigId)!
  const selected = useMemo(
    () => getSelectedWeaponIds(weaponSelection, currentWeaponId),
    [weaponSelection, currentWeaponId]
  )
  const setSelected = useCallback(
    (ids: Iterable<string> | undefined) =>
      database.optConfigs.set(optConfigId, {
        weaponSelection: ids ? [...new Set(ids)] : undefined,
      }),
    [database, optConfigId]
  )
  const toggle = useCallback(
    (id: string) => {
      const next = new Set(selected)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      setSelected(next)
    },
    [selected, setSelected]
  )
  const select = useCallback(
    (ids: string[]) => setSelected([...selected, ...ids]),
    [selected, setSelected]
  )
  const unselect = useCallback(
    (ids: string[]) =>
      setSelected([...selected].filter((i) => !ids.includes(i))),
    [selected, setSelected]
  )
  // Back to the default: only the current weapon
  const reset = useCallback(() => setSelected(undefined), [setSelected])
  return { selected, toggle, select, unselect, reset }
}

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
                <strong>Weapon Optimization</strong>
              </Typography>
              <ExperimentalBadge />
              <InfoTooltip
                title={
                  <Typography>
                    Optimizes the weapon together with the artifacts, using the
                    weapons selected in the settings.
                  </Typography>
                }
              />
            </Box>
            {optimizeWeapons && (
              <Stack spacing={0.5} sx={{ mt: 1 }}>
                <Typography>
                  Weapons selected{' '}
                  <SqBadge color={selectedWeaponCount ? 'success' : 'warning'}>
                    {selectedWeaponCount}/{usableWeapons.length}
                  </SqBadge>
                </Typography>
                <Typography>
                  Distinct weapons to test{' '}
                  <SqBadge color="info">{weaponCandidateCount || 1}</SqBadge>
                </Typography>
                <Typography>
                  Weapon conditionals <WeaponCondBadge status={condStatus} />
                </Typography>
                <WeaponCondWarning status={condStatus} />
                {!selectedWeaponCount && (
                  <Typography variant="caption" color="warning.main">
                    No weapon selected, using the equipped weapon.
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
            Optimize Weapons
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
            <Typography variant="h6">Weapon Optimization</Typography>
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

const rarityQuickSelect = [5, 4, 3] as const

function WeaponConfigModalContent({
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
      // Match on key ("FavoniusSword") and on the spaced name ("favonius sword")
      const key = w.key.toLowerCase()
      const spaced = w.key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
      const loc = w.location
        ? database.chars.LocationToCharacterKey(w.location).toLowerCase()
        : ''
      return key.includes(term) || spaced.includes(term) || loc.includes(term)
    })
  }, [sortedWeapons, deferredSearch, database])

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
        Each selected weapon adds one optimization run.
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
              Optimize Weapons
            </Button>
            <SqBadge color={selectedWeaponCount ? 'success' : 'warning'}>
              {selectedWeaponCount}/{usableWeapons.length} selected
            </SqBadge>
            <SqBadge color="info">{weaponCandidateCount} distinct</SqBadge>
            <Typography component="span">
              Conditionals <WeaponCondBadge status={condStatus} />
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
              Use other characters' weapons ({numOtherCharWeapons})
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
              Use teammates' weapons ({numTeammateWeapons})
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
              label="Search weapon or character"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: 220 }}
            />
            <ButtonGroup size="small" disabled={disabled}>
              {rarityQuickSelect.map((r) => {
                const ofRarity = usableWeapons.filter(
                  (w) => getWeaponStat(w.key).rarity === r
                )
                const all =
                  !!ofRarity.length &&
                  ofRarity.every(({ id }) => selected.has(id))
                return (
                  <BootstrapTooltip
                    key={r}
                    title={
                      <Typography>
                        {all ? 'Unselect' : 'Select'} all {r}-star weapons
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
              Select {deferredSearch.trim() ? 'shown' : 'all'}
            </Button>
            <Button
              size="small"
              color="secondary"
              disabled={disabled}
              onClick={reset}
            >
              Clear all but equipped
            </Button>
            <Button
              size="small"
              color="error"
              disabled={disabled}
              startIcon={<Replay />}
              onClick={resetWeaponConds}
            >
              Reset conditionals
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
        <Typography color="text.secondary">No weapon found.</Typography>
      )}
    </CardContent>
  )
}

/** A weapon card (same look as the Weapons tab) with a "use" checkbox. */
function WeaponSelectCard({
  weapon,
  selected: checked,
  isCurrent,
  teammate,
  blockReason,
  onToggle,
  disabled: disabledProp,
}: {
  weapon: ICachedWeapon
  selected: boolean
  isCurrent: boolean
  /** Teammate (in the current team) using this weapon */
  teammate?: CharacterKey
  /** Why this weapon is never tested, if it is blocked */
  blockReason?: WeaponBlockReason
  onToggle: (id: string) => void
  disabled: boolean
}) {
  const { gender } = useDBMeta()
  const database = useDatabase()
  const {
    teamChar: { key: characterKey },
  } = useContext(TeamCharacterContext)
  const blocked = !!blockReason
  const disabled = disabledProp || blocked
  // Character that has this weapon equipped, if it is not this character
  const owner: CharacterKey | undefined =
    weapon.location && weapon.location !== charKeyToLocCharKey(characterKey)
      ? database.chars.LocationToCharacterKey(weapon.location)
      : undefined
  // Character because of which the weapon is blocked
  const blockedBy = blockReason === 'teammate' ? teammate : owner
  // A blocked weapon is never tested, even if it was checked before
  const selected = checked && !blocked
  const {
    teamChar: { conditional },
  } = useContext(TeamCharacterContext)
  const [showConds, setShowConds] = useState(false)
  const charData = useContext(DataContext).data?.data[0]
  const { hasConds, numActive: numCondsOn } = useMemo(
    () => getWeaponCondInfo(weapon, charData, conditional),
    [weapon, charData, conditional]
  )
  const onClick = useCallback(
    () => !disabled && onToggle(weapon.id),
    [disabled, onToggle, weapon.id]
  )

  return (
    <CardThemed
      bgt="light"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: (theme) =>
          selected ? `0 0 0 2px ${theme.palette.success.main}` : undefined,
        transition: 'opacity 0.15s',
        opacity: selected ? 1 : 0.6,
        '&:hover': { opacity: 1 },
        // Blocked: "not-allowed" cursor on the whole card
        ...(blocked && {
          cursor: 'not-allowed',
          '& .MuiCardActionArea-root': { cursor: 'not-allowed' },
        }),
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          pr: 1,
          bgcolor: selected ? 'success.dark' : 'transparent',
        }}
      >
        <Checkbox
          size="small"
          color="default"
          checked={selected}
          disabled={disabled}
          onChange={() => onToggle(weapon.id)}
        />
        <Typography
          variant="body2"
          sx={{ flexGrow: 1, cursor: disabled ? undefined : 'pointer' }}
          onClick={onClick}
        >
          <strong>{selected ? 'Use' : 'Not used'}</strong>
        </Typography>
        {isCurrent && <SqBadge color="info">Equipped</SqBadge>}
        {blocked && (
          <BootstrapTooltip
            title={
              blockedBy ? (
                <Typography>
                  {blockReason === 'teammate' ? 'Used by' : 'Equipped by'}{' '}
                  <CharacterName characterKey={blockedBy} gender={gender} />
                </Typography>
              ) : (
                ''
              )
            }
          >
            <span>
              <SqBadge color="secondary">Not allowed</SqBadge>
            </span>
          </BootstrapTooltip>
        )}
        {teammate && (
          <BootstrapTooltip
            title={
              <Typography>
                Used by{' '}
                <CharacterName characterKey={teammate} gender={gender} />
              </Typography>
            }
          >
            <span>
              <SqBadge
                color={blockReason === 'teammate' ? 'secondary' : 'warning'}
                sx={{ display: 'inline-flex', alignItems: 'center' }}
              >
                <CharIconSide characterKey={teammate} />
                Teammate
              </SqBadge>
            </span>
          </BootstrapTooltip>
        )}
        {!!numCondsOn && <SqBadge color="success">{numCondsOn} cond.</SqBadge>}
        {selected && hasConds && !numCondsOn && (
          <SqBadge color="warning">cond. off</SqBadge>
        )}
      </Box>
      <Box sx={{ flexGrow: 1 }}>
        <WeaponCardObj
          weapon={weapon}
          onClick={onClick}
          extraButtons={
            hasConds ? (
              <BootstrapTooltip
                title={
                  blocked ? (
                    ''
                  ) : (
                    <Typography>Weapon passive conditionals</Typography>
                  )
                }
              >
                <span>
                  <Button
                    size="small"
                    color={showConds && !blocked ? 'success' : 'info'}
                    disabled={blocked}
                    onClick={() => setShowConds((v) => !v)}
                  >
                    <Tune />
                  </Button>
                </span>
              </BootstrapTooltip>
            ) : undefined
          }
        />
      </Box>
      {showConds && !blocked && (
        <Suspense
          fallback={
            <Skeleton variant="rectangular" width="100%" height={100} />
          }
        >
          <WeaponConditionals weapon={weapon} disabled={disabled} />
        </Suspense>
      )}
    </CardThemed>
  )
}

/**
 * Displays the weapon sheet (with its conditionals) computed as if the
 * character had this weapon equipped, so the displayed values are accurate.
 */
function WeaponConditionals({
  weapon,
  disabled,
}: {
  weapon: ICachedWeapon
  disabled: boolean
}) {
  const database = useDatabase()
  const { gender } = useDBMeta()
  const {
    teamId,
    teamCharId,
    teamChar: { key: characterKey, conditional },
  } = useContext(TeamCharacterContext)
  const dataContext = useContext(DataContext)
  const sheet = getWeaponSheet(weapon.key)

  const providerValue = useMemo(() => {
    // `conditional` is a dependency so the values update when toggled
    void conditional
    const teamData = getTeamDataCalc(
      database,
      teamId,
      gender,
      teamCharId,
      0,
      undefined,
      weapon
    )
    const charData = teamData?.[characterKey]
    if (!teamData || !charData) return undefined
    return { ...dataContext, data: charData.target, teamData }
  }, [
    conditional,
    database,
    teamId,
    gender,
    teamCharId,
    weapon,
    characterKey,
    dataContext,
  ])

  if (!providerValue || !sheet?.document) return null
  return (
    <DataContext.Provider value={providerValue}>
      <CardContent sx={{ pt: 0 }}>
        <DocumentDisplay sections={sheet.document} disabled={disabled} />
      </CardContent>
    </DataContext.Provider>
  )
}
