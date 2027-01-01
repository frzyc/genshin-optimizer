import {
  DATABASE_SNAPSHOT_SLOTS,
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
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyDriveRestore,
  databaseSummaryCountKeys,
  prepareDriveRestore,
  serializeDriveSnapshot,
  summarizeDatabase,
} from './driveSnapshot'
import { processDriveSnapshotRequest } from './driveSnapshotCodec'

const activeSlot = 2
const slots = DATABASE_SNAPSHOT_SLOTS
const disc: IDisc = {
  setKey: 'FangedMetal',
  rarity: 'S',
  level: 0,
  slotKey: '1',
  mainStatKey: 'hp',
  substats: [],
  location: '',
  lock: false,
  trash: false,
}

function makeDatabases(prefix: string, persist = false) {
  return slots.map((slot) => {
    const db = new ZzzDatabase(
      slot,
      persist && slot === activeSlot
        ? new DBLocalStorage(localStorage, 'zzz')
        : new SandboxStorage(undefined, 'zzz')
    )
    db.dbMeta.set({ name: `${prefix} ${slot}` })
    if (persist) db.toExtraLocalDB()
    return db
  })
}

function reloadDatabases() {
  return slots.map(
    (slot) =>
      new ZzzDatabase(
        slot,
        slot === activeSlot
          ? new DBLocalStorage(localStorage, 'zzz')
          : new SandboxStorage(
              loadJsonOrB64GzipFromStorage(`zzz_extraDatabase_${slot}`),
              'zzz'
            )
      )
  )
}

function exportsOf(databases: readonly ZzzDatabase[]) {
  return databases.map((db) => JSON.parse(JSON.stringify(db.exportZOOD())))
}

function browserStorage() {
  return Object.fromEntries(Object.entries(localStorage))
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
  localStorage.clear()
})

