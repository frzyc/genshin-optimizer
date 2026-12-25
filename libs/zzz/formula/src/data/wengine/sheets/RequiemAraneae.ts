import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'RequiemAraneae'
const dm = mappedStats.wengine[key]
const { phase } = own.wengine

const { exSpecialElectric } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  // Handles base stats and passive buffs
  entriesForWengine(key),

  // Conditional buffs
  registerBuff(
    'cond_anomProf',
    ownBuff.combat.anomProf.add(
      cmpSpecialtyAndEquipped(
        key,
        prod(exSpecialElectric, subscript(phase, dm.anomProf))
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpSpecialtyAndEquipped(
        key,
        cmpGE(
          exSpecialElectric,
          dm.stackThreshold,
          percent(subscript(phase, dm.common_dmg_))
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  ),
  registerBuff(
    'cond_disorder_buff_',
    ownBuff.combat.buff_.addWithDmgType(
      'disorder',
      cmpSpecialtyAndEquipped(
        key,
        cmpGE(
          exSpecialElectric,
          dm.stackThreshold,
          percent(subscript(phase, dm.disorder_buff_))
        )
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet
