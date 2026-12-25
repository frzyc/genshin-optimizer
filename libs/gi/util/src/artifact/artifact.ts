import type { Unit } from '@genshin-optimizer/common/util'
import {
  clampPercent,
  getUnitStr,
  objKeyMap,
  toPercent,
} from '@genshin-optimizer/common/util'
import type {
  ArtifactRarity,
  ArtifactSetKey,
  MainStatKey,
  SubstatKey,
} from '@genshin-optimizer/gi/consts'
import {
  allArtifactRarityKeys,
  allArtifactSetKeys,
  allSubstatKeys,
  artMaxLevel,
  artSubstatRollData,
} from '@genshin-optimizer/gi/consts'
import type { IArtifact } from '@genshin-optimizer/gi/schema'
import { allStats, getArtSetStat } from '@genshin-optimizer/gi/stats'
import { getArtifactMeta } from './artifactMeta'

export function artDisplayValue(value: number, unit: Unit): string {
  switch (unit) {
    case '%':
      return (Math.round(value * 10) / 10).toFixed(1)
    default:
      return Math.round(value).toFixed(0)
  }
}

export function getSubstatValuesPercent(
  substatKey: SubstatKey,
  rarity: ArtifactRarity
) {
  return allStats.art.sub[rarity][substatKey].map((v) =>
    toPercent(v, substatKey)
  )
}

export function getSubstatRolls(
  substatKey: SubstatKey,
  substatValue: number,
  rarity: ArtifactRarity
): number[][] {
  const rollData = getSubstatValuesPercent(substatKey, rarity)
  const table = allStats.art.subRoll[rarity][substatKey]
  const lookupValue = artDisplayValue(substatValue, getUnitStr(substatKey))
  return (
    table[lookupValue as unknown as keyof typeof table]?.map((roll) =>
      roll.map((i) => rollData[i])
    ) ?? []
  )
}

// The roll table contains only one representative per roll count, which may
// not include a known initial roll. Enumerate complete sequences using the
// same float32 arithmetic as the table generator, retaining one representative
// for each initial tier and roll count.
export function getSubstatRollsByInitial(
  substatKey: SubstatKey,
  substatValue: number,
  rarity: ArtifactRarity,
  initialValue?: number
): number[][] {
  const tableRolls = getSubstatRolls(substatKey, substatValue, rarity)
  if (!tableRolls.length) return []

  const unit = getUnitStr(substatKey)
  const rawTiers = allStats.art.sub[rarity][substatKey]
  const tiers = rawTiers.map((roll) =>
    unit === '%' ? Math.fround(Math.fround(roll) * 100) : roll
  )
  const rollValues = getSubstatValuesPercent(substatKey, rarity)
  const display = (value: number) =>
    unit === '%'
      ? (Math.round(Math.fround(value * 10)) / 10).toFixed(1)
      : Math.round(value).toFixed(0)
  const target = artDisplayValue(substatValue, unit)
  const initialTarget =
    initialValue === undefined ? undefined : artDisplayValue(initialValue, unit)
  const lengths = new Set(tableRolls.map((roll) => roll.length))
  const maxRolls = Math.max(...lengths)
  const representatives = new Map<
    string,
    { rolls: number[]; fastMatch: boolean }
  >()
  const sequence: number[] = []

  const visit = (sum: number, fastSum: number, initialIndex: number) => {
    if (lengths.has(sequence.length) && display(sum) === target) {
      const id = `${initialIndex},${sequence.length}`
      const fastMatch = artDisplayValue(fastSum, unit) === target
      const previous = representatives.get(id)
      if (!previous || (fastMatch && !previous.fastMatch))
        representatives.set(id, { rolls: [...sequence], fastMatch })
    }
    if (sequence.length === maxRolls) return
    tiers.forEach((tier, i) => {
      sequence.push(rollValues[i])
      visit(Math.fround(sum + tier), fastSum + rollValues[i], initialIndex)
      sequence.pop()
    })
  }

  tiers.forEach((tier, i) => {
    const sum = Math.fround(tier)
    if (initialTarget !== undefined && display(sum) !== initialTarget) return
    sequence.push(rollValues[i])
    visit(sum, rollValues[i], i)
    sequence.pop()
  })
  return [...representatives.values()].map(({ rolls }) => rolls)
}

