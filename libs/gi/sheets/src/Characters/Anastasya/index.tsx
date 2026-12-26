import { objKeyValMap } from '@genshin-optimizer/common/util'
import {
  allElementKeys,
  allStellarReactionKeys,
  type CharacterKey,
} from '@genshin-optimizer/gi/consts'
import { allStats } from '@genshin-optimizer/gi/stats'
import type { Data, NumNode } from '@genshin-optimizer/gi/wr'
import {
  constant,
  equal,
  greaterEq,
  infoMut,
  input,
  lessThan,
  min,
  one,
  percent,
  prod,
  subscript,
  sum,
  tally,
  target,
  unequal,
} from '@genshin-optimizer/gi/wr'
import { any, cond, st, stg } from '../../SheetUtil'
import { CharacterSheet } from '../CharacterSheet'
import { charTemplates } from '../charTemplates'
import {
  customDmgNode,
  dataObjForCharacterSheet,
  dmgNode,
  hitEle,
  plungingDmgNodes,
  stellarTalentDmgNode,
} from '../dataUtil'
import type { TalentSheet } from '../ICharacterSheet'

const key: CharacterKey = 'Anastasya'
const skillParam_gen = allStats.char.skillParam[key]
const ct = charTemplates(key)

let a = 0,
  s = 0,
  b = 0
const dm = {
  normal: {
    hitArr: [
      skillParam_gen.auto[a++], // 1
      skillParam_gen.auto[a++], // 2
      skillParam_gen.auto[a++], // 3x2
      skillParam_gen.auto[a++], // 4x3
      skillParam_gen.auto[a++], // 5
    ],
  },
  charged: {
    aimed: skillParam_gen.auto[a++],
    fullyAimed: skillParam_gen.auto[a++],
  },
  plunging: {
    dmg: skillParam_gen.auto[a++],
    low: skillParam_gen.auto[a++],
    high: skillParam_gen.auto[a++],
  },
  skill: {
    tapDmg: skillParam_gen.skill[s++],
    holdDmg: skillParam_gen.skill[s++],
    crownDmg: skillParam_gen.skill[s++],
    crownScDmg: skillParam_gen.skill[s++],
    crownSsDmg: skillParam_gen.skill[s++],
    spearHitArr: [
      skillParam_gen.skill[s++], // 1
      skillParam_gen.skill[s++], // 2x2
      skillParam_gen.skill[s++], // 3
      skillParam_gen.skill[s++], // 4x3
      skillParam_gen.skill[s++], // 5x3
    ],
    spearStellarArr: [
      [skillParam_gen.skill[s++], skillParam_gen.skill[s++]], // 1
      [skillParam_gen.skill[s++], skillParam_gen.skill[s++]], // 2
      [skillParam_gen.skill[s++], skillParam_gen.skill[s++]], // 3
      [skillParam_gen.skill[s++], skillParam_gen.skill[s++]], // 4
      [skillParam_gen.skill[s++], skillParam_gen.skill[s++]], // 5
    ],
    crownDuration: skillParam_gen.skill[s++][0],
    honorDuration: skillParam_gen.skill[s++][0],
    cd: skillParam_gen.skill[s++][0],
  },
  burst: {
    newWorldDmg: skillParam_gen.burst[b++],
    stellar_dmg_: skillParam_gen.burst[b++],
    crownAddlScDmg: skillParam_gen.burst[b++],
    crownAddlSsDmg: skillParam_gen.burst[b++],
    triumphScDmg: skillParam_gen.burst[b++],
    triumphSsDmg: skillParam_gen.burst[b++],
    evernightScDmg: skillParam_gen.burst[b++],
    evernightSsDmg: skillParam_gen.burst[b++],
    doomDmg: skillParam_gen.burst[b++],
    doomStellarArr: [
      [skillParam_gen.burst[b++], skillParam_gen.burst[b++]], // 1
      [skillParam_gen.burst[b++], skillParam_gen.burst[b++]], // 2
      [skillParam_gen.burst[b++], skillParam_gen.burst[b++]], // 3
    ],
    newWorldDuration: skillParam_gen.burst[b++][0],
    evernightDuration: skillParam_gen.burst[b++][0],
    cd: skillParam_gen.burst[b++][0],
    enerCost: skillParam_gen.burst[b++][0],
  },
  passive1: {
    critDMG_: skillParam_gen.passive1[0][0],
    duration: skillParam_gen.passive1[1][0],
  },
  passive2: {
    stellarswirl_reactionMult_: skillParam_gen.passive2[1][0],
  },
  passive3: {
    ssDuration: skillParam_gen.passive3![0][0],
    base_stellar_dmg_: skillParam_gen.passive3![1][0],
    maxBase_stellar_dmg_: skillParam_gen.passive3![2][0],
  },
  constellation1: {
    cryo_atk_: skillParam_gen.constellation1[0],
    eleMas: skillParam_gen.constellation1[1],
    sealedSelfMult: skillParam_gen.constellation1[2],
  },
  constellation2: {
    love_stellar_critDMG_: skillParam_gen.constellation2[0],
    loveDuration: skillParam_gen.constellation2[1],
    honor_mult: skillParam_gen.constellation2[2],
    honorDuration: skillParam_gen.constellation2[3],
    stellar_specialDmg_: skillParam_gen.constellation2[4],
  },
  constellation4: {
    accolades_mult: 1 + skillParam_gen.constellation4[0],
  },
  constellation6: {
    duration: skillParam_gen.constellation6[0],
    cd: skillParam_gen.constellation6[1],
    triumphMult: skillParam_gen.constellation6[2],
    love_stellar_specialDmg_: skillParam_gen.constellation6[3],
    doomMult: skillParam_gen.constellation6[4],
    honor_stellar_specialDmg_: skillParam_gen.constellation6[5],
  },
} as const

