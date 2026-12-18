import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Robin } from '@genshin-optimizer/zzz/formula'
import { st, trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
const cond = Robin.conditionals
const buff = Robin.buffs
const formula = Robin.formulas

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    assist: {
      EntrySkillMomentOfStarglow: [
        {
          type: 'fields',
          fields: [
            { title: st('shield'), fieldRef: formula.entrySkillShield.tag },
          ],
        },
      ],
    },
    special: {
      SpecialAttackAllVoicesSingWithMe: [
        {
          type: 'fields',
          fields: [
            {
              title: st('shield'),
              fieldRef: formula.specialAllVoicesShield.tag,
            },
          ],
        },
        {
          type: 'conditional',
          conditional: {
            label: ch('guardianAria'),
            metadata: cond.guardianAria,
            fields: [fieldForBuff(buff.special_def)],
          },
        },
      ],
      SpecialAttackSongsInHarmony: [
        {
          type: 'fields',
          fields: [
            {
              title: st('shield'),
              fieldRef: formula.specialSongsInHarmonyShield.tag,
            },
          ],
        },
      ],
      EXSpecialAttackSeismicChorus: [
        {
          type: 'fields',
          fields: [
            { title: st('shield'), fieldRef: formula.exSpecialShield.tag },
          ],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('rousingAria'),
        metadata: cond.rousingAria,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('accentBeat'),
        metadata: cond.accentBeat,
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_atk)],
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('accentBeat'),
        metadata: cond.accentBeat,
        fields: [fieldForBuff(buff.m1_defIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('aftershock'),
        metadata: cond.aftershock,
        fields: [fieldForBuff(buff.m2_resIgn_)],
      },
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
      fields: [fieldForBuff(buff.m6_exSpecial_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('guardianAria'),
        metadata: cond.guardianAria,
        fields: [fieldForBuff(buff.m6_sharp_dmg_)],
      },
    },
  ],
})

export default sheet
