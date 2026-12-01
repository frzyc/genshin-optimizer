import { prod, read, sum } from '@genshin-optimizer/pando/engine'
import { runHarness } from './harness.js'
import type { Progress, SolverConfig } from './solver.js'

type Cnd = { id: string; a: number; b: number }

const topN = 3
const seeds = [...Array(20)].map((_, i) => i + 1)

function cands(slots: number, n: number): Cnd[][] {
  return [...Array(slots)].map((_, s) =>
    [...Array(n)].map((_, i) => ({
      id: `s${s}c${i}`,
      a: ((i * 7 + s * 3) % 5) + 1,
      b: (i * 5 + s) % 4,
    }))
  )
}

function makeCfg(
  candidates: Cnd[][],
  numWorkers: number,
  splitThreshold: number,
  extra: Partial<SolverConfig<string>> = {}
): SolverConfig<string> {
  const readA = read({ q: 'a' }, 'sum')
  const readB = read({ q: 'b' }, 'sum')
  return {
    nodes: [prod(readA, sum(readB, 2)), readA],
    minimum: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    candidates: candidates as unknown as SolverConfig<string>['candidates'],
    topN,
    numWorkers,
    splitThreshold,
    setProgress: () => {},
    ...extra,
  }
}

/** The best `topN` values over every build, by enumeration */
function enumerate(cfg: SolverConfig<string>): number[] {
  const candidates = cfg.candidates as unknown as Cnd[][]
  const filter = cfg.filter ?? [
    new Set(candidates.flatMap((slot) => slot.map((c) => c.id))),
  ]
  const values: number[] = []
  const visit = (slot: number, build: Cnd[]) => {
    if (slot === candidates.length) {
      if (!filter.some((g) => build.every((c) => g.has(c.id)))) return
      const sumA = build.reduce((s, c) => s + c.a, 0)
      const sumB = build.reduce((s, c) => s + c.b, 0)
      if (sumA < cfg.minimum[1]) return
      values.push(sumA * (sumB + 2))
      return
    }
    for (const c of candidates[slot]) visit(slot + 1, [...build, c])
  }
  visit(0, [])
  return values.sort((a, b) => b - a).slice(0, topN)
}

function check(
  mkCfg: () => SolverConfig<string>,
  expectBuilds?: number[],
  minDepth = 0
) {
  for (const seed of seeds) {
    const oracle = enumerate(mkCfg())
    const res = runHarness(mkCfg(), seed)
    expect(res.finalizeCount).toEqual(1)
    expect(res.builds.map((b) => b.value)).toEqual(oracle)
    if (expectBuilds)
      expect(res.builds.map((b) => b.value)).toEqual(expectBuilds)
    expect(res.progress.computed + res.progress.skipped).toEqual(
      res.progress.total
    )
    expect(res.undeliveredWork).toEqual(false)
    expect(res.maxDepth).toBeGreaterThanOrEqual(minDepth)
  }
}

test('one worker', () => check(() => makeCfg(cands(4, 4), 1, 8)))

test('more workers than builds', () => check(() => makeCfg(cands(3, 2), 16, 2)))

test('a work of at most splitThreshold builds', () =>
  check(() => makeCfg(cands(3, 3), 2, 27)))

test('every build fails', () =>
  check(
    () =>
      makeCfg(cands(4, 4), 3, 8, { minimum: [Number.NEGATIVE_INFINITY, 1e9] }),
    []
  ))

test('several filter groups', () =>
  check(() => {
    const candidates = cands(4, 4)
    const filter = [0, 1, 2].map(
      (g) =>
        new Set(
          candidates.flatMap((slot, s) =>
            slot.filter((_, i) => s > 0 || i % 3 === g).map((c) => c.id)
          )
        )
    )
    return makeCfg(candidates, 3, 8, { filter })
  }))

test('splits deep', () => check(() => makeCfg(cands(5, 6), 2, 4), undefined, 8))

test('progress reports are throttled and end complete', () => {
  // one group per build of the first three slots: 512 groups of 8 builds
  const candidates = cands(4, 8)
  const slot3 = candidates[3].map((c) => c.id)
  const filter = candidates[0].flatMap((c0) =>
    candidates[1].flatMap((c1) =>
      candidates[2].map((c2) => new Set([c0.id, c1.id, c2.id, ...slot3]))
    )
  )
  for (const seed of seeds.slice(0, 3)) {
    const reports: Progress[] = []
    const cfg = makeCfg(candidates, 4, 125_000, {
      filter,
      setProgress: (p) => reports.push(p),
    })
    const start = Date.now()
    const res = runHarness(cfg, seed)
    const elapsed = Date.now() - start
    expect(res.finalizeCount).toEqual(1)
    // one per 50 ms interval, plus the first and the final
    expect(reports.length).toBeLessThanOrEqual(elapsed / 50 + 3)
    const last = reports[reports.length - 1]
    expect(last).toEqual(res.progress)
    expect(last.computed + last.skipped).toEqual(last.total)
  }
})

test('repeatable run', () => {
  const computed = () =>
    runHarness(makeCfg(cands(4, 8), 1, 8), 1).progress.computed
  expect(computed()).toEqual(computed())
})
