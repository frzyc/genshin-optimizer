import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import {
  TeamCharacterContext,
  useDatabase,
  useDBMeta,
} from '@genshin-optimizer/gi/db-ui'
import { getWeaponSheet } from '@genshin-optimizer/gi/sheets'
import {
  DataContext,
  DocumentDisplay,
  getTeamDataCalc,
} from '@genshin-optimizer/gi/ui'
import { CardContent } from '@mui/material'
import { useContext, useMemo } from 'react'

/**
 * Displays the weapon sheet (with its conditionals) computed as if the
 * character had this weapon equipped, so the displayed values are accurate.
 */
export function WeaponConditionals({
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
