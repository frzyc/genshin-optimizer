import {
  compressToB64Gzip,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'
import type { DatabaseSnapshotRequest } from './databaseSnapshot'
import {
  createDatabaseSnapshotWorker,
  DATABASE_SNAPSHOT_SLOTS,
  processDatabaseSnapshotRequest,
} from './databaseSnapshot'

const format = 'Genshin Optimizer Database Backup'
const databases = DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
  name: `備份 ${slot}`,
}))
const wire = {
  format,
  version: 1,
  databases: DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
    slot,
    data: databases[slot - 1],
  })),
}

function process(request: DatabaseSnapshotRequest) {
  return processDatabaseSnapshotRequest(request, format, (slot, data) => ({
    entries: { [`db_${slot}`]: JSON.stringify(data) },
    summary: { label: `Slot ${slot}` },
  }))
}

describe('database snapshot codec', () => {
  it('encodes the existing gzip/Base64 wire format in canonical slot order', () => {
    const response = process({ type: 'encode', databases })
    expect(response.type).toBe('encoded')
    if (response.type !== 'encoded') return
    expect(JSON.parse(unzipFromB64Gzip(response.snapshot))).toEqual(wire)
  })

  it('prepares an unordered snapshot in canonical order and compresses its entries', () => {
    const response = process({
      type: 'prepare',
      snapshot: compressToB64Gzip({
        ...wire,
        databases: [...wire.databases].reverse(),
      }),
    })
    expect(response.type).toBe('prepared')
    if (response.type !== 'prepared') return
    expect(response.slots.map(({ slot }) => slot)).toEqual(
      DATABASE_SNAPSHOT_SLOTS
    )
    for (const { slot, entries, shadow, summary } of response.slots) {
      expect(summary).toEqual({ label: `Slot ${slot}` })
      expect(entries).toEqual({
        [`db_${slot}`]: JSON.stringify(databases[slot - 1]),
      })
      expect(JSON.parse(unzipFromB64Gzip(shadow))).toEqual(entries)
    }
  })

  it.each([
    ['wrong format', { ...wire, format: 'Other' }],
    ['wrong version', { ...wire, version: 2 }],
    ['missing slot', { ...wire, databases: wire.databases.slice(0, 3) }],
    [
      'duplicate slot',
      {
        ...wire,
        databases: [...wire.databases.slice(0, 3), wire.databases[0]],
      },
    ],
    [
      'out-of-range slot',
      {
        ...wire,
        databases: [...wire.databases.slice(0, 3), { slot: 5, data: {} }],
      },
    ],
    [
      'missing data',
      { ...wire, databases: [...wire.databases.slice(0, 3), { slot: 4 }] },
    ],
  ])('rejects %s before invoking the adapter', (_, payload) => {
    const prepareSlot = vi.fn(() => ({ entries: {} }))
    expect(
      processDatabaseSnapshotRequest(
        { type: 'prepare', snapshot: compressToB64Gzip(payload) },
        format,
        prepareSlot
      )
    ).toMatchObject({ type: 'error' })
    expect(prepareSlot).not.toHaveBeenCalled()
  })

  it('returns errors for corrupt snapshots, invalid exports, and adapter failures', () => {
    expect(process({ type: 'prepare', snapshot: '!' })).toMatchObject({
      type: 'error',
    })
    expect(
      process({ type: 'encode', databases: databases.slice(1) })
    ).toMatchObject({ type: 'error' })
    const circular = { self: {} }
    circular.self = circular
    expect(
      process({ type: 'encode', databases: [circular, ...databases.slice(1)] })
    ).toMatchObject({ type: 'error' })
    expect(
      processDatabaseSnapshotRequest(
        { type: 'prepare', snapshot: compressToB64Gzip(wire) },
        format,
        () => {
          throw new Error('Invalid slot data')
        }
      )
    ).toEqual({ type: 'error', message: 'Invalid slot data' })
  })
})

function mockWorker() {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    onerror: null as ((event: { message: string }) => void) | null,
    onmessageerror: null as (() => void) | null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  }
  return worker
}

