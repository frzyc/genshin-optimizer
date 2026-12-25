import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff, percent, registerBuff } from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'MonumentOfTheStar'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Passive buffs
  registerBuff(
    'set4_crit_',
    ownBuff.combat.crit_.add(cmpGE(discCount, 4, percent(0.12))),
    showCond4Set
  ),
  // Conditional buffs
  registerBuff(
    'set4_fire_sharp_defIgn_',
    ownBuff.combat.defIgn_.fire.addWithDmgType(
      'sharp',
      cmpGE(discCount, 4, percent(0.2))
    ),
    showCond4Set
  )
)
export default sheet
