import type { Candidate as BaseCnd } from '@genshin-optimizer/pando/engine'

export type Candidate = BaseCnd<string | number>
export type BuildResult<ID = Candidate['id']> = { value: number; ids: ID[] }
export interface Work {
  ids: Candidate['id'][][] // possible ids for each slot
}

export function buildCount<V>(candidates: V[][]): number {
  return candidates.reduce((num, cnds) => num * cnds.length, 1)
}
