import {
  type DatabaseSnapshotRequest,
  type DatabaseSnapshotSlot,
  processDatabaseSnapshotRequest,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { ArtCharDatabase } from '@genshin-optimizer/gi/db'
import { summarizeDatabase } from './databaseSummary'

function prepareGOOD(slot: DatabaseSnapshotSlot, data: unknown) {
  if (!data || typeof data !== 'object') throw new Error('Invalid GOOD backup')
  const good = data as Parameters<ArtCharDatabase['importGOOD']>[0]
  if (
    good.format !== 'GOOD' ||
    good.source !== 'Genshin Optimizer' ||
    !Number.isInteger(good.dbVersion) ||
    !Array.isArray(good.characters) ||
    !Array.isArray(good.weapons) ||
    !Array.isArray(good.artifacts)
  )
    throw new Error('Invalid GOOD backup')

  const db = new ArtCharDatabase(slot, new SandboxStorage())
  const result = db.importGOOD(good, false, false, false)
  if (
    result.characters.invalid.length ||
    result.weapons.invalid.length ||
    result.artifacts.invalid.length
  )
    throw new Error('Invalid entries in GOOD backup')

  // Build the same normalized storage record as toExtraLocalDB(), without
  // invoking browser storage or compressing a second copy on the UI thread.
  db.storage = new SandboxStorage()
  db.saveStorage()
  return {
    entries: Object.fromEntries(db.storage.entries),
    summary: summarizeDatabase(db),
  }
}

export function processDriveSnapshotRequest(request: DatabaseSnapshotRequest) {
  return processDatabaseSnapshotRequest(
    request,
    'Genshin Optimizer Database Backup',
    prepareGOOD
  )
}
