import { objKeyMap, range } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/gi/consts'
import { allStats } from '@genshin-optimizer/gi/stats'
import type { NumNode } from '@genshin-optimizer/gi/wr'
import {
  constant,
  equal,
  greaterEq,
  infoMut,
  input,
  lookup,
  min,
  naught,
  one,
  percent,
  prod,
  subscript,
  sum,
  target,
  unequal,
} from '@genshin-optimizer/gi/wr'
import { cond, st, stg } from '../../SheetUtil'
import { CharacterSheet } from '../CharacterSheet'
import { charTemplates } from '../charTemplates'
import {
  customDmgNode,
  dataObjForCharacterSheet,
  dmgNode,
  hitEle,
  plungingDmgNodes,
  shieldElement,
  shieldNodeTalent,
  stellarTalentDmgNode,
} from '../dataUtil'
import type { TalentSheet } from '../ICharacterSheet'

const key: CharacterKey = 'Danica'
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
      skillParam_gen.auto[a++], // 4
    ],
  },
  charged: {
    spinningDmg: skillParam_gen.auto[a++],
    finalDmg: skillParam_gen.auto[a++],
    stam: skillParam_gen.auto[a++][0],
    duration: skillParam_gen.auto[a++][0],
  },
  plunging: {
    dmg: skillParam_gen.auto[a++],
    low: skillParam_gen.auto[a++],
    high: skillParam_gen.auto[a++],
  },
  skill: {
    skillDmg: skillParam_gen.skill[s++],
    protectDmg: skillParam_gen.skill[s++],
    purgeDmg: skillParam_gen.skill[s++],
    coordDmg: skillParam_gen.skill[s++],
    shieldAtk_: skillParam_gen.skill[s++],
    shieldFlat: skillParam_gen.skill[s++],
    anchorHitArr: [
      skillParam_gen.skill[s++], // 1
      skillParam_gen.skill[s++], // 2
      skillParam_gen.skill[s++], // 3x2
      skillParam_gen.skill[s++], // 4
    ],
    anchorDuration: skillParam_gen.skill[s++][0],
    protectCd: skillParam_gen.skill[s++][0],
    cd: skillParam_gen.skill[s++][0],
  },
  burst: {
    hit1Dmg: skillParam_gen.burst[b++],
    hit1StellarDmg: skillParam_gen.burst[b++],
    hit234Dmg: skillParam_gen.burst[b++],
    hit5Dmg: skillParam_gen.burst[b++],
    hit5StellarDmg: skillParam_gen.burst[b++],
    atkRatio: skillParam_gen.burst[b++],
    maxAtk: skillParam_gen.burst[b++],
    purge_dmg_: skillParam_gen.burst[b++],
    duration: skillParam_gen.burst[b++][0],
    cd: skillParam_gen.burst[b++][0],
    enerCost: skillParam_gen.burst[b++][0],
  },
  passive1: {
    electro_enemyRes_: skillParam_gen.passive1[0][0],
    radiance_electro_enemyRes_: skillParam_gen.passive1[1][0],
    radiance_cryo_enemyRes_: skillParam_gen.passive1[2][0],
  },
  passive2: {
    atkSPD_: skillParam_gen.passive2[0][0],
    atk_: skillParam_gen.passive2[0][0],
    maxStacks: 3,
  },
  passive3: {
    base_stellarconduct_dmg_: skillParam_gen.passive3![0][0],
    maxBase_stellarconduct_dmg_: skillParam_gen.passive3![1][0],
  },
  constellation1: {
    energyRegen: skillParam_gen.constellation1[0],
    cd: skillParam_gen.constellation1[1],
    guardEnhance: skillParam_gen.constellation1[2],
    cleanerEnhance: skillParam_gen.constellation1[3],
  },
  constellation2: {
    edictPurgeMult: skillParam_gen.constellation2[0],
    chorusStacks: skillParam_gen.constellation2[1],
    team_atkRatio: skillParam_gen.constellation2[2],
    selfStacks: skillParam_gen.constellation2[3],
    cleaner_atkRatio: skillParam_gen.constellation2[4],
  },
  constellation4: {
    energyRegen: skillParam_gen.constellation4[0],
    cd: skillParam_gen.constellation4[1],
  },
  constellation6: {
    stellarconduct_specialDmg_: skillParam_gen.constellation6[0],
    guardAtkStep: skillParam_gen.constellation6[1],
    guard_stellarconduct_dmg_: skillParam_gen.constellation6[2],
    guardMax_stellarconduct_dmg_: skillParam_gen.constellation6[3],
    cleanerAtkStep: skillParam_gen.constellation6[4],
    cleaner_critRate_: skillParam_gen.constellation6[5],
    cleaner_critDMG_: skillParam_gen.constellation6[6],
    cleanerMax_critRate_: skillParam_gen.constellation6[7],
    cleanerMax_critDMG_: skillParam_gen.constellation6[8],
  },
} as const

