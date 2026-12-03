import type { NumTagFree, PruneResult } from '@genshin-optimizer/pando/engine'
import { traverse } from '@genshin-optimizer/pando/engine'
import type { Candidate } from './common.js'
import type { Subwork } from './worker.js'

type PR = PruneResult<NumTagFree['op'], string | number>

/** split the pruned `subwork` into smaller subworks */
export function splitSubwork(subwork: PR): Subwork[] {
  const { nodes, minimum } = subwork
  return splitCandidates(subwork).map((candidates) => {
    return { nodes, candidates, minimum }
  })
}

function splitCandidates(subwork: PR): Candidate[][][] {
  const { nodes, candidates, cndRanges, monotonicities, lin } = subwork
  // Keys to split by value: selectors of each `thres` left in `nodes`, which
  // prune folds once a split decides it, then incomp keys
  const keys: string[] = []
  traverse(nodes, (n, visit) => {
    n.x.forEach(visit)
    n.br.forEach(visit)
    if (n.op === 'thres' && n.br[0].op === 'read') keys.push(n.br[0].tag['q']!)
  })

  // Split every slot on the selector of at most two values in each slot with
  // the widest range under `lin`
  const { w } = lin
  const width = (k: string) =>
    Math.abs(w[k] ?? 0) *
    cndRanges.reduce((acu, r) => acu + (r[k] ? r[k].max - r[k].min : 0), 0)
  const eligible = keys.filter((k) => {
    const counts = candidates.map((cnds) => group(cnds, k).length)
    return counts.every((len) => len <= 2) && counts.some((len) => len > 1)
  })
  const key = eligible.reduce(
    (acu, k) => (width(k) > width(acu) ? k : acu),
    eligible[0]
  )
  if (key !== undefined) return splitEvery(candidates, key, w)

  for (const [k, m] of monotonicities) if (!m.inc && !m.dec) keys.push(k)
  if (keys.length) {
    for (let i = 0, len = cndRanges.length; i < len; i++) {
      const ranges = cndRanges[i]
      const s = keys.find((s) => ranges[s] && ranges[s].min !== ranges[s].max)
      if (s === undefined) continue
      // Split by the first axis by values of key `s`
      return group(candidates[i], s)
        .sort((a, b) => b.length - a.length) // smaller groups at the back
        .map((cnds) => withSlot(cnds, i, candidates))
    }
  }
  return splitMonotone(candidates, lin)
}

/** Split each slot by the values of `key`, best builds under `w` at the back */
function splitEvery(
  candidates: Candidate[][],
  key: string,
  w: PR['lin']['w']
): Candidate[][][] {
  let children = [candidates]
  candidates.forEach((cnds, i) => {
    const groups = group(cnds, key)
    if (groups.length > 1)
      children = children.flatMap((child) =>
        groups.map((cnds) => withSlot(cnds, i, child))
      )
  })
  const top = (cnds: Candidate[]) =>
    cnds.reduce(
      (acu, c) => Math.max(acu, score(c, w)),
      Number.NEGATIVE_INFINITY
    )
  const best = (child: Candidate[][]) =>
    child.reduce((acu, cnds) => acu + top(cnds), 0)
  return children
    .map((child) => [child, best(child)] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([child]) => child)
}

function splitMonotone(
  candidates: Candidate[][],
  lin: PR['lin']
): Candidate[][][] {
  const { w } = lin
  const slot = candidates.reduce(
    (best, cnds, i, arr) => (arr[best].length < cnds.length ? i : best),
    0
  )
  const vals = candidates[slot].map((c) => [c, score(c, w)] as const)
  vals.sort((a, b) => a[1] - b[1]) // larger vals at the back
  // Split the slot (roughly) into four equal slots
  const chunkLen = Math.ceil(vals.length / 4)
  const chunks: Candidate[][][] = []
  for (let i = 0; i < vals.length; i += chunkLen) {
    const chunk = vals.slice(i, i + chunkLen).map(([c]) => c)
    chunks.push(withSlot(chunk, slot, candidates))
  }
  return chunks
}

function withSlot(
  cnds: Candidate[],
  slot: number,
  candidates: Candidate[][]
): Candidate[][] {
  candidates = [...candidates]
  candidates[slot] = cnds
  return candidates
}

/** Candidates of `cnds` grouped by the value of `key` */
function group(cnds: Candidate[], key: string): Candidate[][] {
  const groups = new Map<number, Candidate[]>()
  for (const c of cnds) {
    const v = c[key] ?? 0
    const old = groups.get(v)
    if (old) old.push(c)
    else groups.set(v, [c])
  }
  return [...groups.values()]
}

/** `sum(w[k] * c[k])` */
function score(c: Candidate, w: PR['lin']['w']): number {
  return Object.entries(w).reduce((acu, [k, v]) => acu + v * (c[k] ?? 0), 0)
}
