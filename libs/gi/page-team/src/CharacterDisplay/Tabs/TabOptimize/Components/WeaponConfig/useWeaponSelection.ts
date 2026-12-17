import {
  TeamCharacterContext,
  useDatabase,
  useOptConfig,
} from '@genshin-optimizer/gi/db-ui'
import { useCallback, useContext, useMemo } from 'react'
import { getSelectedWeaponIds } from '../../weaponPool'

/** Read/update the selection of weapons used by the weapon optimization. */
export function useWeaponSelection(currentWeaponId: string | undefined) {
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
