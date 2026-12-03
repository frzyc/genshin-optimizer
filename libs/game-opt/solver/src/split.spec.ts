import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  mulberry32,
  prod,
  prune,
  random,
  read,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { Candidate } from './common.js'
import { splitSubwork } from './split.js'

const readA = read({ q: 'a' }, 'sum')
const readB = read({ q: 'b' }, 'sum')
const readS = read({ q: 's' }, 'sum')

/** The ids of every build of `candidates` */
function builds(candidates: Candidate[][]): string[] {
  return candidates.reduce(
    (acu, cnds) => acu.flatMap((ids) => cnds.map((c) => `${ids},${c.id}`)),
    ['']
  )
}

/**
 * Split the pruned `nodes` over `candidates`: the children hold every build
 * of the parent exactly once, and each child holds fewer builds
 */
function checkSplit(nodes: NumTagFree[], candidates: Candidate[][]) {
  random.next = mulberry32(1)
  const parent = prune(nodes, candidates, 'q', [Number.NEGATIVE_INFINITY], 1000)
  const all = builds(parent.candidates)
  const children = splitSubwork(parent).map((w) => builds(w.candidates))
  expect(children.flat().sort()).toEqual(all.sort())
  for (const child of children) expect(child.length).toBeLessThan(all.length)
}

// `s` is 0 or 1 in slots 0 and 1, and 0 (or missing) in slot 2
const selector = [...Array(3)].map((_, s) =>
  [...Array(6)].map((_, i) => {
    const c: Candidate = { id: s * 100 + i, a: (i * 7 + s * 3) % 5 }
    if (s < 2) c['s'] = i % 2
    else if (i % 2) c['s'] = 0
    return c
  })
)
// `s` sums to [0, 2], so the step at 1 is undecided
const selectorNodes = [sum(readA, cmpGE(readS, 1, 100, 0))] as NumTagFree[]

const mixed = [...Array(3)].map((_, s) =>
  [...Array(s ? 4 : 12)].map((_, i) => ({
    id: s * 100 + i,
    a: ((i * 7 + s * 3) % 5) + 1,
    b: (i * 5 + s) % 4,
  }))
)

test('undecided step', () => {
  const candidates = [...Array(4)].map((_, s) =>
    [...Array(8)].map((_, i) => ({
      id: s * 100 + i,
      a: i * 10 + s,
      s: i % 2,
    }))
  )
  // `s` sums to [0, 4], so the step at 2 is undecided
  checkSplit([sum(readA, cmpGE(readS, 2, 100, 0))] as NumTagFree[], candidates)
})
test('two values per slot', () => checkSplit(selectorNodes, selector))
test('three values in a slot', () => {
  const three = selector.map((cnds, s) =>
    s ? cnds : cnds.map((c, i) => Object.assign({}, c, { s: i % 3 }))
  )
  checkSplit(selectorNodes, three)
})
test('monotone', () =>
  checkSplit([prod(readA, sum(readB, 2))] as NumTagFree[], mixed))
test('non-monotone key', () => {
  // `b` is in [-2, 1], so `a * b` is neither increasing nor decreasing in `a`
  const signed = mixed.map((cnds) => cnds.map((c) => ({ ...c, b: c.b - 2 })))
  checkSplit([prod(readA, readB)] as NumTagFree[], signed)
})