// Ascension 0 passive: Stellar Jubilee
const a0_stellarconduct_baseDmg_ = min(
  prod(percent(dm.passive3.base_stellarconduct_dmg_), input.total.atk, 1 / 100),
  percent(dm.passive3.maxBase_stellarconduct_dmg_)
)
const [condA0StellarRadianceScPath, condA0StellarRadianceSc] = cond(
  key,
  'a0StellarRadianceSc'
)

// Attendant Form: Maid: Royal Guard (after Will to Protect) or Maid: Cleaner (after Will to Purge)
const [condFormPath, condForm] = cond(key, 'form')
const [condBurstPath, condBurst] = cond(key, 'burst')
const [condAnchorPath, condAnchor] = cond(key, 'anchor')

// Burst: Maid: Royal Guard enhancement (team ATK), enhanced by C1
const c1GuardMult = sum(
  one,
  greaterEq(input.constellation, 1, dm.constellation1.guardEnhance)
)
const burstGuard_atkDisp = infoMut(
  equal(
    condBurst,
    'on',
    equal(
      condForm,
      'guard',
      prod(
        c1GuardMult,
        min(
          prod(
            subscript(input.total.burstIndex, dm.burst.atkRatio, {
              unit: '%',
            }),
            input.premod.atk
          ),
          subscript(input.total.burstIndex, dm.burst.maxAtk)
        )
      )
    )
  ),
  { path: 'atk', isTeamBuff: true }
)
const burstGuard_atk = { ...burstGuard_atkDisp }

// Burst: Maid: Cleaner enhancement (Will to Purge DMG), enhanced by C1
const c1CleanerMult = sum(
  one,
  greaterEq(input.constellation, 1, dm.constellation1.cleanerEnhance)
)
const burstCleaner_purge_dmg_ = infoMut(
  equal(
    condBurst,
    'on',
    equal(
      condForm,
      'cleaner',
      prod(
        c1CleanerMult,
        subscript(input.total.burstIndex, dm.burst.purge_dmg_, { unit: '%' })
      )
    )
  ),
  { name: ct.ch('purge_dmg_'), unit: '%' }
)

// Ascension 1 passive: Storm Anchor RES shred
const a1Anchor_electro_enemyRes_ = greaterEq(
  input.asc,
  1,
  equal(
    condAnchor,
    'on',
    sum(
      -dm.passive1.electro_enemyRes_,
      equal(
        condA0StellarRadianceSc,
        'sc',
        -dm.passive1.radiance_electro_enemyRes_
      )
    )
  )
)
const a1Anchor_cryo_enemyRes_ = greaterEq(
  input.asc,
  1,
  equal(
    condAnchor,
    'on',
    equal(condA0StellarRadianceSc, 'sc', -dm.passive1.radiance_cryo_enemyRes_)
  )
)

