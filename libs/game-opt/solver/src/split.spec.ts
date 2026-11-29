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

function pruned(nodes: NumTagFree[], candidates: Candidate[][]) {
  random.next = mulberry32(1)
  return prune(nodes, candidates, 'q', [Number.NEGATIVE_INFINITY], 1000)
}

/** The ids of every build of `candidates` */
function builds(candidates: Candidate[][]): string[] {
  return candidates.reduce(
    (acu, cnds) => acu.flatMap((ids) => cnds.map((c) => `${ids},${c.id}`)),
    ['']
  )
}

/** `sum(w[k] * c[k])` */
function scoreBy(w: Record<string, number>) {
  return (c: Candidate) => {
    let v = 0
    for (const k in w) v += w[k] * (c[k] ?? 0)
    return v
  }
}

/** The slot of `child` that differs from `parent` */
function splitSlot(parent: Candidate[][], child: Candidate[][]): number {
  return child.findIndex((cnds, i) => cnds !== parent[i])
}

test('step split', () => {
  const candidates = [...Array(4)].map((_, s) =>
    [...Array(8)].map((_, i) => ({
      id: s * 100 + i,
      a: i * 10 + s,
      s: i % 2,
    }))
  )
  // `s` sums to [0, 4], so the step at 2 is undecided
  const nodes = [sum(readA, cmpGE(readS, 2, 100, 0))] as NumTagFree[]
  const parent = pruned(nodes, candidates)
  expect(JSON.stringify(parent.nodes)).toContain('"thres"')

  const children = splitSubwork(parent).map((w) => w.candidates)
  expect(children.length).toBeGreaterThan(1)
  expect(children.flatMap(builds).sort()).toEqual(
    builds(parent.candidates).sort()
  )
  for (const child of children) {
    const slot = splitSlot(parent.candidates, child)
    expect(new Set(child[slot].map((c) => c['s'])).size).toEqual(1)
  }
})

test('ordered split', () => {
  const candidates = [...Array(3)].map((_, s) =>
    [...Array(s ? 4 : 12)].map((_, i) => ({
      id: s * 100 + i,
      a: ((i * 7 + s * 3) % 5) + 1,
      b: (i * 5 + s) % 4,
    }))
  )
  const nodes = [prod(readA, sum(readB, 2))] as NumTagFree[]
  const parent = pruned(nodes, candidates)
  const score = scoreBy(parent.lin.w)

  const children = splitSubwork(parent).map((w) => w.candidates)
  const slot = splitSlot(parent.candidates, children[0])
  const chunks = children.map((child) => child[slot])
  expect(children.length).toBeGreaterThan(1)
  expect(
    chunks
      .flat()
      .map((c) => c.id)
      .sort()
  ).toEqual(parent.candidates[slot].map((c) => c.id).sort())
  const back = Math.min(...chunks.at(-1)!.map(score))
  const others = Math.max(...chunks.slice(0, -1).flat().map(score))
  expect(back).toBeGreaterThanOrEqual(others)
  expect(back).toBeGreaterThan(Math.min(...chunks.flat().map(score)))
})

describe('selector split', () => {
  // `s` is 0 or 1 in slots 0 and 1, and 0 (or missing) in slot 2
  const candidates = [...Array(3)].map((_, s) =>
    [...Array(6)].map((_, i) => {
      const c: Candidate = { id: s * 100 + i, a: (i * 7 + s * 3) % 5 }
      if (s < 2) c['s'] = i % 2
      else if (i % 2) c['s'] = 0
      return c
    })
  )
  // `s` sums to [0, 2], so the step at 1 is undecided
  const nodes = [sum(readA, cmpGE(readS, 1, 100, 0))] as NumTagFree[]
  const parent = pruned(nodes, candidates)
  const children = splitSubwork(parent).map((w) => w.candidates)
  const { w } = parent.lin
  const best = (child: Candidate[][]) =>
    child.reduce((acu, cnds) => acu + Math.max(...cnds.map(scoreBy(w))), 0)

  test('partition', () => {
    expect(children.flatMap(builds).sort()).toEqual(
      builds(parent.candidates).sort()
    )
  })
  test('constant in every slot', () => {
    for (const child of children)
      for (const cnds of child)
        expect(new Set(cnds.map((c) => c['s'] ?? 0)).size).toEqual(1)
  })
  test('whole slot', () => {
    expect(children.length).toEqual(4) // 2 ** 2
    for (const child of children) expect(child[2]).toBe(parent.candidates[2])
  })
  test('best at the back', () => {
    const back = best(children.at(-1)!)
    for (const child of children)
      expect(back).toBeGreaterThanOrEqual(best(child))
    expect(back).toBeGreaterThan(best(children[0]))
  })
  test('three values', () => {
    const three = candidates.map((cnds, s) =>
      s ? cnds : cnds.map((c, i) => Object.assign({}, c, { s: i % 3 }))
    )
    const parent = pruned(nodes, three)
    const children = splitSubwork(parent).map((w) => w.candidates)
    expect(children.length).toEqual(3)
    for (const child of children) {
      expect(splitSlot(parent.candidates, child)).toEqual(0)
      expect(child.slice(1)).toEqual(parent.candidates.slice(1))
    }
  })
  test('repeatable', () => {
    const ids = () =>
      splitSubwork(parent).map((w) =>
        w.candidates.map((c) => c.map((c) => c.id))
      )
    expect(ids()).toEqual(ids())
  })
})

test('repeatable split', () => {
  const candidates = [...Array(3)].map((_, s) =>
    [...Array(8)].map((_, i) => ({ id: s * 100 + i, a: i + s, b: 8 - i }))
  )
  const nodes = [prod(readA, sum(readB, 2))] as NumTagFree[]
  const parent = pruned(nodes, candidates)
  const ids = () =>
    splitSubwork(parent).map((w) => w.candidates.map((c) => c.map((c) => c.id)))
  expect(ids()).toEqual(ids())
})
