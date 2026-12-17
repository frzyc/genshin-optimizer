import type { ICachedWeapon } from '@genshin-optimizer/gi/db'
import type { DocumentConditional } from '@genshin-optimizer/gi/sheets'
import { getWeaponSheet } from '@genshin-optimizer/gi/sheets'
import { UIData } from '@genshin-optimizer/gi/uidata'
import type { Data, ReadNode } from '@genshin-optimizer/gi/wr'
import { constant, dataObjForWeapon } from '@genshin-optimizer/gi/wr'

export type WeaponCondInfo = {
  /** The weapon has conditionals that apply to the current character */
  hasConds: boolean
  /** Number of those conditionals that are visible and enabled */
  numActive: number
}

/** Conditional values as constant nodes, like `dataObjForCharacterNew` does */
function conditionalToData(obj: Record<string, unknown>): Data {
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [
      k,
      typeof v === 'string'
        ? constant(v)
        : conditionalToData((v ?? {}) as Record<string, unknown>),
    ])
  ) as Data
}

/**
 * Conditional status of a weapon for the current character.
 *
 * Uses the same rules as `DocumentDisplay`: a conditional section only counts
 * if its `canShow` passes. `canShow` can depend on the character (e.g.
 * Exaiphanes Blade only works on the Traveler), on the refinement, or on
 * another conditional (e.g. Azurelight's "0 energy" only shows when "after
 * using the Elemental Skill" is on). A hidden conditional may still be saved,
 * but it has no effect, so it is not counted as enabled.
 *
 * It is evaluated with the character data, swapping in this weapon's
 * level/refinement and the latest saved conditionals of this weapon.
 */
export function getWeaponCondInfo(
  weapon: ICachedWeapon,
  charData: Data | undefined,
  conditional: Record<string, unknown>
): WeaponCondInfo {
  const condDocs = (getWeaponSheet(weapon.key)?.document?.filter(
    (doc) => 'states' in doc
  ) ?? []) as DocumentConditional[]
  const saved = (conditional[weapon.key] ?? {}) as Record<string, unknown>
  if (!condDocs.length) return { hasConds: false, numActive: 0 }
  // Cannot evaluate, fall back to the saved values
  if (!charData) return { hasConds: true, numActive: Object.keys(saved).length }

  const uiData = new UIData(
    {
      ...charData,
      weapon: { ...charData.weapon, ...dataObjForWeapon(weapon).weapon },
      conditional: {
        ...(charData.conditional as Data | undefined),
        [weapon.key]: conditionalToData(saved),
      },
    } as Data,
    undefined
  )
  const isSet = (node: ReadNode<string>) => uiData.get(node).value !== undefined
  const visible = condDocs.filter(
    (doc) => !doc.canShow || !!uiData.get(doc.canShow).value
  )
  const numActive = visible.filter((doc) => {
    if ('value' in doc) return isSet(doc.value)
    const states =
      typeof doc.states === 'function' ? doc.states(uiData) : doc.states
    return Object.values(states).some((state) => isSet(state.value))
  }).length
  return { hasConds: visible.length > 0, numActive }
}