const stellarKeys = allStellarReactionKeys

// Ascension 0 passive: Stellar Jubilee
const a0_stellarconduct_baseDmg_ = min(
  prod(percent(dm.passive3.base_stellar_dmg_), input.total.atk, 1 / 100),
  percent(dm.passive3.maxBase_stellar_dmg_)
)
const a0_stellarswirl_baseDmg_ = { ...a0_stellarconduct_baseDmg_ }
const [condA0StellarRadiancePath, condA0StellarRadiance] = cond(
  key,
  'a0StellarRadiance'
)
const isRadianceScOrNotRadiance = any(
  1,
  equal(condA0StellarRadiance, 'sc', 1),
  equal(condA0StellarRadiance, undefined, 1)
)

// Elemental Skill: Blessing of Love (tap) or Blessing of Honor (hold)
const [condBlessingPath, condBlessing] = cond(key, 'blessing')
const loveOnly = (node: NumNode) => equal(condBlessing, 'love', node)
const honorOnly = (node: NumNode) => equal(condBlessing, 'honor', node)

// Burst: To the New World active (Blessing of Love only)
const [condNewWorldPath, condNewWorld] = cond(key, 'newWorld')
const newWorld_stellar_dmg_ = loveOnly(
  equal(
    condNewWorld,
    'on',
    subscript(input.total.burstIndex, dm.burst.stellar_dmg_, { unit: '%' })
  )
)
const newWorld_stellar_dmg_obj = objKeyValMap(stellarKeys, (k) => [
  `${k}_dmg_`,
  { ...newWorld_stellar_dmg_ },
])

// Ascension 1 passive: Accolades (and C1/C4 enhancements)
// Every party member holds 1 Accolade. Members who are Sealed also split theirs
// equally among the members who are not: Love Seals Anastasya, Honor Seals the
// other members.
const [condAccoladesPath, condAccolades] = cond(key, 'accolades')
const [condSealedSelfPath, condSealedSelf] = cond(key, 'sealedSelf')
const [condSealedTeamPath, condSealedTeam] = cond(key, 'sealedTeam')
const partySize = sum(...allElementKeys.map((ele) => tally[ele]))
const c4AccoladesMult = sum(
  one,
  greaterEq(input.constellation, 4, dm.constellation4.accolades_mult - 1)
)
/** Bonuses given by `count` Accolades */
function accoladeBonuses(
  count: NumNode,
  guard: (node: NumNode) => NumNode = (node) => node
) {
  const bonus = (value: NumNode) =>
    greaterEq(
      input.asc,
      1,
      equal(condAccolades, 'on', guard(prod(count, c4AccoladesMult, value)))
    )
  const c1Bonus = (value: NumNode) =>
    greaterEq(input.constellation, 1, bonus(value))
  return {
    critDMG_: bonus(percent(dm.passive1.critDMG_)),
    cryo_atk_: c1Bonus(percent(dm.constellation1.cryo_atk_)),
    eleMas: c1Bonus(constant(dm.constellation1.eleMas)),
  }
}

