import type { NumTagFree } from '../node'
import {
  cmpEq,
  cmpGE,
  compile,
  constant,
  custom,
  lookup,
  max,
  min,
  prod,
  read,
  subscript,
  sum,
  sumfrac,
} from '../node'
import { addCustomOperation, mulberry32, random } from '../util'
import {
  type Candidate,
  computeNodeLins,
  prune,
  pruneBranches,
  pruneLinear,
  reaffine,
  State,
} from './prune'

const r0 = read({ q: 'c0' })
const r1 = read({ q: 'c1' })
const r2 = read({ q: 'c2' })

addCustomOperation('square', {
  range: ([r]) => {
    const candidates = [r.min * r.min, r.max * r.max]
    if (r.min <= 0 && 0 <= r.max) candidates.push(0)
    return { min: Math.min(...candidates), max: Math.max(...candidates) }
  },
  monotonicity: ([r]) => {
    const result = { inc: true, dec: true }
    if (r.min < 0) result.inc = false
    if (r.max > 0) result.dec = false
    return [result]
  },
  calc: ([x]) => (x as number) * (x as number),
  linear: ([{ min, max }]) => {
    const p = (min + max) / 2 // convex: chord above, tangent at `p` below
    return {
      upper: { w: [min + max], k: -min * max },
      lower: { w: [2 * p], k: -p * p },
    }
  },
})

/** Every build of `candidates`, one candidate per slot */
function builds(candidates: Candidate[][]): Candidate[][] {
  return candidates.reduce<Candidate[][]>(
    (acu, cnds) => acu.flatMap((b) => cnds.map((c) => [...b, c])),
    [[]]
  )
}

/** Values of `nodes` at every build of `candidates`, keyed by its ids */
function values(nodes: NumTagFree[], candidates: Candidate[][]) {
  const f = compile(nodes, 'q', candidates.length)
  const ids = (b: Candidate[]) => b.map((c) => c.id).join()
  return new Map(builds(candidates).map((b) => [ids(b), f(b)]))
}

/** Value of `nodes[0]` at every build meeting `minimum`, keyed by its ids */
function feasible(
  nodes: NumTagFree[],
  candidates: Candidate[][],
  minimum: number[]
) {
  const vals = [...values(nodes, candidates)]
  const met = vals.filter(([, v]) => minimum.every((m, i) => v[i] >= m))
  return new Map(met.map(([k, v]) => [k, v[0]]))
}

/**
 * Check every `inc`/`dec` claim, a missing key claiming both, on each
 * constraint node at the integer points of the box of key totals
 */
function checkMonotonicity(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][]
) {
  const { monotonicities } = new State(nodes, minimum, candidates, 'q')
  const f = compile(nodes.slice(0, minimum.length), 'q', 1)
  const keys = [...new Set(candidates.flat().flatMap(Object.keys))].filter(
    (k) => k !== 'id'
  )
  const box = keys.map((k) =>
    candidates.reduce(
      ([lo, hi], cnds) => {
        const v = cnds.map((c) => c[k] ?? 0)
        return [lo + Math.min(...v), hi + Math.max(...v)]
      },
      [0, 0]
    )
  )
  let points: number[][] = [[]]
  for (const [lo, hi] of box)
    points = points.flatMap((p) =>
      [...Array(hi - lo + 1)].map((_, i) => [...p, lo + i])
    )
  const at = (p: number[]) =>
    f([Object.fromEntries(keys.map((k, i) => [k, p[i]]))])
  for (const p of points)
    keys.forEach((k, i) => {
      if (p[i] === box[i][1]) return
      const { inc, dec } = monotonicities.get(k) ?? { inc: true, dec: true }
      const up = [...p]
      up[i]++
      const [v0, v1] = [at(p), at(up)]
      // a NaN or missing value meets every claim
      v0.forEach((v, j) => {
        if (inc) expect(v1[j] < v).toBe(false)
        if (dec) expect(v1[j] > v).toBe(false)
      })
    })
}

