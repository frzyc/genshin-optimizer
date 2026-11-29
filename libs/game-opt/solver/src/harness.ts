import { mulberry32, random } from '@genshin-optimizer/pando/engine'
import type { BuildResult } from './common.js'
import type { Progress, SolverConfig, WorkerLike } from './solver.js'
import { Solver } from './solver.js'
import type { Command, Response } from './worker.js'
import { createWorkerHandle } from './worker.js'

type InProcessWorker = {
  obj: WorkerLike
  onMsg: (cmd: Command) => void
  step: () => void
  toWorker: Stamped<Command>[]
  toSolver: Stamped<Response>[]
  pendingStep: boolean // whether `next` asked for a step
  stepAt: number // virtual time at which the pending step resumes
  resumedAt: number // wall time at which the worker last resumed
  clock: number // virtual clock
  holding: boolean // whether the worker holds a subwork
  terminated: boolean // whether `terminate` was called
}
type Stamped<T> = { at: number; msg: T }

/** Run `cfg` on in-process workers, interleaving queues by mulberry32(seed) */
export function runHarness<ID extends string | number>(
  cfg: SolverConfig<ID>,
  seed: number
): {
  builds: BuildResult<ID>[]
  finalizeCount: number
  progress: Progress
  maxDepth: number
  undeliveredWork: boolean // some work was held or in transit at finalize
} {
  const rng = mulberry32(seed)
  random.next = mulberry32(seed) // repeat the linear bounds of a seed
  const workers: InProcessWorker[] = []
  let maxDepth = 0
  let solverAt = 0 // virtual time of the message the Solver is handling

  cfg.createWorker = () => {
    const w: InProcessWorker = {
      obj: {
        postMessage: (msg) => {
          if (!w.terminated) w.toWorker.push({ at: solverAt, msg })
        },
        onmessage: null,
        terminate: () => {
          w.terminated = true
          w.toWorker.length = w.toSolver.length = 0
          w.pendingStep = false
        },
      },
      onMsg: () => {},
      step: () => {},
      toWorker: [],
      toSolver: [],
      pendingStep: false,
      stepAt: 0,
      resumedAt: 0,
      clock: 0,
      holding: false,
      terminated: false,
    }
    const handle = createWorkerHandle(
      (res) => {
        if (res.ty === 'progress') {
          maxDepth = Math.max(maxDepth, res.depth)
          w.holding = res.depth > 0
          // a step ends with its report, then calls `next` or stops
          w.clock += performance.now() - w.resumedAt
        }
        w.toSolver.push({ at: w.clock, msg: res })
      },
      () => {
        w.pendingStep = true
        w.stepAt = w.clock
      }
    )
    w.onMsg = handle.onMsg
    w.step = handle.step
    workers.push(w)
    return w.obj
  }

  const solver = new Solver(cfg)
  let finalizeCount = 0
  let undeliveredWork = false
  const carries = ({ msg }: Stamped<Command | Response>) =>
    msg.ty === 'add' && msg.works.length > 0
  const resolve = solver.resolve
  solver.resolve = (result) => {
    finalizeCount += 1
    undeliveredWork ||= workers.some(
      (w) => w.holding || w.toWorker.some(carries) || w.toSolver.some(carries)
    )
    // the Solver's `stop` runs one microtask later, before any next message
    for (const w of workers) w.obj.terminate()
    resolve(result)
  }

  for (;;) {
    const choices: { at: number; deliver: () => void }[] = []
    for (const w of workers) {
      const toWorker = w.toWorker[0]
      if (toWorker)
        choices.push({
          at: toWorker.at,
          deliver: () => {
            w.toWorker.shift()
            w.clock = Math.max(w.clock, toWorker.at)
            if (carries(toWorker)) w.holding = true
            w.resumedAt = performance.now()
            w.onMsg(structuredClone(toWorker.msg))
          },
        })
      const toSolver = w.toSolver[0]
      if (toSolver)
        choices.push({
          at: toSolver.at,
          deliver: () => {
            w.toSolver.shift()
            solverAt = toSolver.at
            const data = structuredClone(toSolver.msg)
            w.obj.onmessage?.(new MessageEvent('message', { data }))
          },
        })
      if (w.pendingStep)
        choices.push({
          at: w.stepAt,
          deliver: () => {
            w.pendingStep = false
            w.resumedAt = performance.now()
            w.step()
          },
        })
    }
    if (!choices.length) break
    choices[Math.floor(rng() * choices.length)].deliver()
  }

  return {
    builds: finalizeCount > 0 ? solver.builds : [],
    finalizeCount,
    progress: solver.progress,
    maxDepth,
    undeliveredWork,
  }
}
