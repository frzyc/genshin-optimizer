import type { CharacterKey, WeaponTypeKey } from '@genshin-optimizer/gi/consts'
import { charKeyToLocCharKey } from '@genshin-optimizer/gi/consts'
import type { ICachedWeapon, OptConfig } from '@genshin-optimizer/gi/db'
import { getCharStat, getWeaponStat } from '@genshin-optimizer/gi/stats'

export function getCharWeaponType(characterKey: CharacterKey): WeaponTypeKey {
  return getCharStat(characterKey).weaponType
}

/** All weapons in the DB that the character can wield (same weapon type). */
export function getUsableWeapons(
  allWeapons: readonly ICachedWeapon[],
  characterKey: CharacterKey
): ICachedWeapon[] {
  const weaponType = getCharWeaponType(characterKey)
  return allWeapons.filter(
    (w) => getWeaponStat(w.key)?.weaponType === weaponType
  )
}

/**
 * IDs of the weapons selected for the weapon optimization. When the user never
 * changed the selection, only the weapon currently used is selected.
 */
export function getSelectedWeaponIds(
  weaponSelection: OptConfig['weaponSelection'],
  currentWeaponId: string | undefined
): Set<string> {
  return new Set(weaponSelection ?? (currentWeaponId ? [currentWeaponId] : []))
}

/**
 * Why a weapon cannot be tested. Controlled by weapon-only options (they do
 * not depend on any artifact setting):
 * - `teammate`: used by a teammate of the current team while
 *   `useTeammateWeapons` is off. The team calculation only swaps the weapon of
 *   the optimized character, so the teammate would keep it too (counted twice).
 * - `otherChar`: equipped on a character outside of the team while
 *   `useOtherCharWeapons` is off.
 */
export type WeaponBlockReason = 'teammate' | 'otherChar'

export type WeaponBlockConfig = Pick<
  OptConfig,
  'useTeammateWeapons' | 'useOtherCharWeapons'
>

export function getWeaponBlockReason(
  { id, location }: ICachedWeapon,
  { useTeammateWeapons, useOtherCharWeapons }: WeaponBlockConfig,
  characterKey: CharacterKey,
  teammateWeaponIds: Record<string, unknown>
): WeaponBlockReason | undefined {
  if (id in teammateWeaponIds)
    return useTeammateWeapons ? undefined : 'teammate'
  if (
    !useOtherCharWeapons &&
    location &&
    location !== charKeyToLocCharKey(characterKey)
  )
    return 'otherChar'
  return undefined
}

/**
 * The usable weapons that will actually be tested: selected (checked) and not
 * blocked (see `getWeaponBlockReason`).
 */
export function filterWeapons(
  usableWeapons: readonly ICachedWeapon[],
  optConfig: Pick<OptConfig, 'weaponSelection'> & WeaponBlockConfig,
  currentWeaponId: string | undefined,
  characterKey: CharacterKey,
  teammateWeaponIds: Record<string, unknown>
): ICachedWeapon[] {
  const selected = getSelectedWeaponIds(
    optConfig.weaponSelection,
    currentWeaponId
  )
  return usableWeapons.filter(
    (w) =>
      selected.has(w.id) &&
      !getWeaponBlockReason(w, optConfig, characterKey, teammateWeaponIds)
  )
}

export function weaponDedupKey({
  key,
  level,
  ascension,
  refinement,
}: ICachedWeapon) {
  return `${key}|${level}|${ascension}|${refinement}`
}

/**
 * Weapons with the same key/level/ascension/refinement are identical for the
 * optimizer, so only one representative of each group is kept. The
 * representative prefers the currently used weapon, then one equipped on this
 * character, then an unequipped one, so that equipping the resulting build
 * disturbs other characters as little as possible.
 *
 * The result is sorted so that "probably strong" weapons come first, which
 * makes the cross-weapon pruning threshold kick in early.
 */
export function dedupeWeapons(
  weapons: ICachedWeapon[],
  characterKey: CharacterKey,
  currentWeaponId?: string
): ICachedWeapon[] {
  const locKey = charKeyToLocCharKey(characterKey)
  const priority = (w: ICachedWeapon) => {
    if (w.id === currentWeaponId) return 0
    if (w.location === locKey) return 1
    if (!w.location) return 2
    return 3
  }
  const groups = new Map<string, ICachedWeapon>()
  for (const w of weapons) {
    const k = weaponDedupKey(w)
    const existing = groups.get(k)
    if (!existing || priority(w) < priority(existing)) groups.set(k, w)
  }
  const rarity = (w: ICachedWeapon) => getWeaponStat(w.key)?.rarity ?? 0
  return [...groups.values()].sort((a, b) => {
    const ca = +(a.id === currentWeaponId),
      cb = +(b.id === currentWeaponId)
    if (ca !== cb) return cb - ca
    return (
      rarity(b) - rarity(a) ||
      b.level - a.level ||
      b.refinement - a.refinement ||
      a.key.localeCompare(b.key)
    )
  })
}
