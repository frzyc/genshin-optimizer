import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useForceUpdate } from '@genshin-optimizer/common/react-util'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import type { LoadoutDatum, OptConfig } from '@genshin-optimizer/gi/db'
import { useDatabase, useTeammateWeaponIds } from '@genshin-optimizer/gi/db-ui'
import { useCallback, useEffect, useMemo } from 'react'
import { dedupeWeapons, filterWeapons, getUsableWeapons } from './weaponPool'

/**
 * State of the weapon optimization for the optimize tab: the weapons the
 * character can use, the weapon currently used by the loadout, the teammates'
 * weapons and the weapons that will be tested.
 */
export function useWeaponPool(
  characterKey: CharacterKey,
  loadoutDatum: LoadoutDatum,
  optConfig: OptConfig
) {
  const database = useDatabase()
  const allWeapons = useDataManagerValues(database.weapons)
  const usableWeapons = useMemo(
    () => getUsableWeapons(allWeapons, characterKey),
    [allWeapons, characterKey]
  )
  // Weapon currently used by this loadout. Recomputed when any weapon changes
  // (equipping changes weapon locations) and when the loadout's build/TC
  // changes (e.g. changing the weapon of a saved build).
  const [loadoutDirty, setLoadoutDirty] = useForceUpdate()
  useEffect(
    () => database.teams.followLoadoutDatum(loadoutDatum, setLoadoutDirty),
    [database, loadoutDatum, setLoadoutDirty]
  )
  const currentWeaponId = useMemo(
    () =>
      loadoutDirty &&
      allWeapons &&
      database.teams.getLoadoutWeapon(loadoutDatum).id,
    [loadoutDirty, allWeapons, database, loadoutDatum]
  )
  const teammateWeaponIds = useTeammateWeaponIds()
  /**
   * Weapons the optimizer will try, deduplicated (identical weapons give
   * identical results) and ordered so that the strongest candidates go first.
   */
  const getWeaponCandidates = useCallback(
    (optConfig: OptConfig, currentWeaponId?: string) =>
      dedupeWeapons(
        filterWeapons(
          usableWeapons,
          optConfig,
          currentWeaponId,
          characterKey,
          teammateWeaponIds
        ),
        characterKey,
        currentWeaponId
      ),
    [usableWeapons, characterKey, teammateWeaponIds]
  )
  const weaponCandidateCount = useMemo(
    () => getWeaponCandidates(optConfig, currentWeaponId).length,
    [getWeaponCandidates, optConfig, currentWeaponId]
  )
  const selectedWeaponCount = useMemo(
    () =>
      filterWeapons(
        usableWeapons,
        optConfig,
        currentWeaponId,
        characterKey,
        teammateWeaponIds
      ).length,
    [usableWeapons, optConfig, currentWeaponId, characterKey, teammateWeaponIds]
  )
  return {
    usableWeapons,
    currentWeaponId,
    teammateWeaponIds,
    getWeaponCandidates,
    weaponCandidateCount,
    selectedWeaponCount,
  }
}
