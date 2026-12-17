import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sunbringer } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Sunbringer'
const [, ch] = trans('char', key)
const cond = Sunbringer.conditionals
const buff = Sunbringer.buffs

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_initial_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('eternalDay'),
        metadata: cond.eternalDay,
        fields: [
          fieldForBuff(buff.core_crit_),
          fieldForBuff(buff.core_defIgn_),
        ],
      },
    },
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_dazeInc_),
        fieldForBuff(buff.core_assistFollowUp_dmg_),
      ],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('allWishesUnited'),
        metadata: cond.allWishedUnited,
        fields: [fieldForBuff(buff.ability_laceration_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_fire_resIgn_)],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_common_dmg_)],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m6_defIgn_)],
    },
  ],
})

export default sheet
