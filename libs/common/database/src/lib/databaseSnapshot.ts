import {
  compressToB64Gzip,
  unzipFromB64Gzip,
} from '@genshin-optimizer/common/util'

export const DATABASE_SNAPSHOT_SLOTS = [1, 2, 3, 4] as const
export type DatabaseSnapshotSlot = (typeof DATABASE_SNAPSHOT_SLOTS)[number]

export type PreparedDatabaseSnapshotSlot = {
  slot: DatabaseSnapshotSlot
  entries: Record<string, string>
  shadow: string
}

export type DatabaseSnapshotRequest =
  | { type: 'encode'; databases: readonly object[] }
  | { type: 'prepare'; snapshot: string }

export type DatabaseSnapshotResponse<
  Slot extends PreparedDatabaseSnapshotSlot = PreparedDatabaseSnapshotSlot,
> =
  | { type: 'encoded'; snapshot: string }
  | { type: 'prepared'; slots: Slot[] }
  | { type: 'error'; message: string }

const SNAPSHOT_VERSION = 1
const WORKER_RESPONSE_TIMEOUT_MS = 60_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isSlot(value: unknown): value is DatabaseSnapshotSlot {
  return DATABASE_SNAPSHOT_SLOTS.some((slot) => slot === value)
}

export function processDatabaseSnapshotRequest<
  T extends Pick<PreparedDatabaseSnapshotSlot, 'entries'>,
>(
  request: DatabaseSnapshotRequest,
  format: string,
  prepareSlot: (slot: DatabaseSnapshotSlot, data: unknown) => T
): DatabaseSnapshotResponse<PreparedDatabaseSnapshotSlot & T> {
  try {
    switch (request?.type) {
      case 'encode': {
        if (
          !Array.isArray(request.databases) ||
          request.databases.length !== DATABASE_SNAPSHOT_SLOTS.length
        )
          throw new Error('Expected exactly four databases')

        const databases = DATABASE_SNAPSHOT_SLOTS.map((slot) => {
          const data = request.databases[slot - 1]
          if (data === null || typeof data !== 'object')
            throw new Error(`Invalid database for slot ${slot}`)
          return { slot, data }
        })
        return {
          type: 'encoded',
          snapshot: compressToB64Gzip({
            format,
            version: SNAPSHOT_VERSION,
            databases,
          }),
        }
      }
      case 'prepare': {
        if (typeof request.snapshot !== 'string')
          throw new Error('Expected a database snapshot string')

        const snapshot: unknown = JSON.parse(unzipFromB64Gzip(request.snapshot))
        if (!isRecord(snapshot))
          throw new Error('Invalid database snapshot envelope')
        const { format: snapshotFormat, version, databases } = snapshot
        if (
          snapshotFormat !== format ||
          version !== SNAPSHOT_VERSION ||
          !Array.isArray(databases) ||
          databases.length !== DATABASE_SNAPSHOT_SLOTS.length
        )
          throw new Error('Invalid database snapshot envelope')

        // Validate the full slot layout before calling the application adapter.
        const bySlot = new Map<DatabaseSnapshotSlot, unknown>()
        for (const entry of databases) {
          if (!isRecord(entry))
            throw new Error('Invalid database snapshot slot')
          const { slot, data } = entry
          if (!isSlot(slot) || bySlot.has(slot) || data === undefined)
            throw new Error('Invalid or duplicate database snapshot slot')
          bySlot.set(slot, data)
        }

        const slots = DATABASE_SNAPSHOT_SLOTS.map((slot) => {
          const prepared = prepareSlot(slot, bySlot.get(slot))
          return {
            ...prepared,
            slot,
            shadow: compressToB64Gzip(prepared.entries),
          }
        })
        return { type: 'prepared', slots }
      }
      default:
        throw new Error('Unknown database snapshot request')
    }
  } catch (error) {
    return {
      type: 'error',
      message:
        error instanceof Error ? error.message : 'Invalid database snapshot',
    }
  }
}

function isPreparedSlots(
  value: unknown
): value is PreparedDatabaseSnapshotSlot[] {
  return (
    Array.isArray(value) &&
    value.length === DATABASE_SNAPSHOT_SLOTS.length &&
    DATABASE_SNAPSHOT_SLOTS.every((slot, index) => {
      const entry: unknown = value[index]
      return (
        isRecord(entry) &&
        entry['slot'] === slot &&
        isRecord(entry['entries']) &&
        typeof entry['shadow'] === 'string'
      )
    })
  )
}

/** Uses a fresh worker for every request and terminates it when the request settles. */
export function createDatabaseSnapshotWorker(createWorker: () => Worker) {
  function run(request: DatabaseSnapshotRequest, signal?: AbortSignal) {
    return new Promise<unknown>((resolve, reject) => {
      signal?.throwIfAborted()
      const worker = createWorker()
      let timeout: ReturnType<typeof setTimeout> | undefined

      function cleanup() {
        clearTimeout(timeout)
        signal?.removeEventListener('abort', onAbort)
        worker.onmessage = null
        worker.onerror = null
        worker.onmessageerror = null
        worker.terminate()
      }

      function fail(error: unknown) {
        cleanup()
        reject(error)
      }

      function onAbort() {
        fail(signal?.reason)
      }

      try {
        worker.onmessage = ({ data }) => {
          cleanup()
          resolve(data)
        }
        worker.onerror = ({ message }) => {
          fail(new Error(message || 'Database snapshot worker failed'))
        }
        worker.onmessageerror = () => {
          fail(
            new Error('Could not read the database snapshot worker response')
          )
        }
        signal?.addEventListener('abort', onAbort, { once: true })
        if (signal?.aborted) {
          onAbort()
          return
        }
        timeout = setTimeout(
          () => fail(new Error('Database snapshot worker timed out')),
          WORKER_RESPONSE_TIMEOUT_MS
        )
        worker.postMessage(request)
      } catch (error) {
        fail(error)
      }
    })
  }

  return {
    async encode(
      databases: readonly object[],
      signal?: AbortSignal
    ): Promise<string> {
      const response = await run({ type: 'encode', databases }, signal)
      if (isRecord(response)) {
        const { type, snapshot, message } = response
        if (type === 'encoded' && typeof snapshot === 'string') return snapshot
        if (type === 'error' && typeof message === 'string')
          throw new Error(message)
      }
      throw new Error('Unexpected database snapshot worker response')
    },
    async prepare(
      snapshot: string,
      signal?: AbortSignal
    ): Promise<PreparedDatabaseSnapshotSlot[] | undefined> {
      const response = await run({ type: 'prepare', snapshot }, signal)
      if (isRecord(response)) {
        const { type, slots, message } = response
        if (type === 'prepared' && isPreparedSlots(slots)) return slots
        if (type === 'error' && typeof message === 'string') return undefined
      }
      throw new Error('Unexpected database snapshot worker response')
    },
  }
}
