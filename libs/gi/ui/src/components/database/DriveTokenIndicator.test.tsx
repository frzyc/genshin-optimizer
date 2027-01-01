// @vitest-environment jsdom

import {
  DriveReconnectButton,
  DriveTokenIndicator,
  useDriveSession,
} from '@genshin-optimizer/common/database-ui'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { driveBackupHistory } from './automaticDriveBackup'
import { DriveSessionProvider } from './DriveBackup'
import {
  connectGoogleDrive,
  DRIVE_ACCOUNT_STORAGE_KEY,
  DRIVE_SESSION_STORAGE_KEY,
  DriveAccountMismatchError,
  type DriveSession,
  getStoredDriveSession,
  loadGoogleIdentity,
  rememberDriveAccount,
  storeDriveSession,
} from './googleDrive'

vi.mock('./googleDrive', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./googleDrive')>()
  const api = {
    ...actual.genshinDriveConfig.api,
    connectGoogleDrive: vi.fn(),
    loadGoogleIdentity: vi.fn(async () => {}),
  }
  return {
    ...actual,
    ...api,
    genshinDriveConfig: { ...actual.genshinDriveConfig, api },
  }
})

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { date?: string }) =>
      values?.date ? `${key}: ${values.date}` : key,
  }),
}))

const clientId = 'public-client-id'
const active = 'driveBackup.tokenActive'
const inactive = 'driveBackup.tokenInactive'
const reconnect = 'driveBackup.reconnect'
const account = 'player@example.com'

function SessionActions() {
  const drive = useDriveSession()
  return (
    <>
      <button
        type="button"
        onClick={() =>
          drive?.saveSession({ token: 'token', expiresAt: Date.now() + 1000 })
        }
      >
        Connect
      </button>
      <button type="button" onClick={() => drive?.clearSession()}>
        Forget
      </button>
    </>
  )
}

function renderIndicators() {
  render(
    <DriveSessionProvider clientId={clientId}>
      <DriveTokenIndicator />
      <DriveReconnectButton iconOnly />
      <DriveTokenIndicator showLabel />
      <DriveReconnectButton />
      <SessionActions />
    </DriveSessionProvider>
  )
}

function expectStatus(status: string) {
  expect(screen.getByRole('img', { name: status })).toBeTruthy()
  expect(screen.getByText(status)).toBeTruthy()
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.resetAllMocks()
})