describe('database snapshot worker', () => {
  function setup() {
    const worker = mockWorker()
    const createWorker = vi.fn(() => worker as unknown as Worker)
    return {
      worker,
      createWorker,
      ...createDatabaseSnapshotWorker(createWorker),
    }
  }

  it('uses a fresh worker per request and returns prepared slots', async () => {
    const encoder = mockWorker()
    const preparer = mockWorker()
    const createWorker = vi
      .fn()
      .mockReturnValueOnce(encoder as unknown as Worker)
      .mockReturnValueOnce(preparer as unknown as Worker)
    const { encode, prepare } = createDatabaseSnapshotWorker(createWorker)

    const encoded = encode(databases)
    expect(encoder.postMessage).toHaveBeenCalledWith({
      type: 'encode',
      databases,
    })
    encoder.onmessage?.({ data: { type: 'encoded', snapshot: 'backup' } })
    await expect(encoded).resolves.toBe('backup')

    const snapshot = compressToB64Gzip(wire)
    const prepared = prepare(snapshot)
    expect(preparer.postMessage).toHaveBeenCalledWith({
      type: 'prepare',
      snapshot,
    })
    const data = process({ type: 'prepare', snapshot })
    preparer.onmessage?.({ data })
    expect(data.type).toBe('prepared')
    if (data.type !== 'prepared') return
    await expect(prepared).resolves.toEqual(data.slots)
    expect(encoder.terminate).toHaveBeenCalledOnce()
    expect(preparer.terminate).toHaveBeenCalledOnce()
  })

  it('distinguishes an invalid payload from a malformed reply', async () => {
    const invalid = setup()
    const result = invalid.prepare('bad snapshot')
    invalid.worker.onmessage?.({
      data: { type: 'error', message: 'Invalid snapshot' },
    })
    await expect(result).resolves.toBeUndefined()
    expect(invalid.worker.terminate).toHaveBeenCalledOnce()

    const malformed = setup()
    const response = malformed.prepare('backup')
    malformed.worker.onmessage?.({ data: { type: 'prepared', slots: [] } })
    await expect(response).rejects.toThrow(
      'Unexpected database snapshot worker response'
    )
    expect(malformed.worker.terminate).toHaveBeenCalledOnce()
  })

  it('rejects encode errors reported by the worker', async () => {
    const { encode, worker } = setup()
    const result = encode([])
    worker.onmessage?.({
      data: { type: 'error', message: 'Expected exactly four databases' },
    })
    await expect(result).rejects.toThrow('Expected exactly four databases')
    expect(worker.terminate).toHaveBeenCalledOnce()
  })

  it.each([
    'error',
    'messageerror',
    'postMessage',
  ] as const)('rejects and terminates on %s', async (failure) => {
    const { prepare, worker } = setup()
    if (failure === 'postMessage')
      worker.postMessage.mockImplementation(() => {
        throw new Error('Posting failed')
      })
    const result = prepare('backup')
    if (failure === 'error') worker.onerror?.({ message: 'Worker failed' })
    if (failure === 'messageerror') worker.onmessageerror?.()
    await expect(result).rejects.toThrow()
    expect(worker.terminate).toHaveBeenCalledOnce()
  })

  it('rejects if the factory throws', async () => {
    const { prepare } = createDatabaseSnapshotWorker(() => {
      throw new Error('Startup failed')
    })
    await expect(prepare('backup')).rejects.toThrow('Startup failed')
  })

  it('does not start an already aborted request, and terminates an in-flight abort', async () => {
    const { encode, prepare, createWorker, worker } = setup()
    const controller = new AbortController()
    const result = prepare('backup', controller.signal)
    controller.abort()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })
    await expect(encode(databases, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
    expect(createWorker).toHaveBeenCalledOnce()
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(worker.onmessage).toBeNull()
    expect(worker.onerror).toBeNull()
    expect(worker.onmessageerror).toBeNull()
  })

  it('rejects and terminates if the worker never replies', async () => {
    vi.useFakeTimers()
    try {
      const { prepare, worker } = setup()
      const rejected = expect(prepare('backup')).rejects.toThrow('timed out')
      await vi.runAllTimersAsync()
      await rejected
      expect(worker.terminate).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })
})