// Elemental Skill: 1 Accolade for each party member
const accolades = accoladeBonuses(one)
const a1Accolades_critDMG_disp = infoMut(accolades.critDMG_, {
  path: 'critDMG_',
  isTeamBuff: true,
})
// Sealed members lose their own Accolade while it is split, until C1
const losesAccolade = lessThan(
  input.constellation,
  1,
  any(
    1,
    loveOnly(equal(condSealedSelf, 'on', equal(target.charKey, key, 1))),
    honorOnly(equal(condSealedTeam, 'on', unequal(target.charKey, key, 1)))
  )
)
const a1Accolades_critDMG_ = unequal(losesAccolade, 1, a1Accolades_critDMG_disp)
const c1Accolades_atk_ = equal(target.charEle, 'cryo', accolades.cryo_atk_)
const c1Accolades_eleMas = unequal(target.charEle, 'cryo', accolades.eleMas)

// Love, Anastasya is Sealed: her Accolade is split among the other members, and
// each share gives 300% with C1
const sealedSelf = accoladeBonuses(
  prod(
    subscript(partySize, [0, 0, 1, 1 / 2, 1 / 3]),
    sum(
      one,
      greaterEq(input.constellation, 1, dm.constellation1.sealedSelfMult - 1)
    )
  ),
  (node) => loveOnly(equal(condSealedSelf, 'on', node))
)
const sealedSelf_critDMG_disp = infoMut(sealedSelf.critDMG_, {
  path: 'critDMG_',
  isTeamBuff: true,
})
const sealedSelf_critDMG_ = unequal(
  target.charKey,
  key,
  sealedSelf_critDMG_disp
)
const sealedSelf_atk_disp = infoMut(
  equal(target.charEle, 'cryo', sealedSelf.cryo_atk_),
  { path: 'atk_', isTeamBuff: true }
)
const sealedSelf_atk_ = unequal(target.charKey, key, sealedSelf_atk_disp)
const sealedSelf_eleMas_disp = infoMut(
  unequal(target.charEle, 'cryo', sealedSelf.eleMas),
  { path: 'eleMas', isTeamBuff: true }
)
const sealedSelf_eleMas = unequal(target.charKey, key, sealedSelf_eleMas_disp)

// Under Honor, each shared Accolade keeps its original holder's C1 bonus.
// Anastasya's own Cryo Accolade is already applied by the team buff.
function teammateAccolades(guard: (node: NumNode) => NumNode) {
  const bonus = accoladeBonuses(one, guard)
  return {
    critDMG_: prod(sum(partySize, -1), bonus.critDMG_),
    atk_: prod(sum(tally.cryo, -1), bonus.cryo_atk_),
    eleMas: prod(sum(partySize, prod(-1, tally.cryo)), bonus.eleMas),
  }
}
const sealedTeam = teammateAccolades((node) =>
  honorOnly(equal(condSealedTeam, 'on', node))
)

// C6 Honor: the extra Doom attack counts every member's Accolades, which
// Anastasya already holds if the other members are Sealed
const c6DoomAccolades: Data = {
  premod: teammateAccolades((node) => unequal(condSealedTeam, 'on', node)),
}

// Ascension 4 passive: Stellar Swirl base reaction multiplier for the party
const a4_stellarswirl_reactionMult_ = greaterEq(
  input.asc,
  4,
  percent(dm.passive2.stellarswirl_reactionMult_)
)

// C2
const [condC2SkillPath, condC2Skill] = cond(key, 'c2Skill')
const c2Love_stellar_critDMG_ = greaterEq(
  input.constellation,
  2,
  equal(
    condC2Skill,
    'on',
    equal(condBlessing, 'love', dm.constellation2.love_stellar_critDMG_)
  )
)
const c2Love_stellar_critDMG_obj = objKeyValMap(stellarKeys, (k) => [
  `${k}_critDMG_`,
  { ...c2Love_stellar_critDMG_ },
])
const c2HonorMult = sum(
  one,
  greaterEq(
    input.constellation,
    2,
    equal(
      condC2Skill,
      'on',
      equal(condBlessing, 'honor', dm.constellation2.honor_mult - 1)
    )
  )
)
const c2_stellar_specialDmg_ = greaterEq(
  input.constellation,
  2,
  dm.constellation2.stellar_specialDmg_
)
const c2_stellar_specialDmg_obj = objKeyValMap(stellarKeys, (k) => [
  `${k}_specialDmg_`,
  { ...c2_stellar_specialDmg_ },
])

