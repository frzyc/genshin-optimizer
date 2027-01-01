/// <reference types="vite/client" />

import {
  applyDatabaseSnapshot,
  createDatabaseSnapshotWorker,
  DATABASE_SNAPSHOT_SLOTS,
  type PreparedDatabaseSnapshotSlot,
} from '@genshin-optimizer/common/database'
import { ArtCharDatabase } from '@genshin-optimizer/gi/db'
import {
  type DatabaseSummary,
  databaseSummaryCountKeys,
} from './databaseSummary'
import DriveSnapshotWorker from './driveSnapshot.worker?worker'

const worker = createDatabaseSnapshotWorker(() => new DriveSnapshotWorker())

export function serializeDriveSnapshot(
  databases: readonly ArtCharDatabase[],
  signal?: AbortSignal
) {
  signal?.throwIfAborted()
  return worker.encode(
    DATABASE_SNAPSHOT_SLOTS.map((slot) => databases[slot - 1].exportGOOD()),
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
) {
  const slots = await worker.prepare(snapshot, signal)
  if (!slots || slots.every(hasSummary)) return slots
  throw new Error('Missing database summary in Drive snapshot worker response')
}

export function applyDriveRestore(
  databases: readonly ArtCharDatabase[],
  replacements: readonly PreparedDatabaseSnapshotSlot[]
) {
  return applyDatabaseSnapshot(databases, replacements, {
    createDatabase: (slot, storage) => new ArtCharDatabase(slot, storage),
    shadowStorage: localStorage,
  })
}
