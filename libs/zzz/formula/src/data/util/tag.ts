import { objFilterKeys } from '@genshin-optimizer/common/util'
import {
  type Desc as BaseDesc,
  createAllBoolConditionals,
  createAllListConditionals,
  createAllNumConditionals,
  createConditionalEntries,
  createConvert,
  tag,
} from '@genshin-optimizer/game-opt/engine'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import { constant } from '@genshin-optimizer/pando/engine'
import type { Sheet, Stat } from './listing'
import { flatAndPercentStats, nonFlatAndPercentStats } from './listing'
import type { Read, Tag } from './read'
import { reader } from './read'

export function percent(x: number | NumNode): NumNode {
  return tag(typeof x === 'number' ? constant(x) : x, { qt: 'misc', q: '_' })
}
export function priorityTable(
  entries: Record<string, Record<string, number>>,
  defaultValue = ''
): string[] {
  const map = new Map(
    Object.values(entries).flatMap((entries) =>
      Object.entries(entries).map(([k, v]) => [v, k])
    )
  )
  const max = Math.max(...map.keys()),
    table: string[] = []
  for (let i = 0; i < max; i++) table.push(map.get(i) ?? defaultValue)
  return table
}

/**
 * Possible types of queries:
 *
 * *--------*-----------------------------------------------------------*
 * |        |                       Affected By                         |
 * | sheet: *-----------*------*----------*-------------*------*--------*
 * |        | Team Buff |  Disc | Reaction |  W-Engine  | Char | Custom |
 * *--------*-----------*-------*----------*------------*------*--------*
 * |  agg   |    YES    |  YES  |   YES    |    YES     | YES  |  YES   |
 * |  iso   |     -     |   -   |    -     |     -      | YES  |  YES   |
 * | static |     -     |   -   |    -     |     -      |  -   |   -    |
 * *--------*-----------*-------*----------*------------*------*--------*
 *
 * Entries below list queries in the following format:
 *
 * ```
 * <tag list> = {
 *   <query type>: {
 *     <query>: Desc
 *   }
 * }
 *
 * The correct "final" value of a query must have `sheet:` be as specified
 * by the corresponding `Desc`. They are treated as a rendezvous point for
 * calculation to gather relevant components. Each of the `sheet:` here gather
 * different values as shown in the table above. The "gathering" are done by
 * adding appropriate entries, such as `sheet:agg <= sheet:custom` in
 * `common/index`. Many of the entries are in either `common/index` or in
 * dynamic util functions, e.g., `sheet:agg <= sheet:art` in `artifactsData`,
 * and `sheet:agg <= src:<team member>` in `teamData`.
 *
 * In effect, `read`ing a `sheet:agg` entry will include contributions from
 * team member, weapon, custom values, etc., while `read`ing a `sheet:iso`
 * only include contributions from character and custom values.
 */

type Desc = BaseDesc<Sheet>
const aggStr: Desc = { sheet: 'agg' }
const agg: Desc = { sheet: 'agg', accu: 'sum' }
const iso: Desc = { sheet: 'iso' }
const isoSum: Desc = { sheet: 'iso', accu: 'sum' }
/** `sheet:`-agnostic calculation */
const fixed: Desc = { sheet: 'static' }
const fixedProd: Desc = { sheet: 'static', accu: 'prod' }
/** The calculation must have a matching `sheet:` */
const prep: Desc = { sheet: undefined }
const prepProd: Desc = { sheet: undefined, accu: 'prod' }

