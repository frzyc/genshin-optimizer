import { describe, expect, it, vi } from 'vitest'
import {
  applyDatabaseSnapshot,
  DatabaseSnapshotRollbackError,
} from './applyDatabaseSnapshot'
import type { DBStorage } from './DBStorage'
import {
  DATABASE_SNAPSHOT_SLOTS,
  type DatabaseSnapshotSlot,
} from './databaseSnapshot'
import { SandboxStorage } from './SandboxStorage'

class TestDatabase {
  constructor(
    public dbIndex: DatabaseSnapshotSlot,
    public storage: DBStorage
  ) {}
  storageKeys = ['record', 'other']
}

describe('applyDatabaseSnapshot', () => {
  it('uses the ZO storage namespace without touching GO shadows', () => {
    const goShadows = DATABASE_SNAPSHOT_SLOTS.map(
      (slot) => [`extraDatabase_${slot}`, 'GO'] as const
    )
    const values = new Map<string, string>(goShadows)
    const liveStores = DATABASE_SNAPSHOT_SLOTS.map(
      () => new SandboxStorage(undefined, 'zzz')
    )
    const original = DATABASE_SNAPSHOT_SLOTS.map(
      (slot) => new TestDatabase(slot, liveStores[slot - 1])
    )
    const replacements = DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
      slot,
      entries: { record: `slot ${slot}`, zzz_dbIndex: String(slot) },
      shadow: `snapshot ${slot}`,
    }))
    const restored = applyDatabaseSnapshot(original, replacements, {
      storageType: 'zzz',
      createDatabase: (slot, storage) => {
        expect(storage.getDBIndex()).toBe(slot)
        return new TestDatabase(slot, storage)
      },
      shadowStorage: {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => {
          values.set(key, value)
        },
        removeItem: (key) => {
          values.delete(key)
        },
      },
    })
    expect(restored.map(({ storage }) => storage)).toEqual(liveStores)
    expect(liveStores.map((storage) => storage.getString('record'))).toEqual([
      'slot 1',
      'slot 2',
      'slot 3',
      'slot 4',
    ])
    for (const [key, value] of goShadows) expect(values.get(key)).toBe(value)
    for (const { slot, shadow } of replacements)
      expect(values.get(`zzz_extraDatabase_${slot}`)).toBe(shadow)
  })

  it('keeps recovering later entries and shadows, and exposes the exact pre-restore data if rollback fails', () => {
    const stores = DATABASE_SNAPSHOT_SLOTS.map(
      (slot) =>
        new SandboxStorage({
          record: `old ${slot}`,
          other: `other ${slot}`,
          unrelated: 'untouched',
        })
    )
    const original = DATABASE_SNAPSHOT_SLOTS.map(
      (slot) => new TestDatabase(slot, stores[slot - 1])
    )
    const shadows = new Map(
      DATABASE_SNAPSHOT_SLOTS.map((slot) => [
        `extraDatabase_${slot}`,
        `old shadow ${slot}`,
      ])
    )
    const restoreError = new Error('restore failed')
    const rollbackError = new Error('rollback write failed')
    const failingStore = stores[1]
    const setString = failingStore.setString.bind(failingStore)
    vi.spyOn(failingStore, 'setString').mockImplementation((key, value) => {
      if (key === 'record' && value === 'old 2') throw rollbackError
      setString(key, value)
    })
    const replacements = DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
      slot,
      entries: { record: `new ${slot}`, added: 'new only' },
      shadow: `new shadow ${slot}`,
    }))

    let failure: unknown
    try {
      applyDatabaseSnapshot(original, replacements, {
        createDatabase: (slot, storage) => new TestDatabase(slot, storage),
        shadowStorage: {
          getItem: (key) => shadows.get(key) ?? null,
          setItem: (key, value) => {
            if (key === 'extraDatabase_3' && value === 'new shadow 3')
              throw restoreError
            shadows.set(key, value)
          },
          removeItem: (key) => {
            shadows.delete(key)
          },
        },
      })
    } catch (error) {
      failure = error
    }
    expect(failure).toBeInstanceOf(DatabaseSnapshotRollbackError)
    if (!(failure instanceof DatabaseSnapshotRollbackError))
      throw new Error('Expected rollback failure')
    expect(failure.restoreError).toBe(restoreError)
    expect(failure.errors).toEqual([rollbackError])
    expect(failure.recovery.slots).toEqual(
      DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
        slot,
        entries: { record: `old ${slot}`, other: `other ${slot}`, added: null },
        shadowKey: `extraDatabase_${slot}`,
        shadow: `old shadow ${slot}`,
      }))
    )
    for (const slot of DATABASE_SNAPSHOT_SLOTS) {
      expect(stores[slot - 1].getString('record')).toBe(
        slot === 2 ? undefined : `old ${slot}`
      )
      expect(stores[slot - 1].getString('other')).toBe(`other ${slot}`)
      expect(stores[slot - 1].getString('added')).toBeUndefined()
      expect(stores[slot - 1].getString('unrelated')).toBe('untouched')
      expect(shadows.get(`extraDatabase_${slot}`)).toBe(`old shadow ${slot}`)
    }
  })

  it('rejects incomplete input before touching storage', () => {
    const createDatabase = vi.fn(
      (slot: DatabaseSnapshotSlot, storage: DBStorage) =>
        new TestDatabase(slot, storage)
    )
    const shadowStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    }
    const original = DATABASE_SNAPSHOT_SLOTS.map(
      (slot) => new TestDatabase(slot, new SandboxStorage())
    )
    expect(() =>
      applyDatabaseSnapshot(original, [], { createDatabase, shadowStorage })
    ).toThrow('Expected four ordered database slots')
    expect(createDatabase).not.toHaveBeenCalled()
    expect(shadowStorage.getItem).not.toHaveBeenCalled()
    expect(shadowStorage.setItem).not.toHaveBeenCalled()
    expect(shadowStorage.removeItem).not.toHaveBeenCalled()
  })
})