// Sorts substat rolls for display; keeps initial value first if it exists.
export function sortedSubstatRolls(
  rolls: readonly number[],
  hasInitialValue: boolean
): number[] {
  if (!hasInitialValue || rolls.length <= 1)
    return [...rolls].sort((a, b) => a - b)
  const [initial, ...rest] = rolls
  return [initial, ...rest.sort((a, b) => a - b)]
}

export function getSubstatSummedRolls(
  rarity: ArtifactRarity,
  key: SubstatKey
): number[] {
  return Object.keys(allStats.art.subRoll[rarity][key]).map((v) =>
    Number.parseFloat(v)
  )
}

export function getSubstatEfficiency(
  substatKey: SubstatKey | '',
  rolls: number[]
): number {
  const sum = rolls.reduce((a, b) => a + b, 0)
  const max = substatKey ? getSubstatValue(substatKey) * rolls.length : 0
  return max ? clampPercent((sum / max) * 100) : 0
}

const substatCache = new Map<string, number>()
export function getSubstatValue(
  substatKey: SubstatKey,
  rarity: ArtifactRarity = 5,
  type: 'max' | 'min' | 'mid' = 'max',
  percent = true
): number {
  const cacheKey = `${substatKey},${rarity},${type}`
  let value = substatCache.get(cacheKey)
  if (!value) {
    const substats = allStats.art.sub[rarity][substatKey]
    value =
      type === 'max'
        ? Math.max(...substats)
        : type === 'min'
          ? Math.min(...substats)
          : substats.reduce((a, b) => a + b, 0) / substats.length
    substatCache.set(cacheKey, value)
  }
  return percent ? toPercent(value, substatKey) : value
}

/**
 * Raw number from the datamine.
 * @param rarity
 * @param statKey
 * @param level
 * @returns
 */
export function getMainStatValue(
  statKey: MainStatKey,
  rarity: ArtifactRarity,
  level: number
) {
  return allStats.art.main[rarity][statKey][level]
}

/**
 * NOTE: this gives the toPercent value of the main stat
 * @param rarity
 * @param statKey
 * @returns
 */
export function getMainStatDisplayValues(
  rarity: ArtifactRarity,
  statKey: MainStatKey
): number[] {
  return allStats.art.main[rarity][statKey].map((k: number) =>
    statKey === 'eleMas' ? Math.round(k) : toPercent(k, statKey)
  )
}

export function getMainStatDisplayValue(
  key: MainStatKey,
  rarity: ArtifactRarity,
  level: number
): number {
  const val = getMainStatValue(key, rarity, level)
  return key === 'eleMas' ? Math.round(val) : toPercent(val, key)
}

export function getMainStatDisplayStr(
  key: MainStatKey,
  rarity: ArtifactRarity,
  level: number,
  showUnit = true
): string {
  return (
    artDisplayValue(
      getMainStatDisplayValue(key, rarity, level),
      getUnitStr(key)
    ) + (showUnit ? getUnitStr(key) : '')
  )
}

export function getSubstatRange(rarity: ArtifactRarity, key: SubstatKey) {
  const values = Object.keys(allStats.art.subRoll[rarity][key])
  const low = Number.parseFloat(values[0])
  const high = Number.parseFloat(values[values.length - 1])
  return { low, high }
}

export function getRollsRemaining(level: number, rarity: ArtifactRarity) {
  return Math.ceil((artMaxLevel[rarity] - level) / 4)
}

