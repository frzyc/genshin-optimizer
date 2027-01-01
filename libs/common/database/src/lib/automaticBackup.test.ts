import { createAutomaticBackupSchedule } from './automaticBackup'

const dayMs = 24 * 60 * 60 * 1000
const account = ' First@Example.com '
const start = Date.UTC(2026, 0, 1, 23, 59)

function setup() {
  const schedule = createAutomaticBackupSchedule('app')
  const values = new Map<string, string>()
  const storage = {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => values.set(key, value)),
  }
  const held = new Set<string>()
  const requests = vi.fn()
  const locks: Pick<LockManager, 'request'> = {
    async request<T>(
      name: string,
      options: LockOptions | LockGrantedCallback<T>,
      callback?: LockGrantedCallback<T>
    ): Promise<Awaited<T>> {
      requests(name, options)
      const granted = typeof options === 'function' ? options : callback!
      if (held.has(name)) return await granted(null)
      held.add(name)
      try {
        return await granted({ name, mode: 'exclusive' })
      } finally {
        held.delete(name)
      }
    },
  }
  const controller = new AbortController()
  const args = {
    clientId: 'client',
    account,
    storage,
    locks,
    signal: controller.signal,
    canBackup: vi.fn(() => true),
    prepare: vi.fn().mockResolvedValue('snapshot'),
    upload: vi.fn().mockResolvedValue(undefined),
  }
  return { schedule, storage, requests, controller, args }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(start)
})
afterEach(() => vi.useRealTimers())

