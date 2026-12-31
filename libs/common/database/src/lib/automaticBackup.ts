const dayMs = 24 * 60 * 60 * 1000

type ReadStorage = Pick<Storage, 'getItem'>
type WriteStorage = Pick<Storage, 'getItem' | 'setItem'>

type RunOptions = {
  clientId: string
  account: string
  storage: WriteStorage
  locks?: Pick<LockManager, 'request'> | undefined
  signal?: AbortSignal | undefined
  canBackup: () => boolean
  prepare: () => Promise<string>
  upload: (snapshot: string) => Promise<void>
}

function normalizeAccount(account: string): string | undefined {
  return account.trim().toLowerCase() || undefined
}

function readValue(
  storage: ReadStorage,
  key: string
): string | null | undefined {
  try {
    return storage.getItem(key)
  } catch {
    return undefined
  }
}

function writeValue(
  storage: WriteStorage,
  key: string,
  value: string
): boolean {
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function createAutomaticBackupSchedule(namespace: string) {
  function storageKey(clientId: string): string {
    return `automaticBackup:${JSON.stringify([namespace, clientId])}`
  }

  function getEnabledAccount(
    storage: ReadStorage,
    clientId: string
  ): string | undefined {
    return normalizeAccount(readValue(storage, storageKey(clientId)) ?? '')
  }

  function setEnabledAccount(
    storage: WriteStorage,
    clientId: string,
    account?: string
  ): boolean {
    const key = storageKey(clientId)
    if (readValue(storage, key) === undefined) return false
    return writeValue(storage, key, normalizeAccount(account ?? '') ?? '')
  }

  async function run({
    clientId,
    account,
    storage,
    locks,
    signal,
    canBackup,
    prepare,
    upload,
  }: RunOptions): Promise<void> {
    const enabledAccount = normalizeAccount(account)
    if (!locks || !enabledAccount || signal?.aborted) return
    const key = storageKey(clientId)
    // Reserving an upload must never overwrite an opt-out from another tab.
    const attemptKey = `${key}:lastAttempt`
    const hasPermission = () =>
      !signal?.aborted &&
      getEnabledAccount(storage, clientId) === enabledAccount &&
      canBackup()
    const isDue = (now: number) => {
      const stored = readValue(storage, attemptKey)
      if (stored === null) return true
      const lastAttempt = Number(stored)
      return (
        !!stored &&
        Number.isFinite(lastAttempt) &&
        lastAttempt >= 0 &&
        now - lastAttempt >= dayMs
      )
    }

    let acquired = false
    try {
      await locks.request(key, { ifAvailable: true }, async (lock) => {
        if (!lock) return
        acquired = true
        if (!isDue(Date.now()) || !hasPermission()) return
        const snapshot = await prepare()
        const now = Date.now()
        if (!isDue(now) || !hasPermission()) return
        // A failed upload may still have reached the destination.
        if (writeValue(storage, attemptKey, String(now)) && hasPermission())
          await upload(snapshot)
      })
    } catch (error) {
      // An unavailable lock is a skip; failures inside the lock are not.
      if (acquired) throw error
    }
  }

  return { storageKey, getEnabledAccount, setEnabledAccount, run }
}