export function getTotalPossibleRolls(rarity: ArtifactRarity) {
  return (
    artSubstatRollData[rarity].high + artSubstatRollData[rarity].numUpgrades
  )
}
const maxSubstatRollEfficiency = objKeyMap(allArtifactRarityKeys, (rarity) =>
  Math.max(
    ...allSubstatKeys.map(
      (substat) => getSubstatValue(substat, rarity) / getSubstatValue(substat)
    )
  )
)

/**
 * Computes the current and maximum possible substat efficiency ("Roll Value")
 * of an artifact, relative to the given `filter` of useful substat keys.
 *
 * `currentEfficiency` sums the efficiency of the substats that already match
 * the filter. `maxEfficiency` additionally counts the remaining upgrades as
 * if they all roll into matched (or unlockable, filter-matched) slots. An
 * unactivated substat is only counted when its key is selected by the filter.
 */
export function getArtifactEfficiency(
  artifact: IArtifact,
  filter: Set<SubstatKey> = new Set(allSubstatKeys)
): { currentEfficiency: number; maxEfficiency: number } {
  const { substats, rarity, level, unactivatedSubstats } = artifact
  const { artifactMeta } = getArtifactMeta(artifact)
  // Relative to max star, so comparison between different * makes sense.
  const currentEfficiency = artifact.substats.reduce(
    (sum, { key }, i) =>
      key && filter.has(key)
        ? sum + (artifactMeta.substats[i]?.efficiency ?? 0)
        : sum,
    0
  )

  const rollsRemaining = getRollsRemaining(level, rarity)
  // An unactivated substat (the dimmed 4th line of an artifact below +4) is
  // stored outside of `substats`, but it still occupies the fourth substat
  // slot: the slot is not empty, since the line already has a known key and
  // can never be unlocked into a different stat.
  const hasUnactivatedSubstat = !!unactivatedSubstats?.some(({ key }) => key)
  const emptySlotCount = Math.max(
    0,
    substats.filter((s) => !s.key).length - (hasUnactivatedSubstat ? 1 : 0)
  )

  const matchedUnactivatedSubstat =
    hasUnactivatedSubstat &&
    unactivatedSubstats!.some(({ key }) => key && filter.has(key))
      ? 1
      : 0
  const matchedSlotCount =
    substats.filter((s) => s.key && filter.has(s.key)).length +
    matchedUnactivatedSubstat
  const unusedFilterCount =
    filter.size -
    matchedSlotCount -
    (filter.has(artifact.mainStatKey as any) ? 1 : 0)
  const unactivatedSubstatRoll =
    unactivatedSubstats?.filter((s) => s.key).length ?? 0

  let maxEfficiency = currentEfficiency
  // The value of the unactivated substat only counts towards max efficiency
  // when its stat is selected by the filter.
  const unactivatedSubstatKey = unactivatedSubstats?.find(({ key }) => key)?.key
  if (unactivatedSubstatKey && filter.has(unactivatedSubstatKey))
    maxEfficiency += artifactMeta.unactivatedSubstats[0]?.efficiency ?? 0
  const maxRollEff = maxSubstatRollEfficiency[rarity]
  // Rolls into good empty slots, assuming max-level artifacts have no empty slots
  maxEfficiency += maxRollEff * Math.min(emptySlotCount, unusedFilterCount)
  // Rolls into an existing good slot
  if (matchedSlotCount || (emptySlotCount && unusedFilterCount))
    maxEfficiency +=
      maxRollEff * (rollsRemaining - emptySlotCount - unactivatedSubstatRoll)

  return { currentEfficiency, maxEfficiency }
}

export const setKeysByRarities = Object.fromEntries(
  allArtifactRarityKeys.map((r) => [r, [] as ArtifactSetKey[]])
) as Record<ArtifactRarity, ArtifactSetKey[]>
allArtifactSetKeys.forEach((setKey) =>
  setKeysByRarities[
    Math.max(...getArtSetStat(setKey).rarities) as ArtifactRarity
  ].push(setKey)
)
