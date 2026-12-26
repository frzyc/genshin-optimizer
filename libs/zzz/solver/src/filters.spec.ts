import { compile } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { discSetFilters } from './filters'

describe('disc set filters', () => {
  function matches(setFilter2: DiscSetKey[], setFilter4: DiscSetKey[]) {
    const evaluate = compile(discSetFilters(setFilter2, setFilter4), 'q', 2)
    const [two, four] = evaluate([
      { id: 0, HormonePunk: 4 },
      { id: 1, WoodpeckerElectro: 2 },
    ])
    return two >= 2 && four >= 4
  }

  it('does not count the selected 4p set toward the 2p filter', () => {
    expect(matches(['HormonePunk', 'SwingJazz'], ['HormonePunk'])).toBe(false)
  })

  it('allows either role for a set listed in both filters', () => {
    const sets: DiscSetKey[] = ['HormonePunk', 'WoodpeckerElectro']
    expect(matches(sets, sets)).toBe(true)
  })

  it('allows four pieces to satisfy a standalone 2p filter', () => {
    expect(matches(['HormonePunk'], [])).toBe(true)
  })
})
