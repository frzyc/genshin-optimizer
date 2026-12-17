import {
  cmpEq,
  cmpGE,
  constant,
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
  customShield,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  target,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Robin'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { guardianAria, rousingAria, accentBeat, aftershock } =
  allBoolConditionals(key)

const m6_exSpecial_crit_ = ownBuff.combat.crit_.addWithDmgType(
  'exSpecial',
  cmpGE(char.mindscape, 6, percent(1))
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
      'special',
      'SpecialAttackSongsInHarmony',
      0,
      {
        ...baseTag,
        damageType1: 'special',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSeismicChorus',
      0,
      {
        ...baseTag,
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
        skillType1: 'specialSkill',
      },
      'atk',
      undefined,
      ...m6_exSpecial_crit_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpPerfectRhythm',
      0,
      {
        ...baseTag,
        damageType1: 'assistFollowUp',
        damageType2: 'aftershock',
        skillType1: 'assistSkill',
      },
      'atk'
    )
  ),

  customShield('specialAllVoicesShield', prod(own.initial.hp, percent(0.02))),
  customShield(
    'specialSongsInHarmonyShield',
    prod(own.initial.hp, percent(0.04))
  ),
  customShield('exSpecialShield', prod(own.initial.hp, percent(0.08))),
  customShield('entrySkillShield', prod(own.initial.hp, percent(0.04))),

  // Buffs
  registerBuff(
    'special_def',
    teamBuff.combat.def.add(
      guardianAria.ifOn(
        prod(
          accentBeat.ifOn(sum(percent(1), percent(dm.core.defBonus_)), 1),
          min(
            sum(constant(440), prod(char.special, constant(30))),
            prod(
              max(0, sum(own.final.hp, -16_000)),
              0.001,
              sum(constant(44), prod(char.special, constant(3)))
            )
          )
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'core_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      rousingAria.ifOn(percent(subscript(char.core, dm.core.common_dmg_)))
    ),
    undefined,
    true
  ),
  registerBuff(
    'ability_atk',
    teamBuff.combat.atk.add(
      cmpEq(
        target.char.specialty,
        'stun',
        min(dm.ability.maxAtk, sum(80, prod(char.lvl, 12)))
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'm1_defIgn_',
    teamBuff.combat.defIgn_.add(
      cmpGE(char.mindscape, 1, accentBeat.ifOn(percent(dm.m1.defIgn_)))
    ),
    undefined,
    true
  ),
  registerBuff(
    'm2_resIgn_',
    teamBuff.combat.resIgn_.add(
      cmpGE(char.mindscape, 2, aftershock.ifOn(percent(dm.m2.resIgn_)))
    ),
    undefined,
    true
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.common_dmg_))
    )
  ),
  registerBuff(
    'm6_exSpecial_crit_',
    m6_exSpecial_crit_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_sharp_dmg_',
    teamBuff.combat.sharp_dmg_.add(
      cmpGE(char.mindscape, 6, guardianAria.ifOn(percent(dm.m6.sharp_dmg_)))
    ),
    undefined,
    true
  )
)
export default sheet
