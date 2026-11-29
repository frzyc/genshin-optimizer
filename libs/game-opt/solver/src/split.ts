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
  for (const [k, m] of monotonicities) if (!m.inc && !m.dec) keys.push(k)
  if (keys.length) {
    for (let i = 0, len = cndRanges.length; i < len; i++) {
      const ranges = cndRanges[i]
      const s = keys.find((s) => ranges[s] && ranges[s].min !== ranges[s].max)
      if (s === undefined) continue

      const groups = new Map<any, Candidate[]>()
      for (const c of candidates[i]) {
        const old = groups.get(c[s])
        if (old) old.push(c)
        else groups.set(c[s], [c])
      }
      // Split by the first axis by values of key `s`
      return [...groups.values()]
        .sort((a, b) => b.length - a.length) // smaller groups at the back
        .map((cnds) => withSlot(cnds, i, candidates))
    }
  }
  return splitMonotone(candidates, lin)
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
  const vals = candidates[slot].map((c) => {
    let val = 0
    for (const k in w) val += w[k] * (c[k] ?? 0)
    return [c, val] as const
  })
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
