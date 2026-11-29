import type {
  Monotonicity,
  NumTagFree,
  PruneResult,
} from '@genshin-optimizer/pando/engine'
import type { Candidate } from './common.js'
import type { Subwork } from './worker.js'

type PR = PruneResult<NumTagFree['op'], string | number>

/** split the pruned `subwork` into smaller subworks */
export function splitSubwork(subwork: PR): Subwork[] {
  const { nodes, minimum, candidates, cndRanges, monotonicities } = subwork
  return splitCandidates(candidates, cndRanges, monotonicities).map(
    (candidates) => ({ nodes, candidates, minimum })
  )
}

function splitCandidates(
  candidates: Candidate[][],
  cndRanges: PR['cndRanges'],
  monotonicities: PR['monotonicities']
): Candidate[][][] {
  const incomp: string[] = []
  for (const [k, m] of monotonicities) if (!m.inc && !m.dec) incomp.push(k)
  if (incomp.length) {
    for (let i = 0, len = cndRanges.length; i < len; i++) {
      const ranges = cndRanges[i]
      const s = incomp.find((s) => ranges[s] && ranges[s].min !== ranges[s].max)
      if (s === undefined) continue

      const groups = new Map<any, Candidate[]>()
      for (const c of candidates[i]) {
        const old = groups.get(c[s])
        if (old) old.push(c)
        else groups.set(c[s], [c])
      }
      // Split by the first axis by values of incomp `s`
      return [...groups.values()]
        .sort((a, b) => b.length - a.length) // smaller groups at the back
        .map((cnds) => withSlot(cnds, i, candidates))
    }
  }
  return splitMonotone(candidates, monotonicities)
}

function splitMonotone(
  candidates: Candidate[][],
  monotonicities: Map<string, Monotonicity>
): Candidate[][][] {
  // TODO: this weight favors values with large magnitudes
  const weights = new Map<string, number>()
  for (const [k, { inc, dec }] of monotonicities)
    if (inc) weights.set(k, Math.random())
    else if (dec) weights.set(k, -Math.random())
  const slot = candidates.reduce(
    (best, cnds, i, arr) => (arr[best].length < cnds.length ? i : best),
    0
  )
  const vals = candidates[slot].map((c) => {
    const val = Object.entries(c).reduce(
      (s, [k, v]) => (typeof v === 'number' ? s + v * weights.get(k)! : s),
      0
    )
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
