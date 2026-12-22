import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  customDmg,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'JuFufu'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { tigers_roar, chain_hit } = allBoolConditionals(key)

const potential_basic_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'basic',
  cmpGE(
    char.potential,
    2,
    percent(subscript(char.potential, dm.potential.basic_dazeInc_))
  )
)
const potential_dash_dazeInc_ = ownBuff.combat.dazeInc_.addWithDmgType(
  'dash',
  cmpGE(
    char.potential,
    2,
    percent(subscript(char.potential, dm.potential.dash_dazeInc_))
  )
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack 1-2 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTigerSevenFormsFlamingClaw',
      0,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTigerSevenFormsFlamingClaw',
      1,
      { damageType1: 'basic', skillType1: 'basicSkill' },
      'atk'
    ),
    // Dash attack Tiger Seven Forms Tiger Charge is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsTigerCharge',
      0,
      { damageType1: 'dash', skillType1: 'dodgeSkill' },
      'atk'
    ),
    // Dash Attack Tiger Seven Forms Mountain King's Game is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsMountainKingsGame',
      0,
      { damageType1: 'dash', skillType1: 'dodgeSkill' },
      'atk'
    ),
    // Chain Attack Suppressing Tiger Cauldron is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackSuppressingTigerCauldron',
      0,
      {
        ...baseTag,
        damageType1: 'chain',
        damageType2: 'aftershock',
        skillType1: 'chainSkill',
      },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHuWei',
      0,
      { ...baseTag, damageType1: 'basic', skillType1: 'basicSkill' },
      'atk',
      undefined,
      ...potential_basic_dazeInc_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsMountainKingsGameHuWei',
      0,
      { ...baseTag, damageType1: 'dash', skillType1: 'dodgeSkill' },
      'atk',
      undefined,
      ...potential_dash_dazeInc_
    )
  ),

  ...customDmg(
    'm6_dmg',
    { damageType1: 'chain' },
    cmpGE(char.mindscape, 6, prod(own.final.atk, percent(dm.m6.dmg)))
  ),

  // Buffs
  registerBuff(
    'core_impact1',
    ownBuff.combat.impact.add(
      min(
        dm.core.maxImpact,
        prod(
          max(0, sum(own.final.atk, -dm.core.atk_threshold1)),
          dm.core.impactStep,
          percent(1 / dm.core.atk_step1)
        )
      )
    )
  ),
  registerBuff(
    'core_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      tigers_roar.ifOn(
        sum(
          percent(subscript(char.core, dm.core.crit_dmg_)),
          min(
            percent(dm.core.max_crit_dmg_),
            prod(
              max(0, sum(own.final.atk, -dm.core.atk_threshold2)),
              percent(dm.core.additional_crit_dmg_),
              percent(1 / dm.core.atk_step2)
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'core_chain_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'chain',
      tigers_roar.ifOn(percent(subscript(char.core, dm.core.chain_dmg_)))
    )
  ),
  registerBuff(
    'core_ult_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'ult',
      tigers_roar.ifOn(percent(subscript(char.core, dm.core.ult_dmg_)))
    )
  ),
  registerBuff(
    'core_impact2',
    ownBuff.combat.impact.add(
      tigers_roar.ifOn(percent(subscript(char.core, dm.core.impact)))
    )
  ),
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('attack'),
          team.common.count.withSpecialty('rupture')
        ),
        1,
        tigers_roar.ifOn(percent(dm.ability.stun_))
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_chain_final_dmg_',
    teamBuff.combat.final_dmg_.addWithDmgType(
      'chain',
      cmpGE(
        char.potential,
        2,
        tigers_roar.ifOn(
          percent(subscript(char.potential, dm.potential.chain_final_dmg_))
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_ult_final_dmg_',
    teamBuff.combat.final_dmg_.addWithDmgType(
      'ult',
      cmpGE(
        char.potential,
        2,
        tigers_roar.ifOn(
          percent(subscript(char.potential, dm.potential.ult_final_dmg_))
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_basic_dazeInc_',
    potential_basic_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'potential_dash_dazeInc_',
    potential_dash_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm1_crit_',
    ownBuff.combat.crit_.add(cmpGE(char.mindscape, 1, percent(dm.m1.crit_)))
  ),
  registerBuff(
    'm1_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(char.mindscape, 1, chain_hit.ifOn(percent(dm.m1.stun_)))
    )
  ),
  registerBuff(
    'm2_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 2, percent(dm.m2.crit_dmg_))
    )
  ),
  registerBuff(
    'm4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.crit_dmg_))
    )
  ),
  registerBuff(
    'm6_chain_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'chain',
      cmpGE(char.mindscape, 6, percent(dm.m6.chain_dmg_))
    )
  )
)
export default sheet