describe('ZO Drive snapshots', () => {
  it('round-trips four ordered slots with Unicode names, empty slots, counts and equipment IDs', async () => {
    const backup = makeDatabases('予備データ')
    const db = backup[3]
    const equipped = db.discs.new({ ...disc, location: 'Anby' })
    db.discs.new(disc) // Identical stats, but a separate physical disc.
    const wengineId = db.wengines.new({
      ...initialWengine(allWengineKeys[0]),
      location: 'Anby',
    })
    const listId = db.generatedBuildList.new({
      builds: [
        {
          value: 10,
          wengineId,
          discIds: {
            '1': equipped,
            '2': undefined,
            '3': undefined,
            '4': undefined,
            '5': undefined,
            '6': undefined,
          },
        },
      ],
      buildDate: 123,
    })
    const configId = db.optConfigs.new({ generatedBuildListId: listId })
    db.teams.getOrCreate('Anby')
    db.teams.set('Anby', {
      teammates: [{ characterKey: 'Anby', optConfigId: configId }],
    })
    db.dbMeta.set({ lastEdit: 456 })

    const snapshot = await serializeDriveSnapshot(backup)
    expect(atob(snapshot).slice(0, 3)).toBe('\x1f\x8b\x08')
    expect(JSON.parse(unzipFromB64Gzip(snapshot))).toEqual({
      format: 'Zenless Optimizer Database Backup',
      version: 1,
      databases: exportsOf(backup).map((data, i) => ({ slot: slots[i], data })),
    })
    const prepared = await prepareDriveRestore(snapshot)
    if (!prepared) throw new Error('Expected a valid ZO snapshot')
    expect(prepared.map(({ slot }) => slot)).toEqual(slots)
    expect(prepared.map(({ summary }) => summary)).toEqual(
      backup.map(summarizeDatabase)
    )
    expect(prepared[3].summary).toEqual({
      name: '予備データ 4',
      counts: {
        characters: 1,
        discs: 2,
        wengines: 1,
        teams: 1,
        optimizationConfigs: 1,
        generatedBuildLists: 1,
      },
    })
    expect(prepared[0].summary.counts).toEqual(
      Object.fromEntries(databaseSummaryCountKeys.map((key) => [key, 0]))
    )
    for (const { slot, entries, shadow } of prepared) {
      expect(entries['zzz_dbIndex']).toBe(String(slot))
      expect(entries['zzz_db_ver']).toBe(String(db.dbVer))
      expect(Object.keys(entries).every((key) => key.startsWith('zzz_'))).toBe(
        true
      )
      expect(JSON.parse(unzipFromB64Gzip(shadow))).toEqual(entries)
    }
    const restored = applyDriveRestore(makeDatabases('Local'), prepared)
    expect(exportsOf(restored)).toEqual(exportsOf(backup))
    expect(restored[3].chars.get('Anby')).toMatchObject({
      equippedDiscs: { '1': equipped },
      equippedWengine: wengineId,
    })
  })

  it('keeps preview read-only and restores active and inactive ZO data without touching GO or unrelated storage', async () => {
    const local = makeDatabases('Local', true)
    local[1].discs.new(disc)
    const unrelated = {
      dbIndex: '3',
      db_ver: '10',
      dbMeta: '{"name":"GO data"}',
      extraDatabase_1: 'GO shadow 1',
      extraDatabase_2: 'GO shadow 2',
      extraDatabase_3: 'GO shadow 3',
      extraDatabase_4: 'GO shadow 4',
      zzz_unrelatedPreference: 'unrelated preference',
    }
    for (const [key, value] of Object.entries(unrelated))
      localStorage.setItem(key, value)
    const before = browserStorage()
    const localSnapshot = await serializeDriveSnapshot(local)
    expect(unzipFromB64Gzip(localSnapshot)).not.toContain(
      unrelated.zzz_unrelatedPreference
    )
    const backup = makeDatabases('Backup')
    const inactiveDisc = backup[2].discs.new(disc)
    backup[1].wengines.new(initialWengine(allWengineKeys[0]))

    const prepared = await prepareDriveRestore(
      await serializeDriveSnapshot(backup)
    )
    if (!prepared) throw new Error('Expected a valid ZO snapshot')
    expect(browserStorage()).toEqual(before)
    expect(local[1].discs.keys).toHaveLength(1)

    const restored = applyDriveRestore(local, prepared)
    expect(exportsOf(restored)).toEqual(exportsOf(backup))
    const reloaded = reloadDatabases()
    expect(exportsOf(reloaded)).toEqual(exportsOf(backup))
    expect(reloaded[2].discs.get(inactiveDisc)?.setKey).toBe(disc.setKey)
    expect(localStorage.getItem('zzz_dbIndex')).toBe(String(activeSlot))
    expect(browserStorage()).toMatchObject(unrelated)
  })

  it('rejects malformed or foreign snapshots without changing stored ZO data', async () => {
    const local = makeDatabases('Local', true)
    const before = browserStorage()
    const localExports = exportsOf(local)
    const backup = makeDatabases('Backup')
    const snapshot = await serializeDriveSnapshot(backup)
    const json = unzipFromB64Gzip(snapshot)
    const envelope = JSON.parse(json)
    const original = envelope.databases[3].data
    const withSlotData = (data: unknown) => ({
      ...envelope,
      databases: [...envelope.databases.slice(0, 3), { slot: 4, data }],
    })
    const invalid = [
      json,
      '!!',
      btoa('not gzip'),
      ...[
        { ...envelope, format: 'Genshin Optimizer Database Backup' },
        { ...envelope, version: 2 },
        { ...envelope, databases: envelope.databases.slice(0, 3) },
        {
          ...envelope,
          databases: [...envelope.databases.slice(0, 3), envelope.databases[0]],
        },
        original,
        withSlotData({ format: 'GOOD', source: 'Genshin Optimizer' }),
        withSlotData({ ...original, dbVersion: Number.MAX_SAFE_INTEGER }),
        withSlotData({ ...original, wengines: {} }),
        withSlotData({
          ...original,
          wengines: [{ id: 'zzz_wengine_0', key: 'Invalid' }],
        }),
        withSlotData({
          ...original,
          discs: [{ ...disc, id: 'zzz_disc_0', setKey: 'Invalid' }],
        }),
        withSlotData({ ...original, discs: [{ ...disc, id: 'dbIndex' }] }),
        withSlotData({
          ...original,
          discs: [disc, disc].map((disc) => ({ ...disc, id: 'zzz_disc_0' })),
        }),
      ].map(compressToB64Gzip),
    ]
    for (const payload of invalid)
      await expect(prepareDriveRestore(payload)).resolves.toBeUndefined()
    expect(browserStorage()).toEqual(before)
    expect(exportsOf(local)).toEqual(localExports)
  })
})