// C6
const [condC6SkillPath, condC6Skill] = cond(key, 'c6Skill')
const c6Love_stellar_specialDmg_ = greaterEq(
  input.constellation,
  6,
  equal(
    condC6Skill,
    'on',
    equal(condBlessing, 'love', dm.constellation6.love_stellar_specialDmg_)
  )
)
const c6Love_stellar_specialDmg_obj = objKeyValMap(stellarKeys, (k) => [
  `${k}_specialDmg_`,
  { ...c6Love_stellar_specialDmg_ },
])
const c6Honor_stellar_specialDmg_ = greaterEq(
  input.constellation,
  6,
  equal(
    condC6Skill,
    'on',
    equal(condBlessing, 'honor', dm.constellation6.honor_stellar_specialDmg_)
  )
)
const c6Honor_stellar_specialDmg_obj = objKeyValMap(stellarKeys, (k) => [
  `${k}_specialDmg_`,
  { ...c6Honor_stellar_specialDmg_ },
])

/** Stellar-Conduct or Stellar Swirl talent DMG, depending on Radiance */
function scSsNodes(
  [scArr, ssArr]: readonly [number[], number[]],
  talentType: 'skill' | 'burst',
  scGate: 'radiance' | 'notSs',
  specialMultiplier?: NumNode,
  additional?: Data
) {
  return {
    sc: equal(
      scGate === 'radiance'
        ? equal(condA0StellarRadiance, 'sc', 1)
        : isRadianceScOrNotRadiance,
      1,
      stellarTalentDmgNode(
        'atk',
        scArr,
        talentType,
        'stellarconduct',
        'cryo',
        additional,
        specialMultiplier
      )
    ),
    ss: equal(
      condA0StellarRadiance,
      'ss',
      stellarTalentDmgNode(
        'atk',
        ssArr,
        talentType,
        'stellarswirl',
        'cryo',
        additional,
        specialMultiplier
      )
    ),
  }
}

const crownStellar = scSsNodes(
  [dm.skill.crownScDmg, dm.skill.crownSsDmg],
  'skill',
  'radiance'
)
const spearStellar = dm.skill.spearStellarArr.map((pair) =>
  scSsNodes(pair, 'skill', 'radiance', c2HonorMult)
)
const crownAddlStellar = scSsNodes(
  [dm.burst.crownAddlScDmg, dm.burst.crownAddlSsDmg],
  'burst',
  'notSs'
)
const triumphStellar = scSsNodes(
  [dm.burst.triumphScDmg, dm.burst.triumphSsDmg],
  'burst',
  'notSs'
)
const evernightStellar = scSsNodes(
  [dm.burst.evernightScDmg, dm.burst.evernightSsDmg],
  'burst',
  'notSs',
  c2HonorMult
)
const doomStellar = dm.burst.doomStellarArr.map((pair) =>
  scSsNodes(pair, 'burst', 'notSs', c2HonorMult)
)
const c6TriumphStellar = scSsNodes(
  [dm.burst.triumphScDmg, dm.burst.triumphSsDmg],
  'burst',
  'notSs',
  constant(dm.constellation6.triumphMult)
)
const c6DoomStellar = scSsNodes(
  dm.burst.doomStellarArr[2],
  'burst',
  'notSs',
  prod(dm.constellation6.doomMult, c2HonorMult),
  c6DoomAccolades
)

// With Radiance, the second Palestar Crown instance and the final instance of
// each Blessing of Honor attack deal Stellar DMG instead, so the Cryo fields
// have one instance fewer (none for single-instance attacks)
const notRadiance = (node: NumNode) =>
  equal(condA0StellarRadiance, undefined, node)
const withRadiance = (node: NumNode) =>
  unequal(condA0StellarRadiance, undefined, node)
const crownHitCount = 2
const spearHitCount = [1, 2, 1, 3, 3] as const
const hitMulti = (count: number) => (count > 1 ? count : undefined)

