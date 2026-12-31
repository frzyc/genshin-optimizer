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
  clearStorage: () => void
  saveStorage: () => void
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
    const shadowKey = `${prefix}extraDatabase_${slot}`
    const previousShadow = shadowStorage.getItem(shadowKey)
    return { original, restored, staging, shadow, shadowKey, previousShadow }
  })
  try {
    // Free space before writing in case the old and new copies cannot coexist.
    for (const { original, shadowKey } of changes) {
      original.clearStorage()
      shadowStorage.removeItem(shadowKey)
    }
    for (const { original, restored, staging, shadow, shadowKey } of changes) {
      restored.storage = original.storage
      restored.storage.copyFrom(staging)
      shadowStorage.setItem(shadowKey, shadow)
    }
  } catch (error) {
    // Clear partial writes before replaying the old databases and shadows.
    for (const { original, restored, staging, shadowKey } of changes) {
      if (restored.storage === original.storage) restored.clearStorage()
      restored.storage = staging
      shadowStorage.removeItem(shadowKey)
    }
    for (const { original, shadowKey, previousShadow } of changes) {
      original.saveStorage()
      if (previousShadow !== null)
        shadowStorage.setItem(shadowKey, previousShadow)
    }
    throw error
  }
  for (const { original, staging } of changes) original.storage = staging
  return changes.map(({ restored }) => restored)
}
