// @vitest-environment jsdom
import {
  type DatabaseSnapshotRequest,
  type DatabaseSnapshotResponse,
  DBLocalStorage,
  loadJsonOrB64GzipFromStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import {
  compressToB64Gzip,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import { ArtCharDatabase, initialWeapon } from '@genshin-optimizer/gi/db'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
} from './driveSnapshot'
import { processDriveSnapshotRequest } from './driveSnapshotCodec'

const slots = [1, 2, 3, 4] as const
const activeSlot = 2

function makeDatabases(prefix: string, persist = false) {
  return slots.map((slot) => {
    const storage =
      persist && slot === activeSlot
        ? new DBLocalStorage(localStorage)
        : new SandboxStorage()
    const db = new ArtCharDatabase(slot, storage)
    db.dbMeta.set({ name: `${prefix} ${slot}` })
    if (persist) db.toExtraLocalDB()
    return db
  })
}

function names(databases: ArtCharDatabase[]) {
  return databases.map((db) => db.dbMeta.get().name)
}

function readLocalDatabases() {
  return slots.map(
    (slot) =>
      new ArtCharDatabase(
        slot,
        slot === activeSlot
          ? new DBLocalStorage(localStorage)
          : new SandboxStorage(
              loadJsonOrB64GzipFromStorage(`extraDatabase_${slot}`)
            )
      )
  )
}

async function prepare(snapshot: string) {
  const replacements = await prepareDriveRestore(snapshot)
  if (!replacements) throw new Error('Expected valid backup')
  return replacements
}

beforeEach(() => {
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: { data: DatabaseSnapshotResponse }) => void

      postMessage(request: DatabaseSnapshotRequest) {
        const input = structuredClone(request)
        queueMicrotask(() =>
          this.onmessage?.({ data: processDriveSnapshotRequest(input) })
        )
      }

      terminate() {}
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('Drive database snapshots', () => {
  it('round-trips all four slots, including empty slots and Unicode names, as Base64 gzip', async () => {
    const databases = makeDatabases('宵宮')
    const snapshot = await serializeDriveSnapshot(databases)
    expect(atob(snapshot).slice(0, 3)).toBe('\x1f\x8b\x08')
    expect(snapshot.length).toBeLessThan(unzipFromB64Gzip(snapshot).length)
    const replacements = await prepare(snapshot)
    expect(replacements.map(({ slot }) => slot)).toEqual(slots)
    expect(replacements.map(({ summary }) => summary.name)).toEqual(
      names(databases)
    )
    expect(replacements[3].summary.counts).toEqual({
      chars: 0,
      arts: 0,
      weapons: 0,
      teams: 0,
      loadouts: 0,
      builds: 0,
    })
    const restored = applyDriveRestore(makeDatabases('Local'), replacements)
    expect(names(restored)).toEqual(names(databases))
    expect(restored[3].arts.keys).toHaveLength(0)
  })

  it('does not mutate local data during preview and restores the active and inactive slots after confirmation', async () => {
    const local = makeDatabases('Local', true)
    const backup = makeDatabases('Backup')
    local[1].weapons.new(initialWeapon('FavoniusSword'))
    const weaponId = backup[3].weapons.new(initialWeapon('FavoniusSword'))
    const restore = await prepare(await serializeDriveSnapshot(backup))
    expect(restore.map(({ summary }) => summary.counts.weapons)).toEqual([
      0, 0, 0, 1,
    ])
    for (const { entries, shadow } of restore)
      expect(JSON.parse(unzipFromB64Gzip(shadow))).toEqual(entries)
    expect(names(readLocalDatabases())).toEqual(names(local))
    expect(local[1].weapons.keys).toHaveLength(1)
    const next = applyDriveRestore(local, restore)
    expect(names(next)).toEqual(names(backup))
    const reloaded = readLocalDatabases()
    expect(names(reloaded)).toEqual(names(backup))
    expect(reloaded[1].weapons.keys).toHaveLength(0)
    expect(reloaded[3].weapons.get(weaponId)?.key).toBe('FavoniusSword')
    expect(localStorage.getItem('dbIndex')).toBe(String(activeSlot))
  })

  it('rejects backups that do not contain all four slots', async () => {
    const databases = makeDatabases('Backup')
    const snapshot = JSON.parse(
      unzipFromB64Gzip(await serializeDriveSnapshot(databases))
    )
    snapshot.databases.pop()
    await expect(
      prepareDriveRestore(compressToB64Gzip(snapshot))
    ).resolves.toBeUndefined()
    await expect(
      prepareDriveRestore(compressToB64Gzip(databases[2].exportGOOD()))
    ).resolves.toBeUndefined()
  })

  it('rejects duplicate slots, malformed entries and unknown versions', async () => {
    const snapshot = JSON.parse(
      unzipFromB64Gzip(await serializeDriveSnapshot(makeDatabases('Backup')))
    )
    const duplicate = structuredClone(snapshot)
    duplicate.databases[3].slot = 1
    const malformed = structuredClone(snapshot)
    malformed.databases[3].data = { format: 'GOOD' }
    for (const invalid of [duplicate, malformed, { ...snapshot, version: 2 }])
      await expect(
        prepareDriveRestore(compressToB64Gzip(invalid))
      ).resolves.toBeUndefined()
  })

  it('rejects plain JSON snapshots and malformed compressed data', async () => {
    const snapshot = await serializeDriveSnapshot(makeDatabases('Backup'))
    for (const invalid of [unzipFromB64Gzip(snapshot), '!!', btoa('not gzip')])
      await expect(prepareDriveRestore(invalid)).resolves.toBeUndefined()
  })

  it('restores persisted data for all four slots after a quota-failed edit and restore', async () => {
    const local = makeDatabases('Local', true)
    const restore = await prepare(
      await serializeDriveSnapshot(makeDatabases('Backup'))
    )
    const before = Object.fromEntries(Object.entries(localStorage))
    const oversizedName = 'Too large'.repeat(100)
    const editError = new DOMException(
      'Edit exceeds quota',
      'QuotaExceededError'
    )
    const restoreError = new DOMException(
      'Restore exceeds quota',
      'QuotaExceededError'
    )
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key,
      value
    ) {
      if (key === 'dbMeta' && value.includes(oversizedName)) throw editError
      if (key === 'extraDatabase_3' && value === restore[2].shadow)
        throw restoreError
      setItem.call(this, key, value)
    })
    expect(() => local[1].dbMeta.set({ name: oversizedName })).toThrow(
      editError.message
    )
    expect(local[1].dbMeta.get().name).toBe(oversizedName)
    expect(localStorage.getItem('dbMeta')).toBe(before.dbMeta)

    expect(() => applyDriveRestore(local, restore)).toThrow(
      restoreError.message
    )
    expect(Object.fromEntries(Object.entries(localStorage))).toEqual(before)
    expect(names(readLocalDatabases())).toEqual(
      slots.map((slot) => `Local ${slot}`)
    )
  })
})
