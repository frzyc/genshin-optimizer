import { constant } from '@genshin-optimizer/gi/wr'
import { GOSolver } from './GOSolver.js'

function setup() {
  const status = {
    tested: 0,
    failed: 0,
    skipped: 0,
    total: 0,
    testedPerSecond: 0,
    skippedPerSecond: 0,
  }
  // Deliver interim messages directly without starting browser workers.
  const solver = new GOSolver(
    {
      topN: 3,
      optimizationTarget: constant(1),
      constraints: [],
      exclusion: {},
      arts: {
        base: {},
        values: { flower: [], plume: [], sands: [], goblet: [], circlet: [] },
      },
    },
    status,
    0
  )
  const thresholds: number[] = []
  solver.broadcast = (message) => {
    if (message.command === 'threshold') thresholds.push(message.threshold)
  }
  const report = (worker: Worker, buildValues: number[]) =>
    solver.onMessage(
      { resultType: 'interim', buildValues, tested: 0, failed: 0, skipped: 0 },
      worker
    )
  return { report, thresholds }
}

describe('GOSolver threshold', () => {
  test('replaces previous scores from the same worker', () => {
    const { report, thresholds } = setup()
    const worker = {} as Worker
    report(worker, [10, 9, 8])
    report(worker, [10, 9, 8.5])
    report(worker, [10, 9, 8.7])
    expect(thresholds).toEqual([8, 8.5, 8.7])
  })

  test('keeps scores from other workers across updates', () => {
    const { report, thresholds } = setup()
    const a = {} as Worker
    const b = {} as Worker
    report(a, [10, 7])
    report(b, [9, 8])
    report(a, [10, 8.5, 7])
    expect(thresholds).toEqual([8, 8.5])
  })
})
