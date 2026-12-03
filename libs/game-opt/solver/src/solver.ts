import type { Candidate, NumTagFree } from '@genshin-optimizer/pando/engine'
import { prune } from '@genshin-optimizer/pando/engine'
import type { BuildResult, Work } from './common.js'
import { buildCount } from './common.js'
import type { Command, Response } from './worker.js'

const reportInterval = 50 // (minimum) progress report interval for solver, in ms

export interface Progress {
  computed: number // # of builds computed
  skipped: number // # of builds not computed e.g. via pruning
  remaining: number // # of uncomputed and unskipped builds
  total: number // # of total builds
}

export interface SolverConfig<ID> {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate<ID>[][]
  topN: number
  numWorkers: number
  setProgress: (_: Progress) => void
  /** The list of ids in each group, default to [<all ids>].
   * Only groups in this list will be tested. Groups must allow disjoint sets
   * of builds (ids may overlap); builds are not deduplicated. */
  filter?: Set<ID>[]
  /** Builds above which a worker splits a subwork, default to 125_000 */
  splitThreshold?: number
  /** Creates one worker, default to a Web Worker running `workerHandle.ts` */
  createWorker?: () => WorkerLike
}

export interface WorkerLike {
  postMessage(cmd: Command): void
  onmessage: ((ev: MessageEvent<Response>) => void) | null
  /** Stop the worker; no message is delivered after this call */
  terminate(): void
}

type IdleWorkers = { ty: 'idle'; workers: Set<WorkerLike>; works?: never }
type ExcessWorks = { ty: 'work'; workers?: never; works: Work[] }

export class Solver<ID extends string | number> {
  topN: number
  optThreshold: number

  workers: WorkerLike[]
  builds: BuildResult<ID>[] = []
  state: IdleWorkers | ExcessWorks
  progress: Progress = {
    computed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }

  results: Promise<BuildResult<ID>[]>
  nextReport = Date.now()
  report: () => void
  resolve!: (result: BuildResult<ID>[]) => void
  terminate!: (reason: any) => void

  constructor(cfg: SolverConfig<ID>) {
    const { progress } = this
    const { topN, numWorkers, setProgress } = cfg
    const splitThreshold = cfg.splitThreshold ?? 125_000
    if (!(splitThreshold >= 1))
      throw new Error('splitThreshold must be at least 1')
    if (numWorkers < 1) throw new Error('solver needs at least one worker')
    const createWorker: () => WorkerLike =
      cfg.createWorker ??
      (() =>
        new Worker(new URL('./workerHandle.ts', import.meta.url), {
          type: 'module',
        }))
    const workers = [...Array(numWorkers)].map(() => createWorker())

    // dominance holds only among builds of one group
    const rootTopN = cfg.filter ? Number.POSITIVE_INFINITY : topN
    cfg.filter ??= [new Set(cfg.candidates.flatMap((c) => c.map((c) => c.id)))]
    const unprunedCounts = cfg.filter.map((allowed) =>
      buildCount(cfg.candidates.map((c) => c.filter((c) => allowed.has(c.id))))
    )

    const pruned = prune(cfg.nodes, cfg.candidates, 'q', cfg.minimum, rootTopN)
    const { nodes, minimum, candidates } = pruned
    const allIds = candidates.map((slot) => slot.map((c) => c.id))
    const works = cfg.filter.map((allowed): Work => {
      return { ids: allIds.map((ids) => ids.filter((id) => allowed.has(id))) }
    })

    progress.total = unprunedCounts.reduce((c, w) => c + w, 0)
    progress.remaining = works.reduce((c, w) => c + buildCount(w.ids), 0)
    progress.skipped = progress.total - progress.remaining

    this.topN = topN
    this.optThreshold = minimum[0]
    this.workers = workers
    this.state = { ty: 'work', works }
    this.report = () => setProgress({ ...progress })
    this.results = new Promise((res, rej) => {
      this.resolve = (result) => (this.report(), res(result))
      this.terminate = rej
    })
    const stop = () => workers.forEach((w) => w.terminate())
    this.results.then(stop, stop)

    for (const worker of workers) {
      worker.onmessage = ({ data }) => {
        try {
          this.onWorkerMsg(data, worker)
        } catch (e) {
          this.terminate(e)
        }
      }
      postMsg(worker, {
        ty: 'init',
        nodes,
        minimum,
        candidates,
        topN,
        splitThreshold,
      })
    }
    for (const worker of workers) this.idle(worker)
  }

  /** A worker sent works */
  distribute(works: Work[]) {
    const { state } = this
    this.state = { ty: 'work', works: [...(state.works ?? []), ...works] }
    state.workers?.forEach((w) => this.idle(w))
  }

  /** A worker reported an empty queue */
  idle(worker: WorkerLike) {
    const { state, workers } = this
    const work = state.works?.pop()
    if (work) return postMsg(worker, { ty: 'add', works: [work] })
    if (state.ty === 'idle') state.workers.add(worker)
    else {
      this.state = { ty: 'idle', workers: new Set([worker]) }
      workers.forEach((w) => postMsg(w, { ty: 'work?' }))
    }

    if (this.state.workers!.size === workers.length) this.resolve(this.builds)
  }

  onWorkerMsg(msg: Response, worker: WorkerLike) {
    switch (msg.ty) {
      case 'progress': {
        const { progress: p, topN } = this
        p.computed += msg.computed
        p.skipped += msg.skipped
        p.remaining = Math.max(0, p.total - p.computed - p.skipped)
        this.builds.push(...(msg.builds as BuildResult<ID>[]))
        this.builds.sort((a, b) => b.value - a.value)
        this.builds = this.builds.slice(0, this.topN)

        const threshold = this.builds[topN - 1]?.value
        if (threshold > this.optThreshold) {
          this.optThreshold = threshold
          this.workers.forEach((w) => postMsg(w, { ty: 'config', threshold }))
        }
        if (msg.depth === 0) this.idle(worker)

        const now = Date.now()
        if (this.nextReport <= now) {
          this.nextReport = now + reportInterval
          this.report()
        }
        break
      }
      case 'add':
        this.distribute(msg.works)
        break
      case 'err':
        this.terminate(`${msg.msg} (Worker Error)`)
    }
  }
}

function postMsg(worker: WorkerLike, msg: Command) {
  worker.postMessage(msg)
}