describe('pruning', () => {
  const candidates = [
    [
      { id: 1, c0: 0, c1: 3, c2: 4 },
      { id: 2, c0: 6, c1: 2, c2: 6 },
      { id: 3, c0: 10, c1: 1, c2: 6 },
    ],
  ]
  test('reaffine', () => {
    const nodes = [
      prod(7, sum(r0, prod(3, r1), 6), sum(r0, r1, 2)),
      constant(11),
      sum(r0, prod(3, 4, 5)),
      sum(r0, sum(3, 4, 5)),
      sum(r0, 77),
    ]
    const state = new State(nodes, [], candidates, 'q')
    reaffine(state)
    const after = state.nodes as NumTagFree[]
    expect(values(after, state.candidates)).toEqual(values(nodes, candidates))
  })
  test('pruneBranches', () => {
    const nodes = [
      cmpGE(r2, 4, r0, r1),
      cmpGE(r2, 7, r0, r1),
      cmpGE(r1, 2, r0, r1), // can't prune
      min(r0, r1, r2),
      max(r0, r1, r2),
      cmpEq(1, 1, r0, r1),
      lookup(subscript(2, ['a', 'b', 'c']), { a: 0, b: 11, c: 22 }),
    ]
    const state = new State(nodes, [], candidates, 'q')
    pruneBranches(state)
    const after = state.nodes as NumTagFree[]
    expect(values(after, state.candidates)).toEqual(values(nodes, candidates))
  })
  test('pruneLinear', () => {
    const candidates = [
      [
        { id: 0, c0: 1, c1: 0 },
        { id: 1, c0: 2, c1: 5 },
        { id: 4, c0: 0, c1: 0 },
        { id: 5, c0: 8, c1: 0 },
      ],
      [
        { id: 2, c0: 1, c1: 0 },
        { id: 3, c0: 2, c1: 5 },
      ],
    ]
    const nodes = [sum(r0, r1), sum(r0, r0), sum(r1, r1), r1]
    const minimum = [8, 3, 5] // build {5, 2} fails only `2 * r1 >= 5`
    const state = new State(nodes, minimum, candidates, 'q')
    pruneLinear(state)
    const after = state.nodes as NumTagFree[]
    expect(feasible(after, state.candidates, state.minimum)).toEqual(
      feasible(nodes, candidates, minimum)
    )
  })
  test('keeps the top builds', () => {
    random.next = mulberry32(1)
    for (let t = 0; t < 300; t++) {
      const { nodes, candidates, minimum, topN } = problem()
      const expected = topValues(nodes, candidates, minimum, topN)
      const state = prune(nodes, candidates, 'q', [...minimum], topN)
      const actual = topValues(
        state.nodes as NumTagFree[],
        state.candidates,
        state.minimum,
        topN
      )
      expect(actual.length).toEqual(expected.length)
      actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 9))
    }
  })
})
describe('state', () => {
  const nodes = [
    sum(r0, r1, r2),
    prod(r0, r1, r2),
    min(r0, r1, r2),
    max(r0, r1, r2),
    cmpEq(r2, 3, r0, r1),
    cmpGE(r2, 3, r0, r1),
    sumfrac(r0, r1),
    subscript(r0, [44, 2, 3, 4, 5, 22, 7, 8]),
    lookup(subscript(r0, ['a', 'b', 'c']), { a: r1, b: r2, c: 6 }),
    custom('square', sum(r0, -3)),
  ]

  const candidates = [
    [
      { id: 1, c1: 10, c2: 4 },
      { id: 2, c0: 3, c1: 9, c2: 4 },
    ],
    [
      { id: 3, c0: 4, c1: 1, c2: 4 },
      { id: 4, c0: 2, c2: 4 },
    ],
  ]
  const state = new State(nodes, [], candidates, 'q')

  test('comp ranges', () => {
    const { cndRanges } = state
    expect(cndRanges.length).toEqual(candidates.length)
    candidates.forEach((cnds, s) => {
      const keys = new Set(cnds.flatMap(Object.keys))
      keys.delete('id')
      for (const k of keys)
        for (const c of cnds) {
          const r = cndRanges[s][k]
          expect(r.min).toBeLessThanOrEqual(c[k] ?? 0)
          expect(r.max).toBeGreaterThanOrEqual(c[k] ?? 0)
        }
    })
  })
  test('node ranges', () => {
    const { nodeRanges } = state
    const ns = [r0, r1, r2, ...nodes]
    for (const v of values(ns, candidates).values())
      v.forEach((v, i) => {
        if (Number.isNaN(v)) return // lookup of an out-of-range index is NaN
        const r = nodeRanges.get(ns[i])!
        expect(r.min).toBeLessThanOrEqual(v)
        expect(r.max).toBeGreaterThanOrEqual(v)
      })
  })
  test('node lins', () => {
    const f = compile(nodes, 'q', 2)
    const builds: Candidate[][] = candidates[0].flatMap((a) =>
      candidates[1].map((b) => [a, b])
    )
    for (let t = 0; t < 3; t++) {
      const lins = computeNodeLins(nodes, 'q', state.nodeRanges)
      for (const build of builds)
        f(build).forEach((v, i) => {
          const { upper, lower } = lins.get(nodes[i])!
          const at = ({ w, k }: typeof upper) =>
            Object.entries(w).reduce(
              (acu, [key, x]) =>
                acu + x * build.reduce((acu, c) => acu + (c[key] ?? 0), 0),
              k
            )
          if (i === 8) return // lookup of an out-of-range index is NaN
          expect(at(lower)).toBeLessThanOrEqual(v + 1e-9)
          expect(at(upper)).toBeGreaterThanOrEqual(v - 1e-9)
        })
    }
  })
  describe('monotonicity', () => {
    // False negative is fine (inc/dec is `false` when it should be `true`).
    // False positive is not (inc/dec is `true` when it should be `false`).

    function flip(n: NumTagFree, inc: boolean): NumTagFree {
      return inc ? n : sumfrac(10000, n)
    }
    /** Check the claims with `n` as the only constraint */
    function check(n: NumTagFree) {
      checkMonotonicity([n], [Number.NEGATIVE_INFINITY], candidates)
    }

    test('every constraint node', () => {
      const nodes = [r0, prod(-1, r0)]
      const minimum = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY]
      checkMonotonicity(nodes, minimum, candidates)
    })
    test('distinct reads of one key', () => {
      const [a, b] = [read({ q: 'c0' }), read({ q: 'c0' })]
      const sq = (n: NumTagFree) => custom('square', n)
      // `6 c0 - c0^2` peaks at `c0 = 3`, inside `[2, 7]`
      check(sum(prod(6, a), prod(-1, sq(b))))
      check(sum(prod(-1, sq(a)), prod(6, b)))
    })
    for (const op of [sum, min, max])
      describe(op.name, () => {
        for (const inc of [true, false])
          test(inc ? 'inc' : 'dec', () => check(flip(op(r0, r1, r2), inc)))
      })
    describe('non-zero prod', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n0 = prod(r0, r1, r2) // pos * pos * pos
          const n1 = prod(sum(r0, -8), r1, r2) // neg * pos * pos
          const n2 = prod(sum(r0, -8), sum(r1, -12), r2) // neg * neg * pos
          const n3 = prod(sum(r0, -8), sum(r1, -12), sum(r2, -9)) // neg * neg * neg
          for (const n of [n0, n1, n2, n3]) check(flip(n, inc))
        })
    })
    describe('maybe-zero prod', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n1 = prod(sum(r0, -7), r1, r2)
          const n2 = prod(sum(r0, -7), sum(r1, -11), r2)
          const n3 = prod(sum(r0, -4), r1, r2) // r0 can be neg/zero/pos
          const n4 = prod(sum(r0, -7), sum(r1, -11), sum(r2, -9))
          for (const n of [n1, n2, n3, n4]) check(flip(n, inc))
        })
    })
    // r0 < r2 < r1
    describe('match', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => check(flip(cmpEq(r0, 3, r1, r2), inc)))
    })
    describe('thres', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n1 = cmpGE(r0, 3, r1, r2)
          const n2 = cmpGE(r0, 3, r2, r1)
          const n3 = cmpGE(3, r0, r1, r2)
          const n4 = cmpGE(3, r0, r2, r1)
          for (const n of [n1, n2, n3, n4]) check(flip(n, inc))
        })
    })
    describe('sumfrac', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const npos = sumfrac(r0, r1)
          const negx = sumfrac(sum(r0, -8), r1)
          const negc = sumfrac(r0, sum(r1, -20))
          const degen = sumfrac(r0, prod(-1, r0))
          for (const n of [npos, negx, negc, degen]) check(flip(n, inc))
        })
    })
    describe('lookup', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          // `6`, then `r1`, then `r2` as `c0` goes 2, 3, 4
          const table = { a: 6, b: r1, c: r2 }
          const n = lookup(subscript(sum(r0, -2), ['a', 'b', 'c']), table)
          check(flip(n, inc))
        })
    })
    describe('subscript', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const n0 = subscript(r0, [33, 44, 1, 2, 3])
          const n1 = subscript(r0, [33, 44, 4, 3, 2])
          const n2 = subscript(r0, [33, 44, 4, 3, 5])
          for (const n of [n0, n1, n2]) check(flip(n, inc))
        })
    })
    describe('custom', () => {
      for (const inc of [true, false])
        test(inc ? 'inc' : 'dec', () => {
          const pos = custom('square', r0)
          const neg = custom('square', sum(r0, -8))
          const zero = custom('square', sum(r0, -4))
          for (const n of [pos, neg, zero]) check(flip(n, inc))
        })
    })
  })
})

