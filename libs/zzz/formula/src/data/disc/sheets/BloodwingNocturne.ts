import { cmpEq, cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'BloodwingNocturne'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { exSpecialChainUsed } = allBoolConditionals(key)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Passive buffs
  registerBuff(
    'set4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(cmpGE(discCount, 4, percent(0.3))),
    showCond4Set
  ),
  registerBuff(
    'set4_dazeInc_',
    ownBuff.combat.dazeInc_.add(cmpGE(discCount, 4, percent(0.05))),
    showCond4Set
  ),
  // Conditional buffs
  registerBuff(
    'set4_sharp_dmg_',
    teamBuff.combat.sharp_dmg_.addOnce(
      key,
      cmpGE(
        discCount,
        4,
        cmpEq(
          own.char.specialty,
          'stun',
          exSpecialChainUsed.ifOn(
            cmpGE(own.final.crit_, percent(0.5), percent(0.08))
          )
        )
      )
    ),
    showCond4Set,
    true
  )
)
export default sheet