// Ascension 4 passive
const a4Guard_atk_ = greaterEq(
  input.asc,
  4,
  equal(condForm, 'guard', dm.passive2.atk_)
)
const a4StacksArr = range(1, dm.passive2.maxStacks)
const [condA4StacksPath, condA4Stacks] = cond(key, 'a4Stacks')
const a4Cleaner_atkSPD_ = greaterEq(
  input.asc,
  4,
  equal(
    condForm,
    'cleaner',
    lookup(
      condA4Stacks,
      objKeyMap(a4StacksArr, (stack) => constant(stack * dm.passive2.atkSPD_)),
      naught
    )
  )
)

// C2 and C6 scale with Danica's total ATK, Royal Guard bonus included
// C2: Cleansing Edict and Raise a Chorus
const [condC2EdictPath, condC2Edict] = cond(key, 'c2Edict')
const c2EdictMult = sum(
  one,
  greaterEq(
    input.constellation,
    2,
    equal(condC2Edict, 'on', dm.constellation2.edictPurgeMult - 1)
  )
)
const [condC2ChorusPath, condC2Chorus] = cond(key, 'c2Chorus')
const c2Chorus_stellarconduct_dmgIncDisp = infoMut(
  greaterEq(
    input.constellation,
    2,
    equal(
      condC2Chorus,
      'on',
      prod(percent(dm.constellation2.team_atkRatio), input.total.atk)
    )
  ),
  { path: 'stellarconduct_dmgInc', isTeamBuff: true }
)
const c2Chorus_stellarconduct_dmgInc = unequal(
  target.charKey,
  key,
  c2Chorus_stellarconduct_dmgIncDisp
)
const c2ChorusSelf_stellarconduct_dmgInc = infoMut(
  greaterEq(
    input.constellation,
    2,
    equal(
      condC2Chorus,
      'on',
      prod(
        lookup(
          condForm,
          { cleaner: percent(dm.constellation2.cleaner_atkRatio) },
          percent(dm.constellation2.team_atkRatio)
        ),
        input.total.atk
      )
    )
  ),
  { path: 'stellarconduct_dmgInc' }
)

// C6
const c6Anchor_stellarconduct_specialDmg_ = greaterEq(
  input.constellation,
  6,
  equal(condAnchor, 'on', dm.constellation6.stellarconduct_specialDmg_)
)
const c6Guard_stellarconduct_dmg_disp = infoMut(
  greaterEq(
    input.constellation,
    6,
    equal(
      condForm,
      'guard',
      min(
        prod(
          percent(dm.constellation6.guard_stellarconduct_dmg_),
          input.total.atk,
          1 / dm.constellation6.guardAtkStep
        ),
        percent(dm.constellation6.guardMax_stellarconduct_dmg_)
      )
    )
  ),
  { path: 'stellarconduct_dmg_', isTeamBuff: true }
)
const c6Guard_stellarconduct_dmg_ = equal(
  input.activeCharKey,
  target.charKey,
  c6Guard_stellarconduct_dmg_disp
)
const c6Cleaner_critRate_ = infoMut(
  greaterEq(
    input.constellation,
    6,
    equal(
      condForm,
      'cleaner',
      min(
        prod(
          percent(dm.constellation6.cleaner_critRate_),
          input.total.atk,
          1 / dm.constellation6.cleanerAtkStep
        ),
        percent(dm.constellation6.cleanerMax_critRate_)
      )
    )
  ),
  { path: 'critRate_' }
)
const c6Cleaner_critDMG_ = infoMut(
  greaterEq(
    input.constellation,
    6,
    equal(
      condForm,
      'cleaner',
      min(
        prod(
          percent(dm.constellation6.cleaner_critDMG_),
          input.total.atk,
          1 / dm.constellation6.cleanerAtkStep
        ),
        percent(dm.constellation6.cleanerMax_critDMG_)
      )
    )
  ),
  { path: 'critDMG_' }
)

const skillShield = shieldNodeTalent(
  'atk',
  dm.skill.shieldAtk_,
  dm.skill.shieldFlat,
  'skill'
)

