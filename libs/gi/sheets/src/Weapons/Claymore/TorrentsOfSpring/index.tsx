import type { WeaponKey } from '@genshin-optimizer/gi/consts'
import { allStats } from '@genshin-optimizer/gi/stats'
import {
  constant,
  equal,
  infoMut,
  input,
  lookup,
  naught,
  prod,
  subscript,
  sum,
  target,
} from '@genshin-optimizer/gi/wr'
import { cond, st, stg, trans } from '../../../SheetUtil'
import type { IWeaponSheet } from '../../IWeaponSheet'
import { dataObjForWeaponSheet } from '../../util'
import { headerTemplate, WeaponSheet } from '../../WeaponSheet'

const key: WeaponKey = 'TorrentsOfSpring'
const data_gen = allStats.weapon.data[key]
const [, trm] = trans('weapon', key)

const atk_arr = data_gen.refinementBonus.atk_
if (!atk_arr)
  throw new Error(`data_gen.refinementBonus.atk_ for ${key} was undefined`)
const stellarconduct_dmg_arr = [-1, 0.2, 0.25, 0.3, 0.35, 0.4]

const atk_ = infoMut(subscript(input.weapon.refinement, atk_arr), {
  path: 'atk_',
})

// "Attendant's Measure": `on` is the base effect, `enhanced` is the effect
// after it has been enhanced by a Stellar-Conduct hit (bonuses are doubled)
const [condMeasurePath, condMeasure] = cond(key, 'measure')
const measureMult = lookup(
  condMeasure,
  { on: constant(1), enhanced: constant(2) },
  naught
)

const measure_stellarconduct_dmg_disp = infoMut(
  prod(
    measureMult,
    subscript(input.weapon.refinement, stellarconduct_dmg_arr, { unit: '%' })
  ),
  { path: 'stellarconduct_dmg_', isTeamBuff: true }
)
const measure_stellarconduct_dmg_ = equal(
  input.activeCharKey,
  target.charKey,
  measure_stellarconduct_dmg_disp
)
const measure_atk_disp = infoMut(
  equal(condMeasure, 'enhanced', subscript(input.weapon.refinement, atk_arr)),
  { path: 'atk_' }
)

const data = dataObjForWeaponSheet(key, {
  premod: {
    atk_: sum(atk_, measure_atk_disp),
  },
  teamBuff: {
    premod: {
      stellarconduct_dmg_: measure_stellarconduct_dmg_,
    },
  },
})

const sheet: IWeaponSheet = {
  document: [
    {
      header: headerTemplate(key, st('base')),
      fields: [
        {
          node: atk_,
        },
      ],
    },
    {
      value: condMeasure,
      path: condMeasurePath,
      teamBuff: true,
      header: headerTemplate(key, st('conditional')),
      name: st('hitOp.electro'),
      states: {
        on: {
          name: trm('measure'),
          fields: [
            {
              node: measure_stellarconduct_dmg_disp,
            },
            {
              text: stg('duration'),
              value: 15,
              unit: 's',
            },
          ],
        },
        enhanced: {
          name: trm('measureEnhanced'),
          fields: [
            {
              node: measure_atk_disp,
            },
            {
              node: measure_stellarconduct_dmg_disp,
            },
            {
              text: stg('duration'),
              value: 15,
              unit: 's',
            },
          ],
        },
      },
    },
  ],
}
export default new WeaponSheet(sheet, data)
