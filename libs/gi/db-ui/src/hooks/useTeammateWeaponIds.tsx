import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { notEmpty } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import { useContext, useMemo } from 'react'
import { TeamCharacterContext } from '../contexts'
import { useDatabase } from './useDatabase'

/**
 * Weapons (from the database) used by the other characters of the current
 * team, mapped to the teammate using it. Mirrors `useTeammateArtifactIds`.
 */
export function useTeammateWeaponIds(): Record<string, CharacterKey> {
  const {
    teamCharId,
    team: { loadoutData },
  } = useContext(TeamCharacterContext)
  const database = useDatabase()
  // Recompute when weapons move (equip/swap) or a saved build changes weapon
  const weapons = useDataManagerValues(database.weapons)
  const builds = useDataManagerValues(database.builds)
  return useMemo(() => {
    void weapons
    void builds
    const result: Record<string, CharacterKey> = {}
    loadoutData
      .filter(notEmpty)
      .filter((loadoutDatum) => loadoutDatum.teamCharId !== teamCharId)
      .forEach((loadoutDatum) => {
        const charKey = database.teamChars.get(loadoutDatum.teamCharId)?.key
        const { id } = database.teams.getLoadoutWeapon(loadoutDatum)
        if (charKey && id && database.weapons.get(id)) result[id] = charKey
      })
    return result
  }, [database, loadoutData, teamCharId, weapons, builds])
}
