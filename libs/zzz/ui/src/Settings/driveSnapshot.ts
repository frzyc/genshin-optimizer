/// <reference types="vite/client" />

import {
  applyDatabaseSnapshot,
  createDatabaseSnapshotWorker,
  DATABASE_SNAPSHOT_SLOTS,
  type PreparedDatabaseSnapshotSlot,
} from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  type DatabaseSummary,
  databaseSummaryCountKeys,
} from './databaseSummary'
import DriveSnapshotWorker from './driveSnapshot.worker?worker'

export type { DatabaseSummary } from './databaseSummary'
export { databaseSummaryCountKeys, summarizeDatabase } from './databaseSummary'

const worker = createDatabaseSnapshotWorker(() => new DriveSnapshotWorker())

export function serializeDriveSnapshot(
  databases: readonly ZzzDatabase[],
  signal?: AbortSignal
): Promise<string> {
  signal?.throwIfAborted()
  if (
    databases.length !== DATABASE_SNAPSHOT_SLOTS.length ||
    DATABASE_SNAPSHOT_SLOTS.some(
      (slot, index) => databases[index]?.dbIndex !== slot
    )
  )
    throw new Error('Expected four ordered database slots')
  return worker.encode(
    databases.map((database) => database.exportZOOD()),
    signal
  )
}

export type PreparedDriveSnapshotSlot = PreparedDatabaseSnapshotSlot & {
  summary: DatabaseSummary
}

function hasSummary(
  slot: PreparedDatabaseSnapshotSlot
): slot is PreparedDriveSnapshotSlot {
  const { summary } = slot as Partial<PreparedDriveSnapshotSlot>
  return (
    typeof summary?.name === 'string' &&
    databaseSummaryCountKeys.every((key) => {
      const count = summary.counts?.[key]
      return Number.isSafeInteger(count) && count >= 0
    })
  )
}

export async function prepareDriveRestore(
  snapshot: string,
  signal?: AbortSignal
): Promise<PreparedDriveSnapshotSlot[] | undefined> {
  const slots = await worker.prepare(snapshot, signal)
  if (!slots || slots.every(hasSummary)) return slots
  throw new Error('Missing database summary in Drive snapshot worker response')
}

export function applyDriveRestore(
  databases: readonly ZzzDatabase[],
  replacements: readonly PreparedDatabaseSnapshotSlot[]
): ZzzDatabase[] {
  if (
    replacements.some(({ entries }) =>
      Object.keys(entries).some((key) => !key.startsWith('zzz_'))
    )
  )
    throw new Error('Expected Zenless Optimizer database entries')

  return applyDatabaseSnapshot(databases, replacements, {
    createDatabase: (slot, storage) => new ZzzDatabase(slot, storage),
    shadowStorage: localStorage,
    storageType: 'zzz',
  })
}
