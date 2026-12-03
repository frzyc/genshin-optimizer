import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import { executionStr, prune } from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Work } from './common.js'
import { buildCount } from './common.js'
import { splitSubwork } from './split.js'

const cleanThreshold = 3000 // clean results if there are more results than this

export interface WorkerConfig {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  topN: number
  splitThreshold: number
}

export type Subwork = {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
}

export class Worker {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Map<Candidate['id'], Candidate>[]
  topN: number
  splitThreshold: number

  subworks: Subwork[] = []

  constructor(cfg: WorkerConfig) {
    this.nodes = cfg.nodes
    this.minimum = cfg.minimum
    this.candidates = cfg.candidates.map(
      (cnds) => new Map(cnds.map((c) => [c.id, c]))
    )
    this.topN = cfg.topN
    this.splitThreshold = cfg.splitThreshold
  }

  add(works: Work[]): void {
    const { subworks, candidates, nodes, minimum } = this
    subworks.unshift(
      ...works.map(({ ids }) => ({
        nodes,
        minimum,
        candidates: ids.map((ids, slot) =>
          ids.map((id) => candidates[slot].get(id)!)
        ),
      }))
    )
  }

  /** Remove the front subwork when holding two or more */
  steal(): Work | undefined {
    const { subworks } = this
    if (subworks.length < 2) return // keep one for `compute` to ensure progress
    const { candidates } = subworks.shift()!
    return { ids: candidates.map((cnds) => cnds.map((c) => c.id)) }
  }

  compute() {
    const subwork = this.subworks.pop()
    if (!subwork) return
    const { topN } = this
    const { nodes, minimum, candidates } = subwork
    // TODO: cache `f` or fold it into the call
    const f = compile(nodes, minimum, topN, 'q', candidates.length)
    const builds = f(candidates, this.minimum[0])
    if (builds.length === topN) this.setOptThreshold(builds[topN - 1].value)
    return { computed: buildCount(candidates), builds }
  }

  setOptThreshold(threshold: number): void {
    this.minimum[0] = Math.max(this.minimum[0], threshold)
  }

  /** Ensure the last subwork has at most `splitThreshold` builds */
  spreadSubworks(): number {
    const { subworks } = this
    let skipped = 0
    while (subworks.length) {
      const { nodes, minimum, candidates } = subworks.pop()!
      minimum[0] = this.minimum[0] // in case the threshold was updated
      const pruned = prune(nodes, candidates, 'q', minimum, this.topN)
      const count = buildCount(pruned.candidates)
      skipped += buildCount(candidates) - count

      if (!count) continue // some slot is empty
      if (count <= this.splitThreshold) {
        subworks.push(pruned)
        break
      }
      subworks.push(...splitSubwork(pruned))
    }
    return skipped
  }
}

export type Command = InitMsg | ConfigMsg | AddWorkMsg | ReqWorkMsg
export type Response = AddWorkMsg | ProgressMsg | ErrMsg

/** initialize the worker for a specific optimization problem */
export type InitMsg = { ty: 'init' } & WorkerConfig
/** update opt target threshold */
export type ConfigMsg = { ty: 'config'; threshold: number }
/** submitting works */
export type AddWorkMsg = { ty: 'add'; works: Work[] }
/** requesting the front subwork of a worker holding two or more */
export type ReqWorkMsg = { ty: 'work?' }
/** progress report */
export type ProgressMsg = {
  ty: 'progress'
  computed: number
  builds: BuildResult[]
  skipped: number
  depth: number // # of subworks held after the spread
}
/** error message */
export type ErrMsg = { ty: 'err'; msg: string }

/**
 * Handle every `Command` over one `Worker`; `next` asks for one later call of
 * `step`, as a separate task
 */
export function createWorkerHandle(
  post: (res: Response) => void,
  next: () => void
): { onMsg: (cmd: Command) => void; step: () => void } {
  let worker: Worker | undefined
  let running = false
  const none = { computed: 0, builds: [] as BuildResult[] }

  const report = (res = none) => {
    const skipped = worker!.spreadSubworks()
    const depth = worker!.subworks.length
    post({ ty: 'progress', ...res, skipped, depth })
    if ((running = !!depth)) next()
  }
  const guard = (f: () => void) => {
    try {
      f()
    } catch (error) {
      post({ ty: 'err', msg: `${error}` })
    }
  }

  function handle(msg: Command) {
    switch (msg.ty) {
      case 'init':
        if (worker) throw new Error('already initialized')
        worker = new Worker(msg)
        return
      case 'config':
        worker!.setOptThreshold(msg.threshold)
        return
      case 'work?': {
        const w = worker!.steal()
        if (w) post({ ty: 'add', works: [w] })
        return
      }
      case 'add':
        worker!.add(msg.works)
        if (!running) report()
        return
    }
  }

  return {
    onMsg: (cmd) => guard(() => handle(cmd)),
    step: () => guard(() => report(worker!.compute())),
  }
}

function compile(
  nodes: NumTagFree[],
  minimum: number[],
  topN: number,
  dynTagCat: string,
  slotCount: number
): (candidates: Candidate[][], m0: number) => BuildResult[] {
  const slotIds = [...new Array(slotCount)].map((_, i) => i)
  const cnds = slotIds.map((i) => `cnds${i}`) // cnds0, cnds1, ..
  const cs = slotIds.map((i) => `c${i}`) // c0, c1, ..

  const keys = new Map<string, number>()
  const { str, names } = executionStr(nodes, 'x', ({ tag }) => {
    const key = `${tag[dynTagCat]}`
    if (!keys.has(key)) keys.set(key, keys.size)
    return `p${slotCount}_${keys.get(key)}`
  })
  const psums = cs.map((c, i) =>
    [...keys].map(
      ([key, j]) => `const p${i + 1}_${j}=p${i}_${j}+(${c}['${key}']??0);`
    )
  )
  const nodeNames = nodes.map((n) => names.get(n)!)
  const constraints = minimum.map((m, i) => !!i && `${m}>${nodeNames[i]}`) // exclude opt threshold
  const ids = cs.map((c) => `${c}['id']`)

  const lenCheck = `if(${cleanThreshold}<out.length){
  out.sort((a,b)=>b.value-a.value).splice(${topN})
  m=out[${topN - 1}].value
}`
  const zeros = [...keys.values()].map((j) => `const p0_${j}=0;`)
  const forEachO = slotIds.map(
    (i) => `for(const ${cs[i]} of ${cnds[i]}){${psums[i].join('')}`
  )
  const forEachC = slotIds.map((i) => (i === 1 ? `}${lenCheck}` : '}'))
  const body = `'use strict';
const[${cnds}]=candidates,out=[]
${zeros.join('')}
${forEachO.join('')}
  const ${str}
  if(${constraints.join('||')})continue
  if(m>${names.get(nodes[0])})continue
  out.push({ids:[${ids}],value:${names.get(nodes[0])}})
${forEachC.join('')}
out.sort((a,b)=>b.value-a.value).splice(${topN})
return out`
  return new Function('candidates', 'm', body) as any
}