describe('Drive token indicators', () => {
  it('updates both indicators when a session is saved or cleared', () => {
    renderIndicators()
    expectStatus(inactive)
    fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
    expectStatus(active)
    fireEvent.click(screen.getByRole('button', { name: 'Forget' }))
    expectStatus(inactive)
  })

  it('offers to reconnect a saved account when the cached session expires, without prompting', async () => {
    vi.useFakeTimers()
    const fetch = vi.spyOn(globalThis, 'fetch')
    rememberDriveAccount(account)
    storeDriveSession(clientId, {
      token: 'token',
      account,
      expiresAt: Date.now() + 1000,
    })
    renderIndicators()
    expectStatus(active)
    expect(screen.queryByRole('button', { name: reconnect })).toBeNull()
    expect(loadGoogleIdentity).not.toHaveBeenCalled()
    await act(async () => vi.advanceTimersByTime(1000))
    expectStatus(inactive)
    expect(screen.getAllByRole('button', { name: reconnect })).toHaveLength(2)
    expect(loadGoogleIdentity).toHaveBeenCalledOnce()
    expect(connectGoogleDrive).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    'header',
    'card',
  ])('reconnects from the %s with the saved account and updates both controls', async (location) => {
    rememberDriveAccount(account)
    let finish!: (session: DriveSession) => void
    vi.mocked(connectGoogleDrive).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )
    await act(async () => renderIndicators())
    const buttons = screen.getAllByRole<HTMLButtonElement>('button', {
      name: reconnect,
    })
    const [chosen, other] =
      location === 'header' ? buttons : [...buttons].reverse()
    fireEvent.click(chosen)
    expect(connectGoogleDrive).toHaveBeenCalledWith(clientId, account)
    expect(chosen.disabled).toBe(true)
    expect(other.disabled).toBe(true)
    fireEvent.click(other)
    expect(connectGoogleDrive).toHaveBeenCalledOnce()
    const fresh = { token: 'fresh', account, expiresAt: Date.now() + 60_000 }
    await act(async () => finish(fresh))
    expectStatus(active)
    expect(getStoredDriveSession(clientId)).toEqual(fresh)
    expect(screen.queryByRole('button', { name: reconnect })).toBeNull()
  })

  it('does not reconnect without a saved account and reacts to another tab forgetting it', async () => {
    renderIndicators()
    expect(screen.queryByRole('button', { name: reconnect })).toBeNull()
    await act(async () => {
      rememberDriveAccount(account)
      window.dispatchEvent(
        new StorageEvent('storage', { key: DRIVE_ACCOUNT_STORAGE_KEY })
      )
    })
    expect(screen.getAllByRole('button', { name: reconnect })).toHaveLength(2)
    act(() => {
      rememberDriveAccount()
      window.dispatchEvent(
        new StorageEvent('storage', { key: DRIVE_ACCOUNT_STORAGE_KEY })
      )
    })
    expect(screen.queryByRole('button', { name: reconnect })).toBeNull()
  })

  it('reports an account mismatch without saving a token or switching accounts', async () => {
    rememberDriveAccount(account)
    vi.mocked(connectGoogleDrive).mockRejectedValueOnce(
      new DriveAccountMismatchError()
    )
    await act(async () => renderIndicators())
    fireEvent.click(screen.getAllByRole('button', { name: reconnect })[0])
    expect((await screen.findByRole('alert')).textContent).toBe(
      'driveBackup.error.accountMismatch'
    )
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expectStatus(inactive)
    expect(screen.getAllByRole('button', { name: reconnect })).toHaveLength(2)
  })

  it('updates when another tab clears the cached token', () => {
    storeDriveSession(clientId, {
      token: 'token',
      expiresAt: Date.now() + 1000,
    })
    renderIndicators()
    expectStatus(active)
    act(() => {
      localStorage.removeItem(DRIVE_SESSION_STORAGE_KEY)
      window.dispatchEvent(
        new StorageEvent('storage', { key: DRIVE_SESSION_STORAGE_KEY })
      )
    })
    expectStatus(inactive)
  })

  it.each([
    'hover',
    'focus',
  ] as const)('shows the latest backup on %s, including updates from another tab', async (trigger) => {
    const completedAt = Date.UTC(2026, 0, 5, 12)
    driveBackupHistory.recordBackup(localStorage, clientId, {
      kind: 'manual',
      completedAt,
    })
    renderIndicators()
    const badge = screen.getByRole('img', { name: inactive })
    expect(badge.tabIndex).toBe(0)
    if (trigger === 'focus') act(() => badge.focus())
    else fireEvent.mouseOver(badge)
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip.textContent).toContain(
      `driveBackup.lastManualBackup: ${new Date(completedAt).toLocaleString()}`
    )
    act(() => {
      driveBackupHistory.recordBackup(localStorage, clientId, {
        kind: 'automatic',
        completedAt: completedAt + 60_000,
      })
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: driveBackupHistory.storageKey(clientId),
        })
      )
    })
    expect(tooltip.textContent).toContain(
      `driveBackup.lastAutomaticBackup: ${new Date(completedAt + 60_000).toLocaleString()}`
    )
  })

  it('does not render a status when Drive is not configured', () => {
    render(
      <DriveSessionProvider clientId="">
        <DriveTokenIndicator />
      </DriveSessionProvider>
    )
    expect(screen.queryByRole('img')).toBeNull()
  })
})