const spearCryoNode = (arr: number[]) =>
  customDmgNode(
    prod(
      subscript(input.total.skillIndex, arr, { unit: '%' }),
      input.total.atk,
      c2HonorMult
    ),
    'normal',
    hitEle.cryo
  )
const spearNodes: Record<string, NumNode> = Object.fromEntries(
  dm.skill.spearHitArr.flatMap((arr, i) => [
    [`spear${i}`, honorOnly(notRadiance(spearCryoNode(arr)))],
    ...(spearHitCount[i] > 1
      ? [[`spearRadiance${i}`, honorOnly(withRadiance(spearCryoNode(arr)))]]
      : []),
    [`spearSc${i}`, honorOnly(spearStellar[i].sc)],
    [`spearSs${i}`, honorOnly(spearStellar[i].ss)],
  ])
)
const doomNodes: Record<string, NumNode> = Object.fromEntries(
  doomStellar.flatMap((nodes, i) => [
    [`doomSc${i}`, honorOnly(nodes.sc)],
    [`doomSs${i}`, honorOnly(nodes.ss)],
  ])
)

const dmgFormulas = {
  normal: Object.fromEntries(
    dm.normal.hitArr.map((arr, i) => [i, dmgNode('atk', arr, 'normal')])
  ),
  charged: {
    aimed: dmgNode('atk', dm.charged.aimed, 'charged'),
    fullyAimed: dmgNode('atk', dm.charged.fullyAimed, 'charged', hitEle.cryo),
  },
  plunging: plungingDmgNodes('atk', dm.plunging),
  skill: {
    tapDmg: dmgNode('atk', dm.skill.tapDmg, 'skill'),
    holdDmg: dmgNode('atk', dm.skill.holdDmg, 'skill'),
    crownDmg: loveOnly(notRadiance(dmgNode('atk', dm.skill.crownDmg, 'skill'))),
    crownRadianceDmg: loveOnly(
      withRadiance(dmgNode('atk', dm.skill.crownDmg, 'skill'))
    ),
    crownScDmg: loveOnly(crownStellar.sc),
    crownSsDmg: loveOnly(crownStellar.ss),
    ...spearNodes,
  },
  burst: {
    newWorldDmg: loveOnly(dmgNode('atk', dm.burst.newWorldDmg, 'burst')),
    crownAddlScDmg: loveOnly(crownAddlStellar.sc),
    crownAddlSsDmg: loveOnly(crownAddlStellar.ss),
    triumphScDmg: loveOnly(triumphStellar.sc),
    triumphSsDmg: loveOnly(triumphStellar.ss),
    evernightScDmg: honorOnly(evernightStellar.sc),
    evernightSsDmg: honorOnly(evernightStellar.ss),
    // Palestar Edict: Doom slashes scale with the burst level but are
    // considered Elemental Skill DMG
    doomDmg: honorOnly(
      customDmgNode(
        prod(
          subscript(input.total.burstIndex, dm.burst.doomDmg, { unit: '%' }),
          input.total.atk,
          c2HonorMult
        ),
        'skill',
        hitEle.cryo
      )
    ),
    ...doomNodes,
  },
  passive3: {
    a0_stellarconduct_baseDmg_,
    a0_stellarswirl_baseDmg_,
  },
  constellation6: {
    triumphScDmg: greaterEq(
      input.constellation,
      6,
      equal(condC6Skill, 'on', loveOnly(c6TriumphStellar.sc))
    ),
    triumphSsDmg: greaterEq(
      input.constellation,
      6,
      equal(condC6Skill, 'on', loveOnly(c6TriumphStellar.ss))
    ),
    doomScDmg: greaterEq(
      input.constellation,
      6,
      equal(condC6Skill, 'on', honorOnly(c6DoomStellar.sc))
    ),
    doomSsDmg: greaterEq(
      input.constellation,
      6,
      equal(condC6Skill, 'on', honorOnly(c6DoomStellar.ss))
    ),
  },
}

const burstC3 = greaterEq(input.constellation, 3, 3)
const skillC5 = greaterEq(input.constellation, 5, 3)

