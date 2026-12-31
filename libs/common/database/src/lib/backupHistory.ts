export type BackupCompletion = {
  kind: 'automatic' | 'manual'
  completedAt: number
}

function validateCompletion(value: unknown): BackupCompletion | undefined {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('kind' in value) ||
    !('completedAt' in value)
  )
    return undefined

  const { kind, completedAt } = value
  if (
    (kind !== 'automatic' && kind !== 'manual') ||
    typeof completedAt !== 'number' ||
    !Number.isFinite(completedAt) ||
    completedAt < 0 ||
    Number.isNaN(new Date(completedAt).getTime())
  )
    return undefined

  return { kind, completedAt }
}

export function createBackupHistory(namespace: string) {
  function storageKey(clientId: string): string {
    return `backupHistory:${JSON.stringify([namespace, clientId])}`
  }

  function getLastBackup(
    storage: Pick<Storage, 'getItem'>,
    clientId: string
  ): BackupCompletion | undefined {
    try {
      const stored = storage.getItem(storageKey(clientId))
      return stored === null
        ? undefined
        : validateCompletion(JSON.parse(stored))
    } catch {
      return undefined
    }
  }

  function recordBackup(
    storage: Pick<Storage, 'setItem'>,
    clientId: string,
    completion: BackupCompletion
  ): void {
    try {
      const validated = validateCompletion(completion)
      if (validated)
        storage.setItem(storageKey(clientId), JSON.stringify(validated))
    } catch {
      // Persistence is best-effort; the caller can still show the completion.
    }
  }

  return { storageKey, getLastBackup, recordBackup }
}
