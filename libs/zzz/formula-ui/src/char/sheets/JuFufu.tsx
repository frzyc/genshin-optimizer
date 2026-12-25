import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { JuFufu } from '@genshin-optimizer/zzz/formula'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'JuFufu'
const [, ch] = trans('char', key)
const cond = JuFufu.conditionals
const buff = JuFufu.buffs
const formula = JuFufu.formulas

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_impact1)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [
          fieldForBuff(buff.core_crit_dmg_),
          fieldForBuff(buff.core_chain_dmg_),
          fieldForBuff(buff.core_ult_dmg_),
          fieldForBuff(buff.core_impact2),
        ],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [fieldForBuff(buff.ability_stun_)],
      },
    },
  ],
  potential: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [
          fieldForBuff(buff.potential_chain_final_dmg_),
          fieldForBuff(buff.potential_ult_final_dmg_),
        ],
      },
    },
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.potential_basic_dazeInc_),
        fieldForBuff(buff.potential_dash_dazeInc_),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.chain)' }),
        metadata: cond.chain_hit,
        fields: [fieldForBuff(buff.m1_stun_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [fieldForBuff(buff.m2_crit_dmg_)],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond'),
        metadata: cond.tigers_roar,
        fields: [fieldForBuff(buff.m4_crit_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_chain_dmg_),
        {
          title: st('dmg'),
          fieldRef: formula.m6_dmg.tag,
        },
      ],
    },
  ],
})

export default sheet
