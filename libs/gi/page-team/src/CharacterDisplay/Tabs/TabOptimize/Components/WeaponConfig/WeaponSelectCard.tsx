import {
  BootstrapTooltip,
  CardThemed,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import { charKeyToLocCharKey } from '@genshin-optimizer/gi/consts'
import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import {
  TeamCharacterContext,
  useDatabase,
  useDBMeta,
} from '@genshin-optimizer/gi/db-ui'
import {
  CharacterName,
  CharIconSide,
  DataContext,
  WeaponCardObj,
} from '@genshin-optimizer/gi/ui'
import { Tune } from '@mui/icons-material'
import { Box, Button, Checkbox, Skeleton, Typography } from '@mui/material'
import { Suspense, useCallback, useContext, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { getWeaponCondInfo } from '../../weaponConditionals'
import type { WeaponBlockReason } from '../../weaponPool'
import { WeaponConditionals } from './WeaponConditionals'

/** A weapon card (same look as the Weapons tab) with a "use" checkbox. */
export function WeaponSelectCard({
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
  const { t } = useTranslation('page_character_optimize')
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
          <strong>
            {selected ? t('weaponOpt.card.use') : t('weaponOpt.card.notUsed')}
          </strong>
        </Typography>
        {isCurrent && (
          <SqBadge color="info">{t('weaponOpt.card.equipped')}</SqBadge>
        )}
        {blocked && (
          <BootstrapTooltip
            title={
              blockedBy ? (
                <Typography>
                  <Trans
                    t={t}
                    i18nKey={
                      blockReason === 'teammate'
                        ? 'weaponOpt.card.usedBy'
                        : 'weaponOpt.card.equippedBy'
                    }
                  >
                    Used by{' '}
                    <CharacterName characterKey={blockedBy} gender={gender} />
                  </Trans>
                </Typography>
              ) : (
                ''
              )
            }
          >
            <span>
              <SqBadge color="secondary">
                {t('weaponOpt.card.notAllowed')}
              </SqBadge>
            </span>
          </BootstrapTooltip>
        )}
        {teammate && (
          <BootstrapTooltip
            title={
              <Typography>
                <Trans t={t} i18nKey="weaponOpt.card.usedBy">
                  Used by{' '}
                  <CharacterName characterKey={teammate} gender={gender} />
                </Trans>
              </Typography>
            }
          >
            <span>
              <SqBadge
                color={blockReason === 'teammate' ? 'secondary' : 'warning'}
                sx={{ display: 'inline-flex', alignItems: 'center' }}
              >
                <CharIconSide characterKey={teammate} />
                {t('weaponOpt.card.teammate')}
              </SqBadge>
            </span>
          </BootstrapTooltip>
        )}
        {!!numCondsOn && (
          <SqBadge color="success">
            {t('weaponOpt.card.condsOn', { count: numCondsOn })}
          </SqBadge>
        )}
        {selected && hasConds && !numCondsOn && (
          <SqBadge color="warning">{t('weaponOpt.card.condsOff')}</SqBadge>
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
                    <Typography>{t('weaponOpt.card.passiveConds')}</Typography>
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
