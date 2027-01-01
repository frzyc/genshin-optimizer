import type { DBStorage, StorageType } from './DBStorage'
import {
  DATABASE_SNAPSHOT_SLOTS,
  type DatabaseSnapshotSlot,
  type PreparedDatabaseSnapshotSlot,
} from './databaseSnapshot'
import { SandboxStorage } from './SandboxStorage'

type RestorableDatabase = {
  dbIndex: DatabaseSnapshotSlot
  storage: DBStorage
  storageKeys: readonly string[]
}

export type DatabaseSnapshotRecovery = {
  format: 'Optimizer Database Restore Recovery'
  version: 1
  storageType: StorageType
  slots: {
    slot: DatabaseSnapshotSlot
    entries: Record<string, string | null>
    shadowKey: string
    shadow: string | null
  }[]
}

export class DatabaseSnapshotRollbackError extends AggregateError {
  constructor(
    public readonly restoreError: unknown,
    rollbackErrors: unknown[],
    public readonly recovery: DatabaseSnapshotRecovery
  ) {
    super(rollbackErrors, 'Database restore failed and rollback was incomplete')
  }
}

export function applyDatabaseSnapshot<T extends RestorableDatabase>(
  databases: readonly T[],
  replacements: readonly PreparedDatabaseSnapshotSlot[],
  {
    createDatabase,
    shadowStorage,
    storageType = 'go',
  }: {
    createDatabase: (slot: DatabaseSnapshotSlot, storage: DBStorage) => T
    shadowStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
    storageType?: StorageType
  }
): T[] {
  if (
    replacements.length !== DATABASE_SNAPSHOT_SLOTS.length ||
    !DATABASE_SNAPSHOT_SLOTS.every(
      (slot, index) =>
        databases[index]?.dbIndex === slot && replacements[index]?.slot === slot
    )
  )
    throw new Error('Expected four ordered database slots')

  const prefix = storageType === 'go' ? '' : `${storageType}_`
  const changes = replacements.map(({ slot, entries, shadow }) => {
    const original = databases[slot - 1]
    const staging = new SandboxStorage({ ...entries }, storageType)
    const restored = createDatabase(slot, staging)
    const storage = original.storage
    const keysToClear = original.storageKeys
    const shadowKey = `${prefix}extraDatabase_${slot}`
    const keys = new Set([...keysToClear, ...staging.keys])
    // DBLocalStorage also contains unrelated app data. Capture only the keys this
    // restore can change, and preserve the raw value or its absence.
    const previous = {
      slot,
      entries: Object.fromEntries(
        Array.from(keys, (key) => [key, storage.getString(key) ?? null])
      ),
      shadowKey,
      shadow: shadowStorage.getItem(shadowKey),
    }
    return {
      original,
      restored,
      storage,
      staging,
      shadow,
      keysToClear,
      previous,
    }
  })
  try {
    // Free space before writing in case the old and new copies cannot coexist.
    for (const { storage, keysToClear, previous } of changes) {
      for (const key of keysToClear) storage.remove(key)
      shadowStorage.removeItem(previous.shadowKey)
    }
    for (const { storage, staging, shadow, previous } of changes) {
      storage.copyFrom(staging)
      shadowStorage.setItem(previous.shadowKey, shadow)
    }
  } catch (error) {
    const rollbackErrors: unknown[] = []
    function recover(operation: () => void) {
      try {
        operation()
      } catch (error) {
        rollbackErrors.push(error)
      }
    }

    // Discard partial writes first to free quota, but leave intact values alone.
    for (const { storage, previous } of changes) {
      for (const [key, value] of Object.entries(previous.entries))
        recover(() => {
          const current = storage.getString(key)
          if (current !== undefined && current !== value) storage.remove(key)
        })
      recover(() => {
        const current = shadowStorage.getItem(previous.shadowKey)
        if (current !== null && current !== previous.shadow)
          shadowStorage.removeItem(previous.shadowKey)
      })
    }
    // Recover each key and shadow independently, even if another write fails.
    for (const { storage, previous } of changes) {
      for (const [key, value] of Object.entries(previous.entries))
        recover(() => {
          if (value !== null && storage.getString(key) !== value)
            storage.setString(key, value)
        })
      recover(() => {
        if (
          previous.shadow !== null &&
          shadowStorage.getItem(previous.shadowKey) !== previous.shadow
        )
          shadowStorage.setItem(previous.shadowKey, previous.shadow)
      })
    }
    if (rollbackErrors.length)
      throw new DatabaseSnapshotRollbackError(error, rollbackErrors, {
        format: 'Optimizer Database Restore Recovery',
        version: 1,
        storageType,
        slots: changes.map(({ previous }) => previous),
      })
    throw error
  }
  for (const { original, restored, storage, staging } of changes) {
    restored.storage = storage
    original.storage = staging
  }
  return changes.map(({ restored }) => restored)
}
