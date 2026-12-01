import type { AnyNode, NumTagFree } from '../node'
import { cmpEq, cmpGE, cmpNE, compile, read, sum, traverse } from '../node'
import { combineConst, deduplicate, flatten } from './simplify'

/** Check that `after` gives the values of `before` at small read values */
function checkValues(before: NumTagFree[], after: NumTagFree[]) {
  const [f, g] = [before, after].map((n) => compile(n, 'q', 1))
  for (let v0 = 0; v0 < 3; v0++)
    for (let v1 = 0; v1 < 3; v1++)
      expect(g([{ 0: v0, 1: v1 }])).toEqual(f([{ 0: v0, 1: v1 }]))
}

/** Run `check` on every `sum`/`prod`/`min`/`max` node in `n` */
function checkEach(n: AnyNode[], check: (n: AnyNode) => void) {
  traverse(n, (n, visit) => {
    n.x.forEach(visit)
    n.br.forEach(visit)
    if (['sum', 'prod', 'min', 'max'].includes(n.op)) check(n)
  })
}

describe('optimization', () => {
  const read0 = read({ q: '0' })
  const read1 = read({ q: '1' })
  const x = [
    sum(3, 4, 5, read0), // Multiple consts
    sum(3, sum(4, sum(5)), read1), // Nested consts
    cmpGE(2, 1, read0, read1), // Const branching
    cmpGE(read1, 1, 3, 3), // Futile branching
  ]

  test('flatten', () => {
    const n = flatten(x)
    checkValues(x, n)
    checkEach(n, (n) => expect(n.x.map(({ op }) => op)).not.toContain(n.op))
  })
  test('combineConst', () => {
    const n = combineConst(x)
    checkValues(x, n)
    checkEach(n, (n) => {
      const consts = n.x.filter(({ op }) => op === 'const')
      expect(consts.length).toBeLessThan(2)
    })
  })
  test('deduplicate', () => {
    const [s0, s1, m0, m1, t0, t0dup, t1, t2] = deduplicate([
      // sum
      sum(12, read0),
      sum(read0, 12),
      // match
      cmpEq(read0, read1, 1, 0),
      cmpNE(read1, read0, 0, 1),
      // threshold
      cmpGE(read0, read1, 0, 1),
      cmpGE(read0, read1, 0, 1),
      cmpGE(read1, read0, 0, 1),
      cmpGE(read0, read1, 1, 0),
    ])
    expect(s0).toBe(s1)
    expect(m0).toBe(m1)
    expect(t0).toBe(t0dup)
    expect(t0).not.toBe(t1)
    expect(t0).not.toBe(t2)
    expect(t1).not.toBe(t2)
  })
})