describe('automatic backup schedule', () => {
  it('requires opt-in for the current account and current permission to back up', async () => {
    const { schedule, storage, args } = setup()
    await schedule.run(args)
    expect(
      schedule.setEnabledAccount(storage, args.clientId, args.account)
    ).toBe(true)
    expect(schedule.getEnabledAccount(storage, args.clientId)).toBe(
      'first@example.com'
    )
    await schedule.run({ ...args, account: 'other@example.com' })
    args.canBackup.mockReturnValueOnce(false)
    await schedule.run(args)
    expect(args.prepare).not.toHaveBeenCalled()
    expect(args.upload).not.toHaveBeenCalled()
  })

  it('reserves immediately before upload and is due again after a rolling 24 hours', async () => {
    const { schedule, storage, requests, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    storage.setItem.mockClear()
    const reservationTime = start + 120_000
    args.prepare.mockImplementationOnce(async () => {
      expect(storage.setItem).not.toHaveBeenCalled()
      vi.setSystemTime(reservationTime)
      return 'prepared snapshot'
    })
    args.upload.mockImplementationOnce(async () => {
      expect(storage.setItem).toHaveBeenCalledTimes(1)
    })

    await schedule.run(args)
    expect(requests).toHaveBeenCalledWith(schedule.storageKey(args.clientId), {
      ifAvailable: true,
    })
    expect(args.upload).toHaveBeenCalledWith('prepared snapshot')
    vi.setSystemTime(reservationTime + dayMs - 1)
    await schedule.run(args)
    expect(args.prepare).toHaveBeenCalledTimes(1)
    vi.setSystemTime(reservationTime + dayMs)
    await schedule.run(args)
    expect(args.upload).toHaveBeenCalledTimes(2)
  })

  it('rechecks the cooldown if the clock moves back during preparation', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    await schedule.run(args)
    vi.setSystemTime(start + dayMs)
    storage.setItem.mockClear()
    args.prepare.mockImplementationOnce(async () => {
      vi.setSystemTime(start + dayMs - 1)
      return 'prepared snapshot'
    })

    await schedule.run(args)
    expect(args.prepare).toHaveBeenCalledTimes(2)
    expect(args.upload).toHaveBeenCalledTimes(1)
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('holds the nonblocking lock through preparation and upload', async () => {
    const { schedule, storage, args } = setup()
    const otherTab = createAutomaticBackupSchedule('app')
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    args.prepare.mockImplementationOnce(async () => {
      await otherTab.run(args)
      return 'prepared snapshot'
    })
    args.upload.mockImplementationOnce(async () => {
      vi.setSystemTime(start + dayMs)
      await otherTab.run(args)
    })
    await schedule.run(args)
    expect(args.prepare).toHaveBeenCalledTimes(1)
    expect(args.upload).toHaveBeenCalledTimes(1)
    await otherTab.run(args)
    expect(args.upload).toHaveBeenCalledTimes(2)
  })

  it('skips if Web Locks are missing or the request is rejected', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    await schedule.run({ ...args, locks: undefined })
    await schedule.run({
      ...args,
      locks: { request: () => Promise.reject(new Error('Web Locks blocked')) },
    })
    expect(args.prepare).not.toHaveBeenCalled()
    expect(args.upload).not.toHaveBeenCalled()
  })

  it.each([
    'abort',
    'opt out',
    'lose permission',
  ] as const)('does not reserve or upload if eligibility changes during prepare: %s', async (change) => {
    const { schedule, storage, controller, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    args.prepare.mockImplementationOnce(async () => {
      if (change === 'abort') controller.abort()
      else if (change === 'opt out')
        schedule.setEnabledAccount(storage, args.clientId)
      else args.canBackup.mockReturnValue(false)
      storage.setItem.mockClear()
      return 'prepared snapshot'
    })
    await schedule.run(args)
    expect(args.prepare).toHaveBeenCalledTimes(1)
    expect(args.upload).not.toHaveBeenCalled()
    expect(storage.setItem).not.toHaveBeenCalled()

    schedule.setEnabledAccount(storage, args.clientId, args.account)
    args.canBackup.mockReturnValue(true)
    await schedule.run({ ...args, signal: undefined })
    expect(args.upload).toHaveBeenCalledTimes(1)
  })

  it('does not clobber an opt-out when reserving an upload', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    const otherTab = {
      ...storage,
      setItem: (key: string, value: string) => {
        schedule.setEnabledAccount(storage, args.clientId)
        storage.setItem(key, value)
      },
    }
    await schedule.run({ ...args, storage: otherTab })
    expect(schedule.getEnabledAccount(storage, args.clientId)).toBeUndefined()
    expect(args.upload).not.toHaveBeenCalled()
  })

  it('preserves the cooldown through opt-out and account switches, but isolates keys', async () => {
    const { schedule, storage, args } = setup()
    const otherApp = createAutomaticBackupSchedule('other app')
    const otherClient = { ...args, clientId: 'other client' }
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    await schedule.run(args)
    expect(schedule.setEnabledAccount(storage, args.clientId)).toBe(true)
    expect(schedule.getEnabledAccount(storage, args.clientId)).toBeUndefined()
    expect(otherApp.getEnabledAccount(storage, args.clientId)).toBeUndefined()
    expect(
      schedule.getEnabledAccount(storage, otherClient.clientId)
    ).toBeUndefined()

    const switched = { ...args, account: 'second@example.com' }
    schedule.setEnabledAccount(storage, switched.clientId, switched.account)
    await schedule.run(switched)
    expect(args.upload).toHaveBeenCalledTimes(1)

    otherApp.setEnabledAccount(storage, args.clientId, args.account)
    schedule.setEnabledAccount(
      storage,
      otherClient.clientId,
      otherClient.account
    )
    await otherApp.run(args)
    await schedule.run(otherClient)
    expect(args.upload).toHaveBeenCalledTimes(3)

    vi.setSystemTime(start + dayMs)
    await schedule.run(switched)
    expect(args.upload).toHaveBeenCalledTimes(4)
  })

  it('propagates preparation errors without using the cooldown', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    const error = new Error('prepare failed')
    args.prepare.mockRejectedValueOnce(error)
    await expect(schedule.run(args)).rejects.toBe(error)
    expect(args.upload).not.toHaveBeenCalled()
    await schedule.run(args)
    expect(args.upload).toHaveBeenCalledTimes(1)
  })

  it('propagates upload errors but retains the reservation', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    const error = new Error('upload failed')
    args.upload.mockRejectedValueOnce(error)
    await expect(schedule.run(args)).rejects.toBe(error)
    await schedule.run(args)
    expect(args.prepare).toHaveBeenCalledTimes(1)
    expect(args.upload).toHaveBeenCalledTimes(1)
  })

  it('skips when storage reads are blocked and does not clobber the record', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    storage.setItem.mockClear()
    storage.getItem.mockImplementation(() => {
      throw new Error('Read blocked')
    })
    expect(schedule.getEnabledAccount(storage, args.clientId)).toBeUndefined()
    expect(
      schedule.setEnabledAccount(storage, args.clientId, args.account)
    ).toBe(false)
    expect(storage.setItem).not.toHaveBeenCalled()
    await schedule.run(args)
    expect(args.prepare).not.toHaveBeenCalled()
    expect(args.upload).not.toHaveBeenCalled()
  })

  it('does not upload when storage writes are blocked', async () => {
    const { schedule, storage, args } = setup()
    schedule.setEnabledAccount(storage, args.clientId, args.account)
    storage.setItem.mockImplementation(() => {
      throw new Error('Write blocked')
    })
    expect(schedule.setEnabledAccount(storage, args.clientId)).toBe(false)
    await schedule.run(args)
    expect(args.upload).not.toHaveBeenCalled()
  })
})
