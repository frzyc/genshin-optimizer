import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'

export const databaseSummaryCountKeys = [
  'characters',
  'discs',
  'wengines',
  'teams',
  'optimizationConfigs',
  'generatedBuildLists',
] as const

export type DatabaseSummary = {
  name: string
  counts: Record<(typeof databaseSummaryCountKeys)[number], number>
}

export function summarizeDatabase(database: ZzzDatabase): DatabaseSummary {
  return {
    name: database.dbMeta.get().name,
    counts: {
      characters: database.chars.keys.length,
      discs: database.discs.keys.length,
      wengines: database.wengines.keys.length,
      teams: database.teams.keys.length,
      optimizationConfigs: database.optConfigs.keys.length,
      generatedBuildLists: database.generatedBuildList.keys.length,
    },
  }
}
