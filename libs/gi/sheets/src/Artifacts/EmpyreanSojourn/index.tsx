import type { ArtifactSetKey } from '@genshin-optimizer/gi/consts'
import type { Data } from '@genshin-optimizer/gi/wr'
import { greaterEq, input, percent } from '@genshin-optimizer/gi/wr'
import { ArtifactSheet, setHeaderTemplate } from '../ArtifactSheet'
import { dataObjForArtifactSheet } from '../dataUtil'
import type { SetEffectSheet } from '../IArtifactSheet'

const key: ArtifactSetKey = 'EmpyreanSojourn'
const setHeader = setHeaderTemplate(key)

const set2_enerRech_ = greaterEq(input.artSet.EmpyreanSojourn, 2, percent(0.2))
// The 4pc data also holds values for an announced later upgrade
// (Lantern Rite); only the current Skill and Burst DMG bonus is modeled
const set4_skill_dmg_ = greaterEq(
  input.artSet.EmpyreanSojourn,
  4,
  percent(0.25)
)
const set4_burst_dmg_ = greaterEq(
  input.artSet.EmpyreanSojourn,
  4,
  percent(0.25)
)

export const data: Data = dataObjForArtifactSheet(key, {
  premod: {
    enerRech_: set2_enerRech_,
    skill_dmg_: set4_skill_dmg_,
    burst_dmg_: set4_burst_dmg_,
  },
})

const sheet: SetEffectSheet = {
  2: {
    document: [{ header: setHeader(2), fields: [{ node: set2_enerRech_ }] }],
  },
  4: {
    document: [
      {
        header: setHeader(4),
        fields: [{ node: set4_skill_dmg_ }, { node: set4_burst_dmg_ }],
      },
    ],
  },
}
export default new ArtifactSheet(sheet, data)
