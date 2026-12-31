import type { ArtCharDatabase } from '@genshin-optimizer/gi/db'

export const databaseSummaryCountKeys = [
  'chars',
  'arts',
  'weapons',
  'teams',
  'loadouts',
  'builds',
] as const

export type DatabaseSummary = {
  name: string
  counts: Record<(typeof databaseSummaryCountKeys)[number], number>
}

export function summarizeDatabase(database: ArtCharDatabase): DatabaseSummary {
  return {
    name: database.dbMeta.get().name,
    counts: {
      chars: database.chars.keys.length,
      arts: database.arts.keys.length,
      weapons: database.weapons.keys.length,
      teams: database.teams.keys.length,
      loadouts: database.teamChars.keys.length,
      builds: database.builds.keys.length,
    },
  }
}
