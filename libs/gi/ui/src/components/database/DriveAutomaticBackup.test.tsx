// @vitest-environment jsdom

import { useDriveSession } from '@genshin-optimizer/common/database-ui'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  automaticBackupSchedule,
  driveBackupHistory,
} from './automaticDriveBackup'
import {
  DriveAutomaticBackup,
  DriveBackupCard,
  DriveSessionProvider,
} from './DriveBackup'
import { serializeDriveSnapshot } from './driveSnapshot'
import {
  createDriveBackup,
  DriveRequestError,
  getStoredDriveSession,
  loadGoogleIdentity,
  storeDriveSession,
} from './googleDrive'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { date?: string }) =>
      values?.date ? `${key}: ${values.date}` : key,
  }),
}))

vi.mock('./googleDrive', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./googleDrive')>()
  const api = {
    ...actual.genshinDriveConfig.api,
    createDriveBackup: vi.fn(async () => {}),
    loadGoogleIdentity: vi.fn(),
  }
  return {
    ...actual,
    ...api,
    genshinDriveConfig: { ...actual.genshinDriveConfig, api },
  }
})

vi.mock('./driveSnapshot', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./driveSnapshot')>()),
  serializeDriveSnapshot: vi.fn(async () => 'snapshot'),
}))

const clientId = 'public-client-id'
const account = 'player@example.com'
const tomorrow = 24 * 60 * 60 * 1000

function cacheSession(email = account, expiresAt = Date.now() + 60_000) {
  storeDriveSession(clientId, { token: 'token', account: email, expiresAt })
}

function ConnectButton() {
  const drive = useDriveSession()
  return (
    <button
      type="button"
      onClick={() =>
        drive?.saveSession({
          token: 'fresh-token',
          account,
          expiresAt: Date.now() + 60_000,
        })
      }
    >
      Fetch token
    </button>
  )
}

function openPage(withSettings = false) {
  return render(
    <StrictMode>
      <DriveSessionProvider clientId={clientId}>
        <DriveAutomaticBackup />
        <ConnectButton />
        {withSettings && <DriveBackupCard />}
      </DriveSessionProvider>
    </StrictMode>
  )
}

async function runStartup() {
  await act(async () => vi.advanceTimersByTimeAsync(1000))
}

beforeEach(() => {
  vi.useFakeTimers()
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: async (
        name: string,
        _options: LockOptions,
        callback: LockGrantedCallback
      ) => callback({ name, mode: 'exclusive' }),
    },
  })
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  Reflect.deleteProperty(navigator, 'locks')
  vi.useRealTimers()
  vi.resetAllMocks()
})

describe('Drive automatic backups', () => {
  it('runs a due backup on opt-in without bypassing the cooldown on re-enable', async () => {
    cacheSession()
    openPage(true)
    const toggle = screen.getByLabelText<HTMLInputElement>(
      'driveBackup.automatic'
    )
    expect(toggle.checked).toBe(false)
    await runStartup()
    expect(createDriveBackup).not.toHaveBeenCalled()

    fireEvent.click(toggle)
    expect(toggle.checked).toBe(true)
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledExactlyOnceWith(
      'token',
      'snapshot',
      'Genshin Optimizer - Automatic Backup'
    )
    expect(loadGoogleIdentity).not.toHaveBeenCalled()

    fireEvent.click(toggle)
    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)
    expect(toggle.checked).toBe(true)
    await runStartup()
    expect(serializeDriveSnapshot).toHaveBeenCalledOnce()
    expect(createDriveBackup).toHaveBeenCalledOnce()
  })

  it('cancels preparing a backup if daily backup is turned off before upload', async () => {
    cacheSession()
    let finish!: (snapshot: string) => void
    vi.mocked(serializeDriveSnapshot).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      })
    )
    openPage(true)
    const toggle = screen.getByLabelText('driveBackup.automatic')
    fireEvent.click(toggle)
    await runStartup()
    expect(serializeDriveSnapshot).toHaveBeenCalledOnce()
    const signal = vi.mocked(serializeDriveSnapshot).mock.calls[0][1]
    expect(signal?.aborted).toBe(false)

    fireEvent.click(toggle)
    expect(signal?.aborted).toBe(true)
    await act(async () => finish('snapshot'))
    expect(createDriveBackup).not.toHaveBeenCalled()
  })

  it('checks on a fresh token and shows the timestamp and toast only after success', async () => {
    automaticBackupSchedule.setEnabledAccount(localStorage, clientId, account)
    let complete!: () => void
    vi.mocked(createDriveBackup).mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve
      })
    )
    openPage(true)
    await runStartup()
    expect(createDriveBackup).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Fetch token' }))
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledExactlyOnceWith(
      'fresh-token',
      'snapshot',
      'Genshin Optimizer - Automatic Backup'
    )
    expect(screen.queryByText('driveBackup.automaticSaved')).toBeNull()
    expect(
      driveBackupHistory.getLastBackup(localStorage, clientId)
    ).toBeUndefined()

    const completedAt = Date.now()
    await act(async () => complete())
    expect(screen.getByRole('status').textContent).toBe(
      'driveBackup.automaticSaved'
    )
    expect(driveBackupHistory.getLastBackup(localStorage, clientId)).toEqual({
      kind: 'automatic',
      completedAt,
    })
    expect(
      screen.getByText(
        `driveBackup.lastAutomaticBackup: ${new Date(completedAt).toLocaleString()}`
      )
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Fetch token' }))
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledTimes(1)
  })

  it('shares the rolling 24-hour cooldown across page openings', async () => {
    automaticBackupSchedule.setEnabledAccount(localStorage, clientId, account)
    cacheSession()
    const page = openPage()
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledTimes(1)

    page.unmount()
    const sameDay = openPage()
    await runStartup()
    expect(serializeDriveSnapshot).toHaveBeenCalledTimes(1)
    sameDay.unmount()
    vi.setSystemTime(Date.now() + tomorrow - 2000)
    cacheSession()
    openPage()
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledTimes(2)
  })

  it.each([
    'expired',
    'different account',
  ] as const)('skips startup with an %s session', async (reason) => {
    automaticBackupSchedule.setEnabledAccount(localStorage, clientId, account)
    if (reason === 'expired') {
      cacheSession(account, Date.now() + 10)
      vi.advanceTimersByTime(20)
    } else cacheSession('other@example.com')
    openPage()
    await runStartup()
    expect(serializeDriveSnapshot).not.toHaveBeenCalled()
    expect(createDriveBackup).not.toHaveBeenCalled()
    expect(loadGoogleIdentity).not.toHaveBeenCalled()
  })

  it('clears a rejected token without prompting or losing the opt-in', async () => {
    automaticBackupSchedule.setEnabledAccount(localStorage, clientId, account)
    cacheSession()
    vi.mocked(createDriveBackup).mockRejectedValueOnce(
      new DriveRequestError(401)
    )
    openPage()
    await runStartup()
    expect(createDriveBackup).toHaveBeenCalledTimes(1)
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expect(screen.queryByText('driveBackup.automaticSaved')).toBeNull()
    expect(
      driveBackupHistory.getLastBackup(localStorage, clientId)
    ).toBeUndefined()
    expect(
      automaticBackupSchedule.getEnabledAccount(localStorage, clientId)
    ).toBe(account)
    expect(loadGoogleIdentity).not.toHaveBeenCalled()
  })
})