// Random problems for 'keeps the top builds'
const rng = mulberry32(7) // test data, apart from `random`
const keys = ['c0', 'c1', 'c2', 'c3']
const reads = keys.map((q) => read({ q })) // one `read` per key

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

function int(lo: number, hi: number) {
  return lo + Math.floor(rng() * (hi - lo))
}

// `fresh` gives every occurrence of a key its own `read`
function node(depth: number, keyCount: number, fresh: boolean): NumTagFree {
  const k = () => int(-8, 9) / 2
  if (!depth || rng() < 0.2) {
    if (rng() >= 0.7) return constant(k())
    const n = pick(reads.slice(0, keyCount))
    return fresh ? read(n.tag) : n
  }
  const x = () => node(depth - 1, keyCount, fresh)
  const xs = () => [x(), x(), ...(rng() < 0.5 ? [x()] : [])]
  const sq = () => custom('square', x())
  const idx = () => sum(cmpGE(x(), k(), 1, 0), cmpGE(x(), k(), 1, 0)) // 0..2
  switch (int(0, 13)) {
    case 0:
      return sum(...xs())
    case 1:
      return prod(...xs())
    case 2:
      return cmpGE(x(), k(), k(), k())
    case 3:
      return cmpGE(x(), k(), x(), x())
    case 4:
      return min(...xs())
    case 5:
      return max(...xs())
    case 6:
      return sumfrac(sq(), int(1, 5))
    case 7:
      return sumfrac(sum(sq(), -1), int(2, 5)) // `x0` may be negative
    case 8:
      return sumfrac(sq(), sum(sq(), 1)) // `x1` not constant
    case 9:
      return cmpEq(x(), k(), x(), x())
    case 10:
      return subscript(idx(), [k(), k(), k()])
    case 11:
      return lookup(subscript(idx(), ['a', 'b', 'c']), {
        a: x(),
        b: x(),
        c: x(),
      })
    default:
      return sq()
  }
}

// top `topN` values of `nodes[0]` over builds meeting `minimum`
function topValues(
  nodes: NumTagFree[],
  candidates: Candidate[][],
  minimum: number[],
  topN: number
) {
  const vals = [...feasible(nodes, candidates, minimum).values()]
  return vals.sort((a, b) => b - a).slice(0, topN)
}

function problem() {
  const candidates = [0, 1, 2].map((s) =>
    [...Array(int(1, 6))].map((_, i) => {
      const c = { id: s * 10 + i } as Candidate
      for (const key of keys.slice(0, 3)) if (rng() < 0.8) c[key] = int(-3, 7)
      return c
    })
  )
  const fresh = rng() < 0.5
  const nodes = [...Array(int(2, 4))].map(() => node(3, 3, fresh))
  const topN = int(1, 4)
  const all = nodes.map((n) => topValues([n], candidates, [], 1000))
  // just below a build's value; other passes may drop a build at a tie
  const minimum = all
    .map((v) => (rng() < 0.3 ? Number.NEGATIVE_INFINITY : pick(v)))
    .map((m) => m - 1e-9 * (1 + Math.abs(m)))
  return { nodes, candidates, minimum, topN }
}