export const data = dataObjForCharacterSheet(
  key,
  dmgFormulas,
  {
    premod: {
      burstBoost: burstC3,
      skillBoost: skillC5,
      ...sealedTeam,
      ...c6Honor_stellar_specialDmg_obj,
    },
    teamBuff: {
      premod: {
        stellarconduct_baseDmg_: a0_stellarconduct_baseDmg_,
        stellarswirl_baseDmg_: a0_stellarswirl_baseDmg_,
        critDMG_: a1Accolades_critDMG_,
        atk_: c1Accolades_atk_,
        eleMas: c1Accolades_eleMas,
        stellarswirl_reactionMult_: a4_stellarswirl_reactionMult_,
        ...newWorld_stellar_dmg_obj,
        ...c2Love_stellar_critDMG_obj,
      },
    },
    flags: {
      radiance: condA0StellarRadiance,
    },
  },
  {
    teamBuff: {
      premod: {
        critDMG_: sealedSelf_critDMG_,
        atk_: sealedSelf_atk_,
        eleMas: sealedSelf_eleMas,
        ...c2_stellar_specialDmg_obj,
      },
    },
  },
  {
    teamBuff: {
      premod: {
        ...c6Love_stellar_specialDmg_obj,
      },
    },
  }
)

const sheet: TalentSheet = {
  auto: ct.talentTem('auto', [
    {
      text: ct.chg('auto.fields.normal'),
    },
    {
      fields: dm.normal.hitArr.map((_, i) => ({
        node: infoMut(dmgFormulas.normal[i], {
          name: ct.chg(`auto.skillParams.${i}`),
          multi: i === 2 ? 2 : i === 3 ? 3 : undefined,
        }),
      })),
    },
    {
      text: ct.chg('auto.fields.charged'),
    },
    {
      fields: [
        {
          node: infoMut(dmgFormulas.charged.aimed, {
            name: ct.chg('auto.skillParams.5'),
          }),
        },
        {
          node: infoMut(dmgFormulas.charged.fullyAimed, {
            name: ct.chg('auto.skillParams.6'),
          }),
        },
      ],
    },
    {
      text: ct.chg('auto.fields.plunging'),
    },
    {
      fields: [
        {
          node: infoMut(dmgFormulas.plunging.dmg, {
            name: stg('plunging.dmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.plunging.low, {
            name: stg('plunging.low'),
          }),
        },
        {
          node: infoMut(dmgFormulas.plunging.high, {
            name: stg('plunging.high'),
          }),
        },
      ],
    },
  ]),

  skill: ct.talentTem('skill', [
    {
      fields: [
        {
          node: infoMut(dmgFormulas.skill.tapDmg, {
            name: ct.chg('skill.skillParams.0'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.holdDmg, {
            name: ct.chg('skill.skillParams.1'),
          }),
        },
        {
          text: stg('cd'),
          value: dm.skill.cd,
          unit: 's',
        },
      ],
    },
    ct.condTem('skill', {
      path: condBlessingPath,
      value: condBlessing,
      teamBuff: true,
      name: ct.ch('blessingCond'),
      states: {
        love: {
          name: ct.ch('blessing.love'),
          fields: [
            {
              node: infoMut(dmgFormulas.skill.crownDmg, {
                name: ct.chg('skill.skillParams.2'),
                multi: hitMulti(crownHitCount),
              }),
            },
            {
              node: infoMut(dmgFormulas.skill.crownRadianceDmg, {
                name: ct.chg('skill.skillParams.2'),
                multi: hitMulti(crownHitCount - 1),
              }),
            },
            {
              node: infoMut(dmgFormulas.skill.crownScDmg, {
                name: ct.ch('crownScDmg'),
              }),
            },
            {
              node: infoMut(dmgFormulas.skill.crownSsDmg, {
                name: ct.ch('crownSsDmg'),
              }),
            },
            {
              text: ct.chg('skill.skillParams.14'),
              value: dm.skill.crownDuration,
              unit: 's',
            },
          ],
        },
        honor: {
          name: ct.ch('blessing.honor'),
          fields: [
            ...dm.skill.spearHitArr.flatMap((_, i) => [
              {
                node: infoMut(spearNodes[`spear${i}`], {
                  name: ct.chg(`skill.skillParams.${i + 4}`),
                  multi: hitMulti(spearHitCount[i]),
                }),
              },
              ...(spearNodes[`spearRadiance${i}`]
                ? [
                    {
                      node: infoMut(spearNodes[`spearRadiance${i}`], {
                        name: ct.chg(`skill.skillParams.${i + 4}`),
                        multi: hitMulti(spearHitCount[i] - 1),
                      }),
                    },
                  ]
                : []),
              {
                node: infoMut(spearNodes[`spearSc${i}`], {
                  name: ct.ch(`spearSc.${i}`),
                }),
              },
              {
                node: infoMut(spearNodes[`spearSs${i}`], {
                  name: ct.ch(`spearSs.${i}`),
                }),
              },
            ]),
            {
              text: ct.chg('skill.skillParams.15'),
              value: dm.skill.honorDuration,
              unit: 's',
            },
          ],
        },
      },
    }),
  ]),

  burst: ct.talentTem('burst', [
    {
      fields: [
        {
          node: infoMut(dmgFormulas.burst.newWorldDmg, {
            name: ct.chg('burst.skillParams.0'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.crownAddlScDmg, {
            name: ct.ch('burst.crownAddlScDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.crownAddlSsDmg, {
            name: ct.ch('burst.crownAddlSsDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.triumphScDmg, {
            name: ct.ch('burst.triumphScDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.triumphSsDmg, {
            name: ct.ch('burst.triumphSsDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.evernightScDmg, {
            name: ct.ch('burst.evernightScDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.evernightSsDmg, {
            name: ct.ch('burst.evernightSsDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.doomDmg, {
            name: ct.chg('burst.skillParams.5'),
            multi: 5,
          }),
        },
        ...dm.burst.doomStellarArr.flatMap((_, i) => [
          {
            node: infoMut(doomNodes[`doomSc${i}`], {
              name: ct.ch(`doomSc.${i}`),
            }),
          },
          {
            node: infoMut(doomNodes[`doomSs${i}`], {
              name: ct.ch(`doomSs.${i}`),
            }),
          },
        ]),
        {
          text: ct.chg('burst.skillParams.9'),
          value: dm.burst.newWorldDuration,
          unit: 's',
        },
        {
          text: ct.chg('burst.skillParams.10'),
          value: dm.burst.evernightDuration,
          unit: 's',
        },
        {
          text: stg('cd'),
          value: dm.burst.cd,
          unit: 's',
        },
        {
          text: stg('energyCost'),
          value: dm.burst.enerCost,
        },
      ],
    },
    ct.condTem('burst', {
      path: condNewWorldPath,
      value: condNewWorld,
      teamBuff: true,
      canShow: loveOnly(one),
      name: ct.ch('newWorldCond'),
      states: {
        on: {
          fields: [
            ...Object.values(newWorld_stellar_dmg_obj).map((node) => ({
              node,
            })),
            {
              text: stg('duration'),
              value: dm.burst.newWorldDuration,
              unit: 's',
            },
          ],
        },
      },
    }),
  ]),

  passive1: ct.talentTem('passive1', [
    ct.condTem('passive1', {
      path: condAccoladesPath,
      value: condAccolades,
      teamBuff: true,
      name: st('afterUse.skill'),
      states: {
        on: {
          fields: [
            {
              node: a1Accolades_critDMG_disp,
            },
            {
              text: stg('duration'),
              value: dm.passive1.duration,
              unit: 's',
            },
          ],
        },
      },
    }),
    ct.condTem('passive1', {
      path: condSealedSelfPath,
      value: condSealedSelf,
      teamBuff: true,
      canShow: loveOnly(equal(condAccolades, 'on', 1)),
      name: ct.ch('sealedSelfCond'),
      states: {
        on: {
          fields: [
            {
              node: sealedSelf_critDMG_disp,
            },
            {
              node: sealedSelf_atk_disp,
            },
            {
              node: sealedSelf_eleMas_disp,
            },
          ],
        },
      },
    }),
    ct.condTem('passive1', {
      path: condSealedTeamPath,
      value: condSealedTeam,
      canShow: honorOnly(equal(condAccolades, 'on', 1)),
      name: ct.ch('sealedTeamCond'),
      states: {
        on: {
          fields: [
            {
              node: sealedTeam.critDMG_,
            },
            {
              node: sealedTeam.atk_,
            },
            {
              node: sealedTeam.eleMas,
            },
          ],
        },
      },
    }),
    ct.headerTem('constellation1', {
      canShow: equal(condAccolades, 'on', 1),
      teamBuff: true,
      fields: [
        {
          node: c1Accolades_atk_,
        },
        {
          node: c1Accolades_eleMas,
        },
      ],
    }),
  ]),
  passive2: ct.talentTem('passive2', [
    ct.headerTem('passive2', {
      teamBuff: true,
      fields: [
        {
          node: a4_stellarswirl_reactionMult_,
        },
      ],
    }),
  ]),
  passive3: ct.talentTem('passive3', [
    ct.headerTem('passive3', {
      teamBuff: true,
      fields: [
        {
          node: a0_stellarconduct_baseDmg_,
        },
        {
          node: a0_stellarswirl_baseDmg_,
        },
      ],
    }),
    ct.condTem('passive3', {
      path: condA0StellarRadiancePath,
      value: condA0StellarRadiance,
      teamBuff: true,
      name: st('elementalReaction.stellar.radiance'),
      states: {
        sc: {
          name: st('elementalReaction.polestar.inside'),
          fields: [
            {
              text: st('elementalReaction.stellar.gainRadianceSc'),
            },
          ],
        },
        ss: {
          name: st('elementalReaction.team.stellarswirl'),
          fields: [
            {
              text: st('elementalReaction.stellar.gainRadianceSs'),
            },
            {
              text: stg('duration'),
              value: dm.passive3.ssDuration,
              unit: 's',
            },
          ],
        },
      },
    }),
  ]),
  constellation1: ct.talentTem('constellation1', [
    ct.fieldsTem('constellation1', {
      fields: [
        {
          text: st('talentEnhance.passive1'),
        },
      ],
    }),
  ]),
  constellation2: ct.talentTem('constellation2', [
    ct.headerTem('constellation2', {
      teamBuff: true,
      fields: Object.values(c2_stellar_specialDmg_obj).map((node) => ({
        node,
      })),
    }),
    ct.condTem('constellation2', {
      path: condC2SkillPath,
      value: condC2Skill,
      teamBuff: true,
      canShow: unequal(condBlessing, undefined, 1),
      name: st('afterUse.skill'),
      states: {
        on: {
          fields: [
            ...Object.values(c2Love_stellar_critDMG_obj).map((node) => ({
              node,
            })),
            {
              canShow: (data) => data.get(condBlessing).value === 'honor',
              text: ct.ch('c2HonorMult'),
              value: dm.constellation2.honor_mult * 100,
              unit: '%',
            },
          ],
        },
      },
    }),
  ]),
  constellation3: ct.talentTem('constellation3', [
    { fields: [{ node: burstC3 }] },
  ]),
  constellation4: ct.talentTem('constellation4', [
    ct.fieldsTem('constellation4', {
      fields: [
        {
          text: st('talentEnhance.passive1'),
        },
      ],
    }),
  ]),
  constellation5: ct.talentTem('constellation5', [
    { fields: [{ node: skillC5 }] },
  ]),
  constellation6: ct.talentTem('constellation6', [
    ct.condTem('constellation6', {
      path: condC6SkillPath,
      value: condC6Skill,
      teamBuff: true,
      canShow: unequal(condBlessing, undefined, 1),
      name: st('afterUse.skill'),
      states: {
        on: {
          fields: [
            ...Object.values(c6Love_stellar_specialDmg_obj).map((node) => ({
              node,
            })),
            ...Object.values(c6Honor_stellar_specialDmg_obj).map((node) => ({
              node,
            })),
            {
              node: infoMut(dmgFormulas.constellation6.triumphScDmg, {
                name: ct.ch('c6TriumphScDmg'),
              }),
            },
            {
              node: infoMut(dmgFormulas.constellation6.triumphSsDmg, {
                name: ct.ch('c6TriumphSsDmg'),
              }),
            },
            {
              node: infoMut(dmgFormulas.constellation6.doomScDmg, {
                name: ct.ch('c6DoomScDmg'),
              }),
            },
            {
              node: infoMut(dmgFormulas.constellation6.doomSsDmg, {
                name: ct.ch('c6DoomSsDmg'),
              }),
            },
            {
              text: stg('duration'),
              value: dm.constellation6.duration,
              unit: 's',
            },
            {
              text: stg('cd'),
              value: dm.constellation6.cd,
              unit: 's',
            },
          ],
        },
      },
    }),
  ]),
}
export default new CharacterSheet(sheet, data)
