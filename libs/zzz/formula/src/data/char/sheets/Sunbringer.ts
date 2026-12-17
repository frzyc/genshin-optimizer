import {
  cmpEq,
  cmpGE,
  constant,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  target,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Sunbringer'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { eternalDay, allWishedUnited } = allBoolConditionals(key)

const core_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'defensiveAssist',
  percent(dm.core.dazeInc_)
)
const core_assistFollowUp_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'assistFollowUp',
  percent(dm.core.assistFollowUp_dmg_)
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistVowOfProtection',
      0,
      {
        ...baseTag,
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      'def',
      undefined,
      ...core_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistVowOfProtection',
      1,
      {
        ...baseTag,
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      'def',
      undefined,
      ...core_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'DefensiveAssistVowOfProtection',
      2,
      {
        ...baseTag,
        damageType1: 'defensiveAssist',
        skillType1: 'assistSkill',
      },
      'def',
      undefined,
      ...core_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpUnfalteringZeal',
      0,
      {
        ...baseTag,
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      'def',
      undefined,
      ...core_assistFollowUp_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpUnwaveringDevotion',
      0,
      {
        ...baseTag,
        damageType1: 'assistFollowUp',
        skillType1: 'assistSkill',
      },
      'def',
      undefined,
      ...core_assistFollowUp_dmg_
    )
  ),

  // Buffs
  registerBuff(
    'core_initial_crit_',
    ownBuff.initial.crit_.add(
      prod(own.initial.crit_dmg_, constant(100), percent(dm.core.initial_crit_))
    )
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(
      eternalDay.ifOn(percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  registerBuff(
    'core_defIgn_',
    ownBuff.combat.defIgn_.add(
      eternalDay.ifOn(percent(subscript(char.core, dm.core.defIgn_)))
    )
  ),
  registerBuff('core_dazeInc_', core_dazeInc_, undefined, undefined, false),
  registerBuff(
    'core_assistFollowUp_dmg_',
    core_assistFollowUp_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('defense'),
          team.common.count.withSpecialty('armorer')
        ),
        2,
        cmpEq(
          target.char.specialty,
          'armorer',
          allWishedUnited.ifOn(percent(dm.ability.laceration_dmg_))
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'm1_fire_resIgn_',
    ownBuff.combat.resIgn_.fire.add(
      cmpGE(char.mindscape, 1, percent(dm.m1.fire_resIgn_))
    )
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.common_dmg_))
    )
  ),
  registerBuff(
    'm6_defIgn_',
    ownBuff.combat.defIgn_.add(cmpGE(char.mindscape, 6, percent(dm.m6.defIgn_)))
  )
)
export default sheet
