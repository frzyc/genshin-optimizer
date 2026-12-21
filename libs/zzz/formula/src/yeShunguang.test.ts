import { compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import { describe, expect, it } from 'vitest'
import { charTagMapNodeEntries, teamData, toTag, withMember } from '.'
import { Calculator } from './calculator'
import { data, keys, values } from './data'
import {
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from './data/util'

function standardDmgInst(mindscape: number, damageType1: 'ult' | 'exSpecial') {
  const entries: TagMapNodeEntries = [
    ...teamData(['YeShunguang']),
    ...withMember(
      'YeShunguang',
      ...charTagMapNodeEntries({
        level: 60,
        promotion: 5,
        key: 'YeShunguang',
        mindscape,
        potential: 0,
        basic: 0,
        dodge: 0,
        special: 0,
        assist: 0,
        chain: 0,
        core: 6,
      }),
      ownBuff.initial.atk.add(500)
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(952),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
  ]
  const calc = new Calculator(
    keys,
    values,
    compileTagMapValues(keys, entries)
  ).withTag({ src: 'YeShunguang', dst: 'YeShunguang', preset: 'preset0' })
  const tag = toTag({
    sheet: 'YeShunguang',
    name: 'standardDmgInst',
    dim: 'standardDmg',
    damageType1,
  })!
  return calc.compute(read(tag, undefined)).val
}

describe('Ye Shunguang M2 DEF ignore', () => {
  it.each([
    'ult',
    'exSpecial',
  ] as const)('raises %s standardDmgInst at M2 over M1', (damageType1) => {
    expect(standardDmgInst(2, damageType1)).toBeGreaterThan(
      standardDmgInst(1, damageType1)
    )
  })
  it('M1 raises ult standardDmgInst over M0', () => {
    expect(standardDmgInst(1, 'ult')).toBeGreaterThan(standardDmgInst(0, 'ult'))
  })
})
