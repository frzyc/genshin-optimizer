import type { WeaponKey } from '@genshin-optimizer/gi/consts'
import { allStats } from '@genshin-optimizer/gi/stats'
import type { NumNode } from '@genshin-optimizer/gi/wr'
import {
  equal,
  infoMut,
  input,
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

// "Attendant's Measure", enhanced by Stellar-Conduct reactions and DMG
const [condMeasurePath, condMeasure] = cond(key, 'measure')
const [condEnhancedPath, condEnhanced] = cond(key, 'enhanced')
const enhanced = (node: NumNode) =>
  equal(condMeasure, 'on', equal(condEnhanced, 'on', node))

const stellarconduct_dmg_ = subscript(
  input.weapon.refinement,
  stellarconduct_dmg_arr,
  { unit: '%' }
)
const measure_stellarconduct_dmg_disp = infoMut(
  equal(condMeasure, 'on', stellarconduct_dmg_),
  { path: 'stellarconduct_dmg_', isTeamBuff: true }
)
const enhanced_stellarconduct_dmg_disp = infoMut(
  enhanced(stellarconduct_dmg_),
  { path: 'stellarconduct_dmg_', isTeamBuff: true }
)
const measure_stellarconduct_dmg_ = equal(
  input.activeCharKey,
  target.charKey,
  sum(measure_stellarconduct_dmg_disp, enhanced_stellarconduct_dmg_disp)
)
const enhanced_atk_ = infoMut(
  enhanced(subscript(input.weapon.refinement, atk_arr)),
  { path: 'atk_' }
)

const data = dataObjForWeaponSheet(key, {
  premod: {
    atk_: sum(atk_, enhanced_atk_),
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
      name: trm('measure'),
      states: {
        on: {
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
      },
    },
    {
      value: condEnhanced,
      path: condEnhancedPath,
      teamBuff: true,
      canShow: equal(condMeasure, 'on', 1),
      header: headerTemplate(key, st('conditional')),
      name: st('elementalReaction.stellar.triggerOrHitSc'),
      states: {
        on: {
          fields: [
            {
              node: enhanced_atk_,
            },
            {
              node: enhanced_stellarconduct_dmg_disp,
            },
          ],
        },
      },
    },
  ],
}
export default new WeaponSheet(sheet, data)
