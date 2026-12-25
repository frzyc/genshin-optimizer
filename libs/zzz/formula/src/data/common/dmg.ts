import {
  cmpGT,
  lookup,
  max,
  min,
  prod,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import type { TagMapNodeEntries } from '../util'
import { enemy, own, ownBuff, percent } from '../util'
import { isStunned } from './enemy'

const defLevelFactor = [
  -1, 50, 54, 58, 62, 66, 71, 76, 82, 88, 94, 100, 107, 114, 121, 129, 137, 145,
  153, 162, 172, 181, 191, 201, 211, 222, 233, 245, 256, 268, 281, 293, 306,
  319, 333, 347, 361, 375, 390, 405, 421, 436, 452, 469, 485, 502, 519, 537,
  555, 573, 592, 610, 629, 649, 669, 689, 709, 730, 751, 772, 794,
]

const data: TagMapNodeEntries = [
  // Factors shared between standard and anomaly damage
  ...[
    ownBuff.dmg.dmg_mult_,
    ownBuff.dmg.buff_mult_,
    ownBuff.dmg.res_mult_,
    ownBuff.dmg.dmg_taken_mult_,
    ownBuff.dmg.stunned_mult_,
    ownBuff.dmg.direct_dmg_mult_,
    ownBuff.dmg.final_dmg_mult_,
  ].map((buff) => ownBuff.dmg.shared.add(buff)),

  // DMG Bonus Multiplier
  ownBuff.dmg.dmg_mult_.add(
    sum(percent(1), own.final.dmg_, own.final.common_dmg_)
  ),
  // Buff Multiplier (e.g. Timeweaver Disorder DMG Bonus)
  ownBuff.dmg.buff_mult_.add(sum(percent(1), own.final.buff_)),
  // DEF Multiplier
  // levelFactor / (max(def * (1 - defRed_) * (1 - pen_) - pen, 0) + levelFactor)
  ownBuff.dmg.def_mult_.add(
    sumfrac(
      subscript(own.char.lvl, defLevelFactor),
      max(
        sum(
          prod(
            enemy.common.def,
            sum(
              percent(1),
              prod(-1, enemy.common.defRed_),
              prod(-1, own.final.defIgn_)
            ),
            sum(percent(1), prod(-1, own.final.pen_))
          ),
          prod(-1, own.final.pen)
        ),
        0
      )
    )
  ),
  // RES Multiplier
  ownBuff.dmg.res_mult_.add(
    sum(
      percent(1),
      prod(-1, enemy.common.res_),
      enemy.common.resRed_,
      own.final.resIgn_
    )
  ),
  // DMG Taken Multiplier
  ownBuff.dmg.dmg_taken_mult_.add(
    sum(percent(1), enemy.common.dmgInc_, prod(-1, enemy.common.dmgRed_))
  ),
  // Stunned Multiplier
  ownBuff.dmg.stunned_mult_.add(
    cmpGT(
      own.final.veilVulnerabilityCap_,
      0,
      min(sum(percent(1), own.final.veilVulnerabilityCap_), enemy.common.stun_),
      isStunned.ifOn(enemy.common.stun_, enemy.common.unstun_)
    )
  ),

  // Standard dmg Crit Multiplier
  ownBuff.dmg.crit_mult_.add(
    lookup(own.common.critMode, {
      crit: sum(percent(1), own.final.crit_dmg_),
      nonCrit: percent(1),
      avg: sum(percent(1), prod(own.common.cappedCrit_, own.final.crit_dmg_)),
      doubleCrit: sum(percent(1), own.final.crit_dmg_), // fallback, should not be possible to pick this option
    })
  ),

  // Sharp dmg Laceration Multiplier
  ownBuff.dmg.laceration_mult_.add(
    lookup(own.common.critMode, {
      crit: sum(percent(1), own.final.laceration_dmg_),
      doubleCrit: prod(
        sum(percent(1), own.final.laceration_dmg_),
        sum(percent(1), own.final.laceration_dmg_)
      ),
      nonCrit: percent(1),
      avg: prod(
        sum(
          percent(1),
          prod(own.common.cappedCrit_, own.final.laceration_dmg_)
        ),
        sum(
          percent(1),
          prod(
            max(sum(own.final.crit_, percent(-1)), percent(0)),
            own.final.laceration_dmg_
          )
        )
      ),
    })
  ),

  // Sheer dmg Sheer Multiplier
  ownBuff.dmg.sheer_mult_.add(sum(percent(1), own.final.sheer_dmg_)),

  // Sharp dmg Sharp Multiplier
  ownBuff.dmg.sharp_mult_.add(sum(percent(1), own.final.sharp_dmg_)),

  // Anomaly Base DMG Multiplier
  ownBuff.dmg.anom_base_mult_.add(sum(percent(1), own.final.anom_base_)),

  // Anomaly Crit Multiplier
  ownBuff.dmg.anomaly_crit_mult_.add(
    lookup(own.common.critMode, {
      crit: sum(percent(1), own.final.anom_crit_dmg_),
      nonCrit: percent(1),
      avg: sum(
        percent(1),
        prod(own.common.anom_cappedCrit_, own.final.anom_crit_dmg_)
      ),
      doubleCrit: sum(percent(1), own.final.anom_crit_dmg_), // fallback, should not be possible to pick this option
    })
  ),

  // Direct DMG Multiplier
  ownBuff.dmg.direct_dmg_mult_.add(sum(percent(1), own.final.direct_dmg_)),

  // Final DMG Multiplier
  ownBuff.dmg.final_dmg_mult_.add(sum(percent(1), own.final.final_dmg_)),
]
export default data