const anchorNodes: Record<string, NumNode> = Object.fromEntries(
  dm.skill.anchorHitArr.map((arr, i) => [
    `anchor${i}`,
    customDmgNode(
      prod(
        subscript(input.total.skillIndex, arr, { unit: '%' }),
        input.total.atk
      ),
      'normal',
      hitEle.electro
    ),
  ])
)

const dmgFormulas = {
  normal: Object.fromEntries(
    dm.normal.hitArr.map((arr, i) => [i, dmgNode('atk', arr, 'normal')])
  ),
  charged: {
    spinningDmg: dmgNode('atk', dm.charged.spinningDmg, 'charged'),
    finalDmg: dmgNode('atk', dm.charged.finalDmg, 'charged'),
  },
  plunging: plungingDmgNodes('atk', dm.plunging),
  skill: {
    skillDmg: dmgNode('atk', dm.skill.skillDmg, 'skill'),
    coordDmg: dmgNode('atk', dm.skill.coordDmg, 'skill'),
    ...anchorNodes,
    protectDmg: stellarTalentDmgNode(
      'atk',
      dm.skill.protectDmg,
      'skill',
      'stellarconduct',
      'electro'
    ),
    purgeDmg: stellarTalentDmgNode(
      'atk',
      dm.skill.purgeDmg,
      'skill',
      'stellarconduct',
      'electro',
      {
        premod: {
          stellarconduct_dmg_: burstCleaner_purge_dmg_,
          critRate_: c6Cleaner_critRate_,
          critDMG_: c6Cleaner_critDMG_,
        },
      },
      c2EdictMult
    ),
    skillShield,
    skillShield_electro: shieldElement('electro', skillShield),
  },
  burst: {
    hit1Dmg: dmgNode('atk', dm.burst.hit1Dmg, 'burst'),
    hit1StellarDmg: equal(
      condA0StellarRadianceSc,
      'sc',
      stellarTalentDmgNode(
        'atk',
        dm.burst.hit1StellarDmg,
        'burst',
        'stellarconduct',
        'electro'
      )
    ),
    hit234Dmg: dmgNode('atk', dm.burst.hit234Dmg, 'burst'),
    hit5Dmg: dmgNode('atk', dm.burst.hit5Dmg, 'burst'),
    hit5StellarDmg: equal(
      condA0StellarRadianceSc,
      'sc',
      stellarTalentDmgNode(
        'atk',
        dm.burst.hit5StellarDmg,
        'burst',
        'stellarconduct',
        'electro'
      )
    ),
    burstGuard_atkDisp,
  },
  passive3: {
    a0_stellarconduct_baseDmg_,
  },
}

const burstC3 = greaterEq(input.constellation, 3, 3)
const skillC5 = greaterEq(input.constellation, 5, 3)

export const data = dataObjForCharacterSheet(key, dmgFormulas, {
  premod: {
    burstBoost: burstC3,
    skillBoost: skillC5,
    atk_: a4Guard_atk_,
    atkSPD_: a4Cleaner_atkSPD_,
    stellarconduct_dmgInc: c2ChorusSelf_stellarconduct_dmgInc,
  },
  teamBuff: {
    // The Royal Guard ATK bonus reads Danica's premod ATK, so it is added to
    // total ATK (like Iansan) to avoid a dependency loop on Danica herself
    total: {
      atk: burstGuard_atk,
    },
    premod: {
      stellarconduct_baseDmg_: a0_stellarconduct_baseDmg_,
      stellarconduct_dmgInc: c2Chorus_stellarconduct_dmgInc,
      stellarconduct_specialDmg_: c6Anchor_stellarconduct_specialDmg_,
      stellarconduct_dmg_: c6Guard_stellarconduct_dmg_,
      electro_enemyRes_: a1Anchor_electro_enemyRes_,
      cryo_enemyRes_: a1Anchor_cryo_enemyRes_,
    },
  },
  flags: {
    radiance: condA0StellarRadianceSc,
  },
})

const formStates = {
  guard: ct.ch('form.guard'),
  cleaner: ct.ch('form.cleaner'),
}

