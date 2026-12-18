import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'IridescentStarsong'
const dm = mappedStats.wengine[key]
const { phase } = own.wengine

const { grantsShield } = allBoolConditionals(key)
const { aftershocks } = allNumConditionals(key, true, 0, dm.maxStacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Passive buffs
  registerBuff(
    'passive_shield_',
    ownBuff.combat.shield_.add(
      cmpSpecialtyAndEquipped(key, percent(subscript(phase, dm.shield_)))
    ),
    showSpecialtyAndEquipped(key)
  ),
  // Conditional buffs
  registerBuff(
    'cond_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        grantsShield.ifOn(percent(subscript(phase, dm.laceration_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key),
    true
  ),
  registerBuff(
    'cond_common_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      cmpSpecialtyAndEquipped(
        key,
        prod(aftershocks, percent(subscript(phase, dm.common_dmg_)))
      )
    ),
    showSpecialtyAndEquipped(key),
    true
  )
)
export default sheet
