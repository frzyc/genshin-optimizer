import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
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

const key: CharacterKey = 'Vivian'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { abloom, prophecy, fluttering_featherbloom_used } =
  allBoolConditionals(key)
const { featherbloomUsed } = allNumConditionals(
  key,
  true,
  0,
  dm.potential.maxStacks
)

const abilityCheck = (node: NumNode | number) =>
  cmpGE(
    sum(team.common.count.withSpecialty('anomaly'), team.common.count.ether),
    3,
    node
  )
const potential_basic_anomBuildup_ = ownBuff.combat.anomBuildup_.addWithDmgType(
  'basic',
  cmpGE(
    char.potential,
    2,
    percent(subscript(char.potential, dm.potential.basic_anomBuildup_))
  )
)
const m4_crit_ = ownBuff.combat.crit_.add(cmpGE(char.mindscape, 4, percent(1)))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic hits 1-3 are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatheredStrike',
      2,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackSilverThornedMelody',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFlutteringFrockSuspension',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m4_crit_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFeatherbloom',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      m4_crit_,
      ...potential_basic_anomBuildup_
    )
  ),

  ...customDmg(
    'core_prophecy_dmg',
    { ...baseTag, damageType1: 'elemental' },
    prod(own.final.atk, percent(dm.core.dmg))
  ),

  // Buffs
  registerBuff(
    'core_ether_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.ether.addWithDmgType(
      'abloom',
      abloom.ifOn(
        percent(
          prod(
            percent(subscript(char.core, dm.core.dmg_ether)),
            percent(1 / dm.core.anomProf_step),
            own.final.anomProf
          )
        )
      )
    )
  ),
  registerBuff(
    'core_electric_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.electric.addWithDmgType(
      'abloom',
      abloom.ifOn(
        percent(
          prod(
            percent(subscript(char.core, dm.core.dmg_electric)),
            percent(1 / dm.core.anomProf_step),
            own.final.anomProf
          )
        )
      )
    )
  ),
  registerBuff(
    'core_fire_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.fire.addWithDmgType(
      'abloom',
      abloom.ifOn(
        percent(
          prod(
            percent(subscript(char.core, dm.core.dmg_fire)),
            percent(1 / dm.core.anomProf_step),
            own.final.anomProf
          )
        )
      )
    )
  ),
  registerBuff(
    'core_physical_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.physical.addWithDmgType(
      'abloom',
      abloom.ifOn(
        percent(
          prod(
            percent(subscript(char.core, dm.core.dmg_physical)),
            percent(1 / dm.core.anomProf_step),
            own.final.anomProf
          )
        )
      )
    )
  ),
  registerBuff(
    'core_ice_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.ice.addWithDmgType(
      'abloom',
      abloom.ifOn(
        percent(
          prod(
            percent(subscript(char.core, dm.core.dmg_ice)),
            percent(1 / dm.core.anomProf_step),
            own.final.anomProf
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_corruption_dmg_',
    teamBuff.combat.buff_.ether.addWithDmgType(
      'anomaly',
      abilityCheck(percent(dm.ability.ether_anom_dmg_))
    )
  ),
  registerBuff(
    'ability_corruption_disorder_dmg_',
    teamBuff.combat.buff_.ether.addWithDmgType(
      'disorder',
      abilityCheck(percent(dm.ability.ether_anom_dmg_))
    )
  ),
  registerBuff(
    'potential_basic_anomBuildup_',
    potential_basic_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'potential_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(
        char.potential,
        2,
        prod(featherbloomUsed, percent(dm.potential.common_dmg_))
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_anomMas',
    ownBuff.combat.anomMas.add(
      cmpGE(
        char.potential,
        2,
        prod(featherbloomUsed, subscript(char.potential, dm.potential.anomMas))
      )
    )
  ),
  registerBuff(
    'potential_abloom_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.addWithDmgType(
      'abloom',
      cmpGE(
        char.potential,
        2,
        percent(subscript(char.potential, dm.potential.abloom_anom_mv_mult_))
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'potential_disorder_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      cmpGE(char.potential, 2, percent(dm.potential.disorder_buff_))
    ),
    undefined,
    true
  ),
  registerBuff(
    'm1_anomaly_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpGE(
        char.mindscape,
        1,
        prophecy.ifOn(percent(dm.m1.anomaly_disorder_dmg_))
      )
    )
  ),
  registerBuff(
    'm1_disorder_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      cmpGE(char.mindscape, 1, prophecy.ifOn(dm.m1.anomaly_disorder_dmg_))
    )
  ),
  registerBuff(
    'm2_ether_anomBuildup_',
    ownBuff.combat.anomBuildup_.ether.add(
      cmpGE(char.mindscape, 2, dm.m2.ether_anomBuildup_)
    )
  ),
  registerBuff(
    'm2_anom_mv_mult_',
    teamBuff.combat.anom_mv_mult_.addWithDmgType(
      'abloom',
      cmpGE(char.mindscape, 2, abloom.ifOn(dm.m2.abloom_bonus))
    )
  ),
  registerBuff(
    'm2_resIgn_',
    teamBuff.combat.resIgn_.addWithDmgType(
      'anomaly',
      cmpGE(char.mindscape, 2, abloom.ifOn(dm.m2.resIgn_))
    )
  ),
  registerBuff('m4_crit_', m4_crit_, undefined, undefined, false),
  registerBuff(
    'm4_atk_',
    ownBuff.combat.atk_.add(
      cmpGE(char.mindscape, 4, fluttering_featherbloom_used.ifOn(dm.m4.atk_))
    )
  ),
  registerBuff(
    'm6_ether_dmg_',
    ownBuff.combat.dmg_.ether.add(cmpGE(char.mindscape, 6, dm.m6.ether_dmg_))
  )
)
export default sheet
