import { clamp } from '@genshin-optimizer/common/util'
import type { ArtCharDatabase } from '@genshin-optimizer/gi/db'
import { validateArtifact } from '@genshin-optimizer/gi/db'
import type { IArtifact, ISubstat } from '@genshin-optimizer/gi/good'

type ResetMessage = { type: 'reset' }
type SubstatMessage = { type: 'substat'; index: number; substat: ISubstat }
type UnactivatedSubstatMessage = {
  type: 'unactivatedSubstat'
  index: number
  substat: ISubstat
}
type OverwriteMessage = { type: 'overwrite'; artifact: IArtifact }
type UpdateMessage = { type: 'update'; artifact: Partial<IArtifact> }
type InitialValueMessage = {
  type: 'initialValue'
  index: number
  value: number | undefined
}
export type ArtifactReducerMessage =
  | ResetMessage
  | SubstatMessage
  | OverwriteMessage
  | UpdateMessage
  | UnactivatedSubstatMessage
  | InitialValueMessage

export function mergeScannedInitialValues(
  scanned: IArtifact,
  artifacts: Pick<ArtCharDatabase['arts'], 'findDups'>,
  artifactIdToEdit?: string
): IArtifact {
  const editingId =
    artifactIdToEdit && artifactIdToEdit !== 'new'
      ? artifactIdToEdit
      : undefined
  const { duplicated, upgraded } = artifacts.findDups(
    scanned,
    editingId ? [editingId] : undefined
  )
  const match = duplicated[0] ?? upgraded[0]
  if (!match) return scanned

  const previousSubstats = [
    ...match.substats,
    ...(match.unactivatedSubstats ?? []),
  ]
  const mergeSubstat = (substat: ISubstat): ISubstat => {
    if (!substat.key || substat.initialValue !== undefined) return substat
    const initialValue = previousSubstats.find(
      (previous) => previous.key === substat.key
    )?.initialValue
    return initialValue === undefined ? substat : { ...substat, initialValue }
  }
  return {
    ...scanned,
    substats: scanned.substats.map(mergeSubstat),
    unactivatedSubstats: scanned.unactivatedSubstats?.map(mergeSubstat),
  }
}

function activeSubstatCount(artifact: IArtifact): number {
  return artifact.substats.filter(({ key }) => key).length
}

function upgradeRollCount(level: number): number {
  return Math.floor(level / 4)
}

export function artifactReducer(
  state: IArtifact | undefined,
  action: ArtifactReducerMessage
): IArtifact | undefined {
  const prev = state && {
    activeSubstatCount: activeSubstatCount(state),
    startingRolls:
      state.totalRolls === undefined
        ? undefined // don't assume totalRolls if it is undefined
        : state.totalRolls - upgradeRollCount(state.level),
  }
  const handle = () => {
    switch (action.type) {
      case 'reset':
        return undefined
      case 'substat': {
        const { index, substat } = action
        const substats = [...state!.substats]
        const unactivated = state!.unactivatedSubstats?.[0]
        const previous =
          index === 3 && unactivated ? unactivated : substats[index]
        const edited =
          substat.key &&
          substat.key === previous.key &&
          substat.initialValue === undefined &&
          previous.initialValue !== undefined
            ? { ...substat, initialValue: previous.initialValue }
            : substat
        const oldIndex = substat.key
          ? substats.findIndex((current) => current.key === substat.key)
          : -1
        let unactivatedSubstats = state!.unactivatedSubstats

        if (index === 3 && unactivated) {
          // Unchecking transfers the fourth line back to the active array.
          substats[index] = edited
          unactivatedSubstats = undefined
        } else if (oldIndex !== -1 && oldIndex !== index) {
          ;[substats[index], substats[oldIndex]] = [
            substats[oldIndex],
            substats[index],
          ]
        } else if (substat.key && unactivated?.key === substat.key) {
          unactivatedSubstats = [substats[index]]
          substats[index] = unactivated
        } else {
          substats[index] = edited
        }
        return { ...state!, substats, unactivatedSubstats }
      }
      case 'unactivatedSubstat': {
        if (!state || action.index !== 3) return state

        const { substat } = action
        const substats = [...state.substats]
        const previous = state.unactivatedSubstats?.[0] ?? substats[3]
        const oldIndex = substat.key
          ? substats.findIndex((current) => current.key === substat.key)
          : -1
        let unactivated: ISubstat
        if (oldIndex !== -1 && oldIndex !== 3) {
          unactivated = substats[oldIndex]
          substats[oldIndex] = previous
        } else {
          unactivated =
            substat.key &&
            substat.key === previous.key &&
            substat.initialValue === undefined &&
            previous.initialValue !== undefined
              ? { ...substat, initialValue: previous.initialValue }
              : substat
        }
        substats[3] = { key: '', value: 0 }
        return { ...state, substats, unactivatedSubstats: [unactivated] }
      }
      case 'initialValue': {
        const { index, value } = action
        const unactivated = index === 3 && state!.unactivatedSubstats?.length
        const substats = unactivated
          ? [...state!.unactivatedSubstats!]
          : [...state!.substats]
        const targetIndex = unactivated ? 0 : index
        const substat = substats[targetIndex]
        substats[targetIndex] =
          value === undefined
            ? { key: substat.key, value: substat.value }
            : { ...substat, initialValue: value }
        return unactivated
          ? { ...state!, unactivatedSubstats: substats }
          : { ...state!, substats }
      }
      case 'overwrite':
        return action.artifact
      case 'update': {
        const updated = { ...state!, ...action.artifact }
        if (action.artifact.mainStatKey && updated.unactivatedSubstats) {
          updated.unactivatedSubstats = updated.unactivatedSubstats.map(
            (substat) =>
              substat.key === action.artifact.mainStatKey
                ? { key: '', value: 0 }
                : substat
          )
        }
        return updated
      }
    }
  }
  const art = handle()
  if (!art) return art
  // If totalRolls is known and the artifact is updated, update totalRolls
  if (prev && prev.startingRolls !== undefined && action.type !== 'overwrite') {
    // Once level 4 unlocks the fourth line, its roll is already accounted for
    // by the level. Entering that line must not add another starting roll.
    const activeDelta =
      state!.level < 4 &&
      art.level < 4 &&
      (action.type === 'substat' ||
        action.type === 'unactivatedSubstat' ||
        action.type === 'update')
        ? activeSubstatCount(art) - prev.activeSubstatCount
        : 0
    art.totalRolls = clamp(
      prev.startingRolls + activeDelta + upgradeRollCount(art.level),
      0,
      9
    )
  }
  return validateArtifact(art, true)
}