const stats: Record<Stat, Desc> = {
  hp: agg,
  hp_: agg,
  atk: agg,
  atk_: agg,
  sheerForce: agg,
  def: agg,
  def_: agg,
  impact: agg,
  impact_: agg,
  crit_: agg,
  crit_dmg_: agg,
  laceration_dmg_: agg,
  pen_: agg,
  pen: agg,
  enerRegen: agg,
  enerRegen_: agg,
  anomProf: agg,
  anomProf_: agg,
  anomMas: agg,
  anomMas_: agg,
  anomBuildup_: agg,
  anom_crit_: agg,
  anom_crit_dmg_: agg,
  anom_base_: agg,
  dmg_: agg,
  common_dmg_: agg,
  buff_: agg,
  resIgn_: agg,
  defIgn_: agg,
  shield_: agg,
  dazeInc_: agg,
  dazeRed_: agg,
  dmg_red_: agg,
  sheer_dmg_: agg,
  sharp_dmg_: agg,
  flat_dmg: agg,
  addlMult_: agg,
  anom_flat_dmg: agg,
  addl_disorder_: agg,
  anom_mv_mult_: agg,
  veilVulnerabilityCap_: agg,
  direct_dmg_: agg,
  final_dmg_: agg,
} as const
const finalStats = objFilterKeys(stats, [
  ...flatAndPercentStats,
  ...nonFlatAndPercentStats,
])
export const ownTag = {
  base: {
    atk: agg,
    def: agg,
    hp: agg,
    impact: agg,
    crit_: agg,
    crit_dmg_: agg,
    pen_: agg,
    anomProf: agg,
    anomMas: agg,
    enerRegen: agg,
    laceration_dmg_: agg,
  },
  initial: stats,
  combat: stats,
  final: finalStats,
  char: {
    key: iso,
    lvl: iso,
    attribute: iso,
    specialty: iso,
    faction: iso,
    promotion: iso,
    mindscape: iso,
    potential: iso,
    basic: agg,
    dodge: agg,
    special: agg,
    chain: agg,
    assist: agg,
    core: agg,
  },
  wengine: { lvl: iso, modification: iso, phase: isoSum },
  common: {
    count: isoSum,
    critMode: fixed,
    cappedCrit_: iso,
    anom_cappedCrit_: iso,
  },
  dmg: {
    shared: fixedProd,
    crit_mult_: fixed,
    laceration_mult_: fixed,
    dmg_mult_: fixed,
    buff_mult_: fixed,
    def_mult_: fixed,
    res_mult_: fixed,
    dmg_taken_mult_: fixed,
    stunned_mult_: fixed,
    mv_mult_: agg,
    sheer_mult_: fixed,
    sharp_mult_: fixed,
    anomaly_crit_mult_: fixed,
    anom_base_mult_: fixed,
    direct_dmg_mult_: fixed,
    final_dmg_mult_: fixed,
  },
  formula: {
    standardDmgBase: agg,
    sheerDmgBase: agg,
    sharpDmgBase: agg,
    anomalyDmgBase: agg,
    shieldBase: agg,
    dazeBuildupBase: agg,
    anomBuildupBase: agg,
    healBase: agg,
    listing: aggStr,
    standardDmg: prepProd,
    sheerDmg: prepProd,
    sharpDmg: prepProd,
    anomalyDmg: prepProd,
    shield: prep,
    anomMas_mult_: prep,
    anomBuildup_mult_: prep,
    enemyAnomBuildupRes_mult_: prep,
    anomBuildup: prep,
    daze_mult_: prep,
    enemyDazeRes_mult_: prep,
    enemyDazeTaken_mult_: prep,
    dazeBuildup: prep,
    heal: prep,
  },
  listing: {
    // Anything that is intended to be allowed as an optimization target.
    formulas: aggStr,
    // Flat buffs that don't scale off of a stat.
    buffs: aggStr,
  },
} as const
export const enemyTag = {
  // Possible TODO: Add another set of `stats` here to replicate in-game
  // behavior of ModifyAttackData, where buffs are applied to the actual hit
  // rather than the character itself (prevents recursive buffs)
  common: {
    lvl: fixed,
    def: agg,
    defRed_: agg,
    res_: agg,
    resRed_: agg,
    dmgInc_: agg,
    dmgRed_: agg,
    stun_: agg,
    unstun_: agg,
    dazeRes_: agg,
    dazeInc_: agg,
    dazeRed_: agg,
    anomBuildupRes_: agg,
  },
} as const

export const convert = createConvert<Read>()

// Default queries
const noName = { src: null, name: null }
export const own = convert(ownTag, { et: 'own', dst: null })
export const team = convert(ownTag, { et: 'team', dst: null, ...noName })
export const target = convert(ownTag, { et: 'target', ...noName })
export const enemy = convert(enemyTag, { et: 'enemy', dst: null, ...noName })
// Note: If the team does not have a prev/next or member1 or member2, it will fall back to member0.
export const prevMember = convert(ownTag, { et: 'prevMember', ...noName })
export const nextMember = convert(ownTag, { et: 'nextMember', ...noName })
export const member0 = convert(ownTag, { et: 'member0', ...noName })
export const member1 = convert(ownTag, { et: 'member1', ...noName })
export const member2 = convert(ownTag, { et: 'member2', ...noName })
// Avoid reading from two counts at once
team.common.count = team.common.count.withTag({
  specialty: null,
  faction: null,
  attribute: null,
})

// Default tag DB keys
export const ownBuff = convert(ownTag, { et: 'own' })
export const teamBuff = convert(ownTag, { et: 'teamBuff' })
export const notOwnBuff = convert(ownTag, { et: 'notOwnBuff' })
export const enemyDebuff = convert(enemyTag, { et: 'enemy' })
export const userBuff = convert(ownTag, { et: 'own', sheet: 'custom' })

// Custom tags
const nullTag: Tag = {
  name: null,
  attribute: null,
  damageType1: null,
  damageType2: null,
}
export const allStatics = (sheet: Sheet) =>
  reader.withTag({ et: 'own', sheet, qt: 'misc' }).withAll('q', [])
export const allBoolConditionals = createAllBoolConditionals(nullTag)
export const allListConditionals = createAllListConditionals(nullTag)
export const allNumConditionals = createAllNumConditionals(nullTag)
export const conditionalEntries = createConditionalEntries(own)

export const queryTypes = new Set([
  ...Object.keys(ownTag),
  ...Object.keys(enemyTag),
  'cond',
  'misc',
  'stackIn',
  'stackTmp',
  'stackOut',
])

// Register q:
for (const values of [...Object.values(ownTag), ...Object.values(enemyTag)])
  for (const q of Object.keys(values)) reader.register('q', q)
