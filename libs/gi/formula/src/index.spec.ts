import { fail } from 'node:assert'
import {
  allArtifactSetKeys,
  allCharacterKeys,
  allWeaponKeys,
} from '@genshin-optimizer/gi/consts'
import {
  compile,
  compileTagMapValues,
  custom,
  mulberry32,
  prod,
  prune,
  read,
} from '@genshin-optimizer/pando/engine'
import { Calculator } from './calculator'
import { entries, keys, values } from './data'
import type { Member, Sheet, TagMapNodeEntries } from './data/util'
import {
  enemyTag,
  own,
  ownBuff,
  ownTag,
  sheets,
  tagStr,
  teamBuff,
} from './data/util'
import { teamData, withMember } from './util'
import './index' // registers `res`

describe('calculator', () => {
  describe('correctness', () => {
    describe.skip('team member', () => {
      test('stats', () => {
        throw new Error('Add test')
      })
      test('optimization target', () => {
        throw new Error('Add test')
      })
    })
    describe.skip('team', () => {
      test('stats', () => {
        throw new Error('Add test')
      })
      test('buff', () => {
        throw new Error('Add test')
      })
      test('counter', () => {
        throw new Error('Add test')
      })
      test('optimization target', () => {
        throw new Error('Add test')
      })
    })
    test.skip('custom buff', () => {
      throw new Error('Add test')
    })
    describe('stacking', () => {
      const members: Member[] = ['0', '1', '2', '3']
      const stack = teamBuff.final.atk.addOnce('static', own.premod.hp)
      test('multiple non-zero entries', () => {
        const data: TagMapNodeEntries = [
            ...teamData(members),
            // Multiple members with non-zero values
            ...withMember('0', ownBuff.premod.hp.add(5)),
            ...withMember('1', ownBuff.premod.hp.add(3)),
            ...withMember('2', ownBuff.premod.hp.add(4)),
            ...stack,
          ],
          calc = new Calculator(keys, values, compileTagMapValues(keys, data))

        // Every member got buffed by exactly once with the last member value
        for (const src of members)
          expect(calc.compute(own.final.atk.withTag({ src })).val).toEqual(4)
      })
      test('no non-zero entries', () => {
        const data: TagMapNodeEntries = [
            ...teamData(members),
            // No members with non-zero values
            ...stack,
          ],
          calc = new Calculator(keys, values, compileTagMapValues(keys, data))
        for (const src of members)
          expect(calc.compute(own.final.atk.withTag({ src })).val).toEqual(0)
      })
    })
  })
})
describe('sheet', () => {
  test('buff entries', () => {
    const sheets = new Set([
      ...allArtifactSetKeys,
      ...allCharacterKeys,
      ...allWeaponKeys,
      'art',
      'reso',
    ])
    for (const { tag } of entries) {
      if (tag.et && tag.qt && tag.q) {
        switch (tag.et) {
          case 'notOwnBuff':
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'teamBuff': {
            const { sheet } = (ownTag as any)[tag.qt][tag.q]
            if (sheet === 'agg' && sheets.has(tag.sheet as any)) continue
            fail(`Ill-form entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'enemyDeBuff': {
            const { sheet } = (enemyTag as any)[tag.qt][tag.q]
            if (sheet === 'agg' && sheets.has(tag.sheet as any)) continue
            if (sheet === tag.sheet) continue
            fail(`Ill-form entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          // biome-ignore lint/suspicious/noFallthroughSwitchClause: will not fall
          case 'own': {
            const desc = (ownTag as any)[tag.qt]?.[tag.q]
            if (!desc) continue
            const { sheet } = desc
            if (!sheet) continue
            if (sheet === 'iso' || sheet === 'agg' || sheet === tag.sheet)
              continue
            fail(`Illform entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
          case 'enemy': {
            const desc = (enemyTag as any)[tag.qt]?.[tag.q]
            if (!desc) continue
            const { sheet } = desc
            if (!sheet) continue
            if (sheet === 'agg' || sheet === tag.sheet) continue
            fail(`Illform entry (${tagStr(tag)}) for sheet ${sheet}`)
          }
        }
      }
    }
  })
  test('name uniqueness', () => {
    const namesBySheet = Object.fromEntries(
      sheets.map((s) => [s, new Set()])
    ) as Record<Sheet, Set<string>>
    for (const { tag, value } of entries)
      if (tag.qt === 'formula' && tag.q === 'listing') {
        // `name` has a specific structure; it must be the top `tag` in the entry
        const s = tag.sheet!,
          name = (value.op === 'tag' && value.tag['name']) || tag.name!

        if (value.tag?.['qt'] === 'base' || value.tag?.['qt'] === 'premod')
          continue // stat listing

        expect(s).toBeTruthy()
        expect(name).toBeTruthy()

        // Listing entry
        if (namesBySheet[s].has(name))
          throw new Error(`Duplicated formula names ${s}:${name}`)
        namesBySheet[s].add(name)
      }
  })
})
describe('res', () => {
  test('linear bounds', () => {
    const rng = mulberry32(3)
    const res = custom('res', read({ q: 'x' }))
    const f = compile([res], 'q', 1)
    const minimum = [Number.NEGATIVE_INFINITY]

    const fixed = [
      [-0.5, 0.5],
      [0.5, 1],
      [-1, 2],
      [-1, 1.75],
      [0, 0.75],
    ]
    const random = [...Array(2000)].map(() => {
      const a = rng() * 5 - 2
      return [a, a + (rng() < 0.1 ? 0.01 : 3) * rng()]
    })

    for (const [a, b] of [...fixed, ...random]) {
      const candidates = [[a, b].map((x, id) => ({ id, x }))]
      const bound = (n: typeof res) =>
        prune([n], candidates, 'q', minimum, 2).lin
      const upper = bound(res)
      const lower = bound(prod(-1, res)) // `-lower`

      for (let i = 0; i <= 50; i++) {
        const x = a + ((b - a) * i) / 50
        const [v] = f([{ x }])
        const tol = 1e-12 * (1 + Math.abs(v))
        const u = upper.k + (upper.w['x'] ?? 0) * x
        const l = -lower.k - (lower.w['x'] ?? 0) * x

        if (!(u >= v - tol))
          expect(u).toBeGreaterThanOrEqual(v - tol)
        if (!(l <= v + tol))
          expect(l).toBeLessThanOrEqual(v + tol)
      }
    }
  })
})
