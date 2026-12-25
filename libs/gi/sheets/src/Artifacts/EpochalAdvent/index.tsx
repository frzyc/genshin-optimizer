import { objKeyValMap } from '@genshin-optimizer/common/util'
import {
  type ArtifactSetKey,
  allStellarReactionKeys,
} from '@genshin-optimizer/gi/consts'
import type { Data } from '@genshin-optimizer/gi/wr'
import { equal, greaterEq, input, percent } from '@genshin-optimizer/gi/wr'
import { cond, trans } from '../../SheetUtil'
import { ArtifactSheet, setHeaderTemplate } from '../ArtifactSheet'
import { dataObjForArtifactSheet } from '../dataUtil'
import type { SetEffectSheet } from '../IArtifactSheet'

const key: ArtifactSetKey = 'EpochalAdvent'
const setHeader = setHeaderTemplate(key)
const [, trm] = trans('artifact', key)

const set2_atk_ = greaterEq(input.artSet.EpochalAdvent, 2, percent(0.18))

// Undying Radiance lasts while the wearer holds at least 1 Starspark
const [condRadiancePath, condRadiance] = cond(key, 'undyingRadiance')
const set4_cryo_critRate_ = greaterEq(
  input.artSet.EpochalAdvent,
  4,
  equal(condRadiance, 'on', percent(0.2))
)
// The additional CRIT Rate only applies to Cryo Stellar Glimmer reaction DMG
const set4_stellar_cryo_critRate_obj = objKeyValMap(
  allStellarReactionKeys,
  (k) => [
    `${k}_cryo_critRate_`,
    greaterEq(
      input.artSet.EpochalAdvent,
      4,
      equal(condRadiance, 'on', percent(0.2))
    ),
  ]
)

export const data: Data = dataObjForArtifactSheet(key, {
  premod: {
    atk_: set2_atk_,
    cryo_critRate_: set4_cryo_critRate_,
    ...set4_stellar_cryo_critRate_obj,
  },
})

const sheet: SetEffectSheet = {
  2: { document: [{ header: setHeader(2), fields: [{ node: set2_atk_ }] }] },
  4: {
    document: [
      {
        header: setHeader(4),
        path: condRadiancePath,
        value: condRadiance,
        name: trm('condName'),
        states: {
          on: {
            fields: [
              { node: set4_cryo_critRate_ },
              ...Object.values(set4_stellar_cryo_critRate_obj).map((node) => ({
                node,
              })),
            ],
          },
        },
      },
    ],
  },
}
export default new ArtifactSheet(sheet, data)
