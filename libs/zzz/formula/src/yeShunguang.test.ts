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

const level60Factor = 794
const enemyDef = 952
const defMult = (defIgn: number) =>
  level60Factor / (level60Factor + enemyDef * (1 - defIgn))

describe('Ye Shunguang DEF ignore', () => {
  it.each(['ult', 'exSpecial'] as const)(
    'applies M2 40% DEF ignore to %s standardDmgInst',
    (damageType1) => {
      const ratio =
        standardDmgInst(2, damageType1) / standardDmgInst(1, damageType1)
      expect(ratio).toBeCloseTo(defMult(0.6) / defMult(0.2), 6)
    }
  )
  it('applies M1 +10% DMG and 20% DEF ignore to ult standardDmgInst', () => {
    const ratio = standardDmgInst(1, 'ult') / standardDmgInst(0, 'ult')
    expect(ratio).toBeCloseTo((1.1 * defMult(0.2)) / defMult(0), 6)
  })
})
