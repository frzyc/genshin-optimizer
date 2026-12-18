import { objKeyValMap } from '@genshin-optimizer/common/util'
import {
  allStellarReactionKeys,
  type WeaponKey,
} from '@genshin-optimizer/gi/consts'
import { equal, input, subscript } from '@genshin-optimizer/gi/wr'
import { cond, st, stg, trans } from '../../../SheetUtil'
import type { IWeaponSheet } from '../../IWeaponSheet'
import { dataObjForWeaponSheet } from '../../util'
import { headerTemplate, WeaponSheet } from '../../WeaponSheet'

const key: WeaponKey = 'Silverdawn'
const [, trm] = trans('weapon', key)

const atk_arr = [-1, 0.4, 0.52, 0.64, 0.76, 0.88]
const stellar_critDMG_arr = [-1, 0.4, 0.52, 0.64, 0.76, 0.88]
const energyArr = [-1, 10, 10.5, 11, 11.5, 12]

const [condBequestPath, condBequest] = cond(key, 'bequest')
const bequest_atk_ = equal(
  condBequest,
  'on',
  subscript(input.weapon.refinement, atk_arr)
)
const bequest_stellar_critDMG_obj = objKeyValMap(
  allStellarReactionKeys,
  (k) => [
    `${k}_critDMG_`,
    equal(
      condBequest,
      'on',
      subscript(input.weapon.refinement, stellar_critDMG_arr)
    ),
  ]
)

const data = dataObjForWeaponSheet(key, {
  premod: {
    atk_: bequest_atk_,
    ...bequest_stellar_critDMG_obj,
  },
})

const sheet: IWeaponSheet = {
  document: [
    {
      value: condBequest,
      path: condBequestPath,
      header: headerTemplate(key, st('conditional')),
      name: st('afterUse.skillOrBurst'),
      states: {
        on: {
          fields: [
            {
              node: bequest_atk_,
            },
            ...Object.values(bequest_stellar_critDMG_obj).map((node) => ({
              node,
            })),
            {
              text: stg('duration'),
              value: 6,
              unit: 's',
            },
          ],
        },
      },
    },
    {
      header: headerTemplate(key, st('base')),
      fields: [
        {
          text: trm('energyRegen'),
          value: (data) => energyArr[data.get(input.weapon.refinement).value],
        },
        {
          text: stg('cd'),
          value: 18,
          unit: 's',
        },
      ],
    },
  ],
}
export default new WeaponSheet(sheet, data)
