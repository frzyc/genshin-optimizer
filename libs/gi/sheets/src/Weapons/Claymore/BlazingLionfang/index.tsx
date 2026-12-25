import type { WeaponKey } from '@genshin-optimizer/gi/consts'
import {
  constant,
  equal,
  infoMut,
  input,
  prod,
  subscript,
} from '@genshin-optimizer/gi/wr'
import { customDmgNode } from '../../../Characters/dataUtil'
import { cond, st, stg, trans } from '../../../SheetUtil'
import type { IWeaponSheet } from '../../IWeaponSheet'
import { dataObjForWeaponSheet } from '../../util'
import { headerTemplate, WeaponSheet } from '../../WeaponSheet'

const key: WeaponKey = 'BlazingLionfang'
const [, trm] = trans('weapon', key)

const atk_arr = [-1, 0.2, 0.25, 0.3, 0.35, 0.4]
const dmg_arr = [-1, 2.8, 3.5, 4.2, 4.9, 5.6]

const [condSparkPath, condSpark] = cond(key, 'spark')
const spark_atk_ = equal(
  condSpark,
  'on',
  subscript(input.weapon.refinement, atk_arr)
)
// The switch-in DMG is part of the Revitalizing Spark effect
const dmg = equal(
  input.weapon.key,
  key,
  equal(
    condSpark,
    'on',
    customDmgNode(
      prod(
        subscript(input.weapon.refinement, dmg_arr, { unit: '%' }),
        input.total.atk
      ),
      'elemental',
      { hit: { ele: constant('physical') } }
    )
  )
)

const data = dataObjForWeaponSheet(
  key,
  {
    premod: {
      atk_: spark_atk_,
    },
  },
  {
    dmg,
  }
)

const sheet: IWeaponSheet = {
  document: [
    {
      value: condSpark,
      path: condSparkPath,
      header: headerTemplate(key, st('conditional')),
      name: trm('sparkCond'),
      states: {
        on: {
          fields: [
            {
              node: spark_atk_,
            },
            {
              node: infoMut(dmg, { name: trm('switchDmg') }),
            },
            {
              text: stg('cd'),
              value: 14,
              unit: 's',
            },
          ],
        },
      },
    },
  ],
}
export default new WeaponSheet(sheet, data)
