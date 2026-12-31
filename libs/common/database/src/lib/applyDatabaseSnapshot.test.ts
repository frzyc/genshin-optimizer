import { describe, expect, it, vi } from 'vitest'
import { applyDatabaseSnapshot } from './applyDatabaseSnapshot'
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
  clearStorage() {
    this.storage.remove('record')
  }
  saveStorage() {
    this.storage.setString('record', 'old')
    this.storage.setDBIndex(this.dbIndex)
  }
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
