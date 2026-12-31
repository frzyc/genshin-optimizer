import { type BackupCompletion, createBackupHistory } from './backupHistory'

function setup() {
  const history = createBackupHistory('app')
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
  return { history, storage }
}

describe('backup history', () => {
  it('stores only the latest completion, regardless of kind or account', () => {
    const { history, storage } = setup()
    const manual = {
      kind: 'manual',
      completedAt: 0,
      email: 'first@example.com',
      token: 'not persisted',
    } as const
    const automatic = {
      kind: 'automatic',
      completedAt: 8.64e15,
      email: 'second@example.com',
    } as const
    const readOnly = { getItem: storage.getItem }
    const writeOnly = { setItem: storage.setItem }

    expect(history.getLastBackup(readOnly, 'client')).toBeUndefined()
    history.recordBackup(writeOnly, 'client', manual)
    expect(JSON.parse(storage.getItem(history.storageKey('client'))!)).toEqual({
      kind: 'manual',
      completedAt: 0,
    })
    expect(history.getLastBackup(readOnly, 'client')).toEqual({
      kind: 'manual',
      completedAt: 0,
    })

    history.recordBackup(writeOnly, 'client', automatic)
    expect(
      createBackupHistory('app').getLastBackup(readOnly, 'client')
    ).toEqual({
      kind: 'automatic',
      completedAt: 8.64e15,
    })
  })

  it('isolates app namespaces and OAuth clients without separator collisions', () => {
    const { history, storage } = setup()
    const completion: BackupCompletion = { kind: 'manual', completedAt: 123 }
    history.recordBackup(storage, 'client', completion)
    expect(history.getLastBackup(storage, 'other-client')).toBeUndefined()
    expect(
      createBackupHistory('other-app').getLastBackup(storage, 'client')
    ).toBeUndefined()
    expect(history.storageKey('other:client')).not.toBe(
      createBackupHistory('app:other').storageKey('client')
    )
  })

  it.each([
    '',
    '{',
    'null',
    '[]',
    '{"kind":"manual"}',
    '{"completedAt":123}',
    '{"kind":"other","completedAt":123}',
    '{"kind":"manual","completedAt":"123"}',
    '{"kind":"manual","completedAt":null}',
    '{"kind":"manual","completedAt":-1}',
    '{"kind":"manual","completedAt":1e309}',
    '{"kind":"manual","completedAt":8640000000000001}',
  ])('ignores malformed or invalid stored values: %s', (value) => {
    const { history, storage } = setup()
    storage.setItem(history.storageKey('client'), value)
    expect(history.getLastBackup(storage, 'client')).toBeUndefined()
  })

  it('does not overwrite a valid completion with an invalid timestamp', () => {
    const { history, storage } = setup()
    const completion: BackupCompletion = { kind: 'manual', completedAt: 123 }
    history.recordBackup(storage, 'client', completion)
    history.recordBackup(storage, 'client', {
      kind: 'automatic',
      completedAt: Number.NaN,
    })
    expect(history.getLastBackup(storage, 'client')).toEqual(completion)
  })

  it('handles blocked storage reads and writes', () => {
    const history = createBackupHistory('app')
    function blocked(): never {
      throw new Error('Storage blocked')
    }
    expect(
      history.getLastBackup({ getItem: blocked }, 'client')
    ).toBeUndefined()
    expect(() =>
      history.recordBackup({ setItem: blocked }, 'client', {
        kind: 'manual',
        completedAt: 123,
      })
    ).not.toThrow()
  })
})
