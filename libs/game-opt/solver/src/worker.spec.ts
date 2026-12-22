import { prod, read, sum } from '@genshin-optimizer/pando/engine'
import { buildCount } from './common.js'
import { Worker } from './worker.js'

type ID = any

test('Worker', () => {
  const readA = read({ q: 'a' }, 'sum')
  const readB = read({ q: 'b' }, 'sum')
  const nodes = [prod(readA, sum(readB, 2))]
  const candidates = [...Array(4)].map((_) => [
    ...[...Array(10)].map((_, i) => ({ id: `t${i}` as ID, a: i, b: 10 - i })),
    ...[...Array(9)].map((_, i) => ({ id: `b${i}` as ID, a: i, b: 9 - i })),
  ])
  const ids = candidates.map((cnds) => cnds.map((c) => c.id))
  const worker = new Worker({
    nodes,
    minimum: [Number.NEGATIVE_INFINITY],
    candidates,
    topN: 1,
    splitThreshold: 1000,
  })

  worker.add([{ ids }])
  let computed = 0
  let skipped = 0
  let best = Number.NEGATIVE_INFINITY
  for (;;) {
    skipped += worker.spreadSubworks()
    if (!worker.subworks.length) break
    const r = worker.compute()!
    computed += r.computed
    for (const b of r.builds) best = Math.max(best, b.value)
  }

  let oracle = Number.NEGATIVE_INFINITY
  const [s0, s1, s2, s3] = candidates
  for (const c0 of s0)
    for (const c1 of s1)
      for (const c2 of s2)
        for (const c3 of s3) {
          const sumA = c0.a + c1.a + c2.a + c3.a
          const sumB = c0.b + c1.b + c2.b + c3.b
          oracle = Math.max(oracle, sumA * (sumB + 2))
        }

  expect(computed + skipped).toEqual(buildCount(ids))
  expect(best).toEqual(oracle)
})
