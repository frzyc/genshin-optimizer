import {
  type DatabaseSnapshotRequest,
  type DatabaseSnapshotSlot,
  processDatabaseSnapshotRequest,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase, zzzSource } from '@genshin-optimizer/zzz/db'
import { summarizeDatabase } from './databaseSummary'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((value, i) => sameJson(value, b[i]))
  if (!isRecord(a) || !isRecord(b)) return false
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, value]) => sameJson(value, b[key]))
  )
}

function prepareZOOD(slot: DatabaseSnapshotSlot, data: unknown) {
  if (!isRecord(data)) throw new Error('Invalid ZOOD backup')
  const { format, source, version, dbVersion, dbMeta } = data
  if (
    format !== 'ZOD' ||
    source !== zzzSource ||
    version !== 1 ||
    typeof dbVersion !== 'number' ||
    !Number.isSafeInteger(dbVersion) ||
    dbVersion < 1
  )
    throw new Error('Invalid ZOOD backup')

  const db = new ZzzDatabase(slot, new SandboxStorage(undefined, 'zzz'))
  if (!isRecord(dbMeta)) throw new Error('Invalid ZOOD database settings')
  const { name, lastEdit } = dbMeta
  if (
    typeof name !== 'string' ||
    typeof lastEdit !== 'number' ||
    !Number.isFinite(lastEdit) ||
    db.dataEntries.some(({ dataKey }) => !isRecord(data[dataKey]))
  )
    throw new Error('Invalid ZOOD database settings')

  // Require the IDs from a full export. Some managers use IDs directly as
  // storage keys, so each ID must round-trip in its own manager's namespace.
  const entryCounts = db.dataManagers.map((manager) => {
    const entries = data[manager.dataKey]
    if (!Array.isArray(entries)) throw new Error(`Missing ${manager.dataKey}`)
    const ids = new Set<string>()
    for (const entry of entries) {
      if (!isRecord(entry)) throw new Error(`Invalid ${manager.dataKey} entry`)
      const { id, key } = entry
      if (
        typeof id !== 'string' ||
        !id ||
        id in Object.prototype ||
        ids.has(id) ||
        (manager === db.chars && id !== key)
      )
        throw new Error(`Invalid IDs in ${manager.dataKey}`)
      const storageKey = manager.toStorageKey(id)
      if (
        !storageKey.startsWith(`${manager.goKeySingle}_`) ||
        manager.toCacheKey(storageKey) !== id
      )
        throw new Error(`Invalid storage ID in ${manager.dataKey}`)
      ids.add(id)
    }
    return ids.size
  })

  // The generic managers report invalid entries through events, not ImportResult.
  let invalidEntry = false
  const unfollow = db.dataManagers.map((manager) =>
    manager.followAny((_key, reason) => {
      if (reason === 'invalid') invalidEntry = true
    })
  )
  // Keep distinct discs with identical stats; a snapshot is not a scanner merge.
  const result = db.importZOOD(
    data as Parameters<ZzzDatabase['importZOOD']>[0],
    false,
    true
  )
  unfollow.forEach((stop) => stop())
  if (
    invalidEntry ||
    result.characters.invalid.length ||
    result.discs.invalid.length ||
    db.dataManagers.some(
      (manager, index) => manager.keys.length !== entryCounts[index]
    )
  )
    throw new Error('Invalid entries in ZOOD backup')

  // Scanner imports may replace malformed gear fields with defaults. After ZOOD
  // migrations, a snapshot must preserve the exported gear, including locations.
  for (const manager of [db.discs, db.wengines]) {
    for (const { id, ...gear } of data[manager.dataKey] as (Record<
      string,
      unknown
    > & { id: string })[])
      if (!sameJson(gear, manager.getStorage(id)))
        throw new Error(`Invalid entries in ${manager.dataKey}`)
  }

  // Normal ZOOD imports use the import time, but restoring a snapshot keeps its metadata.
  db.dbMeta.set({ lastEdit })
  db.storage = new SandboxStorage(undefined, 'zzz')
  db.saveStorage()
  return {
    entries: Object.fromEntries(db.storage.entries),
    summary: summarizeDatabase(db),
  }
}

export function processDriveSnapshotRequest(request: DatabaseSnapshotRequest) {
  return processDatabaseSnapshotRequest(
    request,
    'Zenless Optimizer Database Backup',
    prepareZOOD
  )
}