const sheet: TalentSheet = {
  auto: ct.talentTem('auto', [
    {
      text: ct.chg('auto.fields.normal'),
    },
    {
      fields: dm.normal.hitArr.map((_, i) => ({
        node: infoMut(dmgFormulas.normal[i], {
          name: ct.chg(`auto.skillParams.${i}`),
          multi: i === 2 ? 2 : undefined,
        }),
      })),
    },
    {
      text: ct.chg('auto.fields.charged'),
    },
    {
      fields: [
        {
          node: infoMut(dmgFormulas.charged.spinningDmg, {
            name: ct.chg('auto.skillParams.4'),
          }),
        },
        {
          node: infoMut(dmgFormulas.charged.finalDmg, {
            name: ct.chg('auto.skillParams.5'),
          }),
        },
        {
          text: ct.chg('auto.skillParams.6'),
          value: dm.charged.stam,
          unit: '/s',
        },
        {
          text: ct.chg('auto.skillParams.7'),
          value: dm.charged.duration,
          unit: 's',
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
          node: infoMut(dmgFormulas.skill.skillDmg, {
            name: ct.chg('skill.skillParams.0'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.protectDmg, {
            name: ct.chg('skill.skillParams.1'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.purgeDmg, {
            name: ct.chg('skill.skillParams.2'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.coordDmg, {
            name: ct.chg('skill.skillParams.3'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.skillShield, {
            name: ct.chg('skill.skillParams.4'),
          }),
        },
        {
          node: infoMut(dmgFormulas.skill.skillShield_electro, {
            name: ct.chg('skill.skillParams.4'),
          }),
        },
        ...dm.skill.anchorHitArr.map((_, i) => ({
          node: infoMut(anchorNodes[`anchor${i}`], {
            name: ct.chg(`skill.skillParams.${i + 5}`),
            multi: i === 2 ? 2 : undefined,
          }),
        })),
        {
          text: ct.chg('skill.skillParams.9'),
          value: dm.skill.anchorDuration,
          unit: 's',
        },
        {
          text: ct.chg('skill.skillParams.10'),
          value: dm.skill.protectCd,
          unit: 's',
        },
        {
          text: stg('cd'),
          value: dm.skill.cd,
          unit: 's',
        },
      ],
    },
    ct.condTem('skill', {
      path: condFormPath,
      value: condForm,
      teamBuff: true,
      name: ct.ch('formCond'),
      states: {
        guard: {
          name: formStates.guard,
          fields: [{ text: ct.ch('formDesc.guard') }],
        },
        cleaner: {
          name: formStates.cleaner,
          fields: [{ text: ct.ch('formDesc.cleaner') }],
        },
      },
    }),
    ct.condTem('skill', {
      path: condAnchorPath,
      value: condAnchor,
      teamBuff: true,
      name: ct.ch('anchorCond'),
      states: {
        on: {
          fields: [
            {
              text: stg('duration'),
              value: dm.skill.anchorDuration,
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
          node: infoMut(dmgFormulas.burst.hit1Dmg, {
            name: ct.ch('burst.hit1Dmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.hit1StellarDmg, {
            name: ct.ch('burst.hit1StellarDmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.hit234Dmg, {
            name: ct.chg('burst.skillParams.1'),
            multi: 3,
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.hit5Dmg, {
            name: ct.ch('burst.hit5Dmg'),
          }),
        },
        {
          node: infoMut(dmgFormulas.burst.hit5StellarDmg, {
            name: ct.ch('burst.hit5StellarDmg'),
          }),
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
      path: condBurstPath,
      value: condBurst,
      teamBuff: true,
      name: st('afterUse.burst'),
      states: {
        on: {
          fields: [
            {
              node: burstGuard_atkDisp,
            },
            {
              node: burstCleaner_purge_dmg_,
            },
            {
              text: stg('duration'),
              value: dm.burst.duration,
              unit: 's',
            },
          ],
        },
      },
    }),
  ]),

  passive1: ct.talentTem('passive1', [
    ct.fieldsTem('passive1', {
      teamBuff: true,
      canShow: equal(condAnchor, 'on', 1),
      fields: [
        {
          node: a1Anchor_electro_enemyRes_,
        },
        {
          node: a1Anchor_cryo_enemyRes_,
        },
      ],
    }),
  ]),
  passive2: ct.talentTem('passive2', [
    ct.fieldsTem('passive2', {
      canShow: equal(condForm, 'guard', 1),
      fields: [
        {
          node: a4Guard_atk_,
        },
      ],
    }),
    ct.condTem('passive2', {
      path: condA4StacksPath,
      value: condA4Stacks,
      canShow: equal(condForm, 'cleaner', 1),
      name: ct.ch('a4StacksCond'),
      states: objKeyMap(a4StacksArr, (stack) => ({
        name: st('stack', { count: stack }),
        fields: [
          {
            node: a4Cleaner_atkSPD_,
          },
        ],
      })),
    }),
  ]),
  passive3: ct.talentTem('passive3', [
    ct.headerTem('passive3', {
      teamBuff: true,
      fields: [
        {
          node: a0_stellarconduct_baseDmg_,
        },
      ],
    }),
    ct.condTem('passive3', {
      path: condA0StellarRadianceScPath,
      value: condA0StellarRadianceSc,
      teamBuff: true,
      name: st('elementalReaction.polestar.inside'),
      states: {
        sc: {
          fields: [
            {
              text: st('elementalReaction.stellar.gainRadianceSc'),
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
          text: st('talentEnhance.burst'),
        },
      ],
    }),
  ]),
  constellation2: ct.talentTem('constellation2', [
    ct.condTem('constellation2', {
      path: condC2EdictPath,
      value: condC2Edict,
      name: ct.ch('c2EdictCond'),
      states: {
        on: {
          fields: [
            {
              text: ct.ch('c2EdictMult'),
              value: dm.constellation2.edictPurgeMult * 100,
              unit: '%',
            },
          ],
        },
      },
    }),
    ct.condTem('constellation2', {
      path: condC2ChorusPath,
      value: condC2Chorus,
      teamBuff: true,
      name: ct.ch('c2ChorusCond'),
      states: {
        on: {
          fields: [
            {
              node: c2ChorusSelf_stellarconduct_dmgInc,
            },
            {
              node: c2Chorus_stellarconduct_dmgIncDisp,
            },
          ],
        },
      },
    }),
  ]),
  constellation3: ct.talentTem('constellation3', [
    { fields: [{ node: burstC3 }] },
  ]),
  constellation4: ct.talentTem('constellation4'),
  constellation5: ct.talentTem('constellation5', [
    { fields: [{ node: skillC5 }] },
  ]),
  constellation6: ct.talentTem('constellation6', [
    ct.fieldsTem('constellation6', {
      teamBuff: true,
      canShow: equal(condAnchor, 'on', 1),
      fields: [
        {
          node: c6Anchor_stellarconduct_specialDmg_,
        },
      ],
    }),
    ct.fieldsTem('constellation6', {
      teamBuff: true,
      canShow: equal(condForm, 'guard', 1),
      fields: [
        {
          node: c6Guard_stellarconduct_dmg_disp,
        },
      ],
    }),
    ct.fieldsTem('constellation6', {
      canShow: equal(condForm, 'cleaner', 1),
      fields: [
        // Copies without the stat path, since naming a node with a path
        // renames that stat everywhere
        {
          node: infoMut(
            { ...c6Cleaner_critRate_, info: {} },
            { name: ct.ch('c6PurgeCritRate_'), unit: '%' }
          ),
        },
        {
          node: infoMut(
            { ...c6Cleaner_critDMG_, info: {} },
            { name: ct.ch('c6PurgeCritDMG_'), unit: '%' }
          ),
        },
      ],
    }),
  ]),
}
export default new CharacterSheet(sheet, data)
