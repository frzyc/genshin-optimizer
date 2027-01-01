// @vitest-environment jsdom
import {
  DATABASE_SNAPSHOT_SLOTS,
  DatabaseSnapshotRollbackError,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { ArtCharDatabase, initialWeapon } from '@genshin-optimizer/gi/db'
import { DatabaseContext } from '@genshin-optimizer/gi/db-ui'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import type { ContextType } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  automaticBackupSchedule,
  driveBackupHistory,
} from './automaticDriveBackup'
import { DriveBackupCard, DriveSessionProvider } from './DriveBackup'
import {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
} from './driveSnapshot'
import {
  createDriveBackup,
  DRIVE_SESSION_STORAGE_KEY,
  type DriveBackupPage,
  DriveRequestError,
  deleteDriveBackup,
  getRememberedDriveAccount,
  getStoredDriveSession,
  listDriveBackups,
  readDriveBackup,
  rememberDriveAccount,
  storeDriveSession,
  updateDriveBackup,
} from './googleDrive'

const dev = vi.hoisted(() => ({ enabled: false }))
vi.mock('@genshin-optimizer/common/util', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@genshin-optimizer/common/util')>()),
  get isDev() {
    return dev.enabled
  },
}))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      key: string,
      values?: {
        name?: string
        date?: string
        slot?: number
        count?: number
        processed?: number
        total?: number
        deleted?: number
      }
    ) => {
      if (key === 'driveBackup.deleteProgress')
        return `${values?.processed}/${values?.total} processed, ${values?.deleted} deleted`
      const value =
        values?.name ?? values?.date ?? values?.slot ?? values?.count
      return value === undefined ? key : `${key}: ${value}`
    },
  }),
}))

vi.mock('./googleDrive', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./googleDrive')>()
  const api = {
    ...actual.genshinDriveConfig.api,
    createDriveBackup: vi.fn(),
    deleteDriveBackup: vi.fn(),
    listDriveBackups: vi.fn(),
    loadGoogleIdentity: vi.fn(async () => {}),
    readDriveBackup: vi.fn(),
    updateDriveBackup: vi.fn(),
  }
  return {
    ...actual,
    ...api,
    genshinDriveConfig: { ...actual.genshinDriveConfig, api },
  }
})

vi.mock('./driveSnapshot', () => ({
  applyDriveRestore: vi.fn(),
  prepareDriveRestore: vi.fn(),
  serializeDriveSnapshot: vi.fn(async () => 'snapshot'),
}))

const clientId = 'public-client-id'
const backup = {
  id: 'backup',
  name: 'Before farming',
  createdTime: '2026-01-01',
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

async function openBackups(
  connected = true,
  context = {} as ContextType<typeof DatabaseContext>
) {
  if (connected)
    storeDriveSession(clientId, {
      token: 'token',
      expiresAt: Date.now() + 60_000,
      account: 'player@example.com',
    })
  render(
    <DriveSessionProvider clientId={clientId}>
      <DatabaseContext.Provider value={context}>
        <DriveBackupCard />
      </DatabaseContext.Provider>
    </DriveSessionProvider>
  )
  await act(async () => fireEvent.click(button('driveBackup.manage')))
}

beforeEach(() => {
  vi.mocked(listDriveBackups).mockResolvedValue({ files: [] })
})

afterEach(() => {
  dev.enabled = false
  cleanup()
  localStorage.clear()
  vi.resetAllMocks()
})

describe('Drive backup management', () => {
  it('shows connection controls instead of backup actions when signed out', async () => {
    await openBackups(false)
    expect(button('driveBackup.connect')).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'driveBackup.save' })
    ).toBeNull()
    expect(listDriveBackups).not.toHaveBeenCalled()
  })

  it('passes an optional name and refreshes the list after saving', async () => {
    vi.mocked(listDriveBackups)
      .mockResolvedValueOnce({ files: [] })
      .mockResolvedValueOnce({ files: [backup] })
    await openBackups()
    expect(screen.getByText('driveBackup.empty')).toBeTruthy()
    fireEvent.change(
      screen.getByRole('textbox', { name: 'driveBackup.nameOptional' }),
      {
        target: { value: backup.name },
      }
    )
    fireEvent.click(button('driveBackup.save'))
    await screen.findByText('driveBackup.saved')
    await screen.findByText(backup.name)
    expect(createDriveBackup).toHaveBeenCalledWith(
      'token',
      'snapshot',
      backup.name
    )
    const completion = driveBackupHistory.getLastBackup(localStorage, clientId)
    expect(completion?.kind).toBe('manual')
    fireEvent.click(button('driveBackup.close'))
    expect(
      screen.getByText(
        `driveBackup.lastManualBackup: ${new Date(completion?.completedAt ?? 0).toLocaleString()}`
      )
    ).toBeTruthy()
  })

  it('only shows token clearing in development and preserves automatic backup opt-in', async () => {
    const account = 'player@example.com'
    rememberDriveAccount(account)
    automaticBackupSchedule.setEnabledAccount(localStorage, clientId, account)
    await openBackups()
    fireEvent.click(
      screen.getByRole('button', { name: /^driveBackup.account/ })
    )
    expect(
      screen.queryByRole('button', { name: 'driveBackup.clearAccessTokenDev' })
    ).toBeNull()

    fireEvent.click(button('driveBackup.close'))
    dev.enabled = true
    await act(async () => fireEvent.click(button('driveBackup.manage')))
    fireEvent.click(
      screen.getByRole('button', { name: /^driveBackup.account/ })
    )
    fireEvent.click(button('driveBackup.clearAccessTokenDev'))
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expect(getRememberedDriveAccount()).toBe(account)
    expect(
      automaticBackupSchedule.getEnabledAccount(localStorage, clientId)
    ).toBe(account)
    expect(button('driveBackup.continue')).toBeTruthy()
    fireEvent.click(button('driveBackup.close'))
    expect(button('driveBackup.reconnect')).toBeTruthy()

    fireEvent.click(button('driveBackup.manage'))
    fireEvent.click(button('driveBackup.forgetAccount'))
    fireEvent.click(button('driveBackup.close'))
    expect(
      screen.queryByRole('button', { name: 'driveBackup.reconnect' })
    ).toBeNull()
  })

  it('does not upload a prepared backup after the modal closes', async () => {
    let encoded!: (snapshot: string) => void
    vi.mocked(serializeDriveSnapshot).mockReturnValueOnce(
      new Promise((resolve) => {
        encoded = resolve
      })
    )
    await openBackups()
    fireEvent.click(button('driveBackup.save'))
    const signal = vi.mocked(serializeDriveSnapshot).mock.calls[0][1]
    expect(signal?.aborted).toBe(false)
    fireEvent.click(button('driveBackup.close'))
    expect(signal?.aborted).toBe(true)
    await act(async () => encoded('snapshot'))
    expect(createDriveBackup).not.toHaveBeenCalled()
  })

  it('retries a failed list without closing the modal', async () => {
    vi.mocked(listDriveBackups)
      .mockRejectedValueOnce(new DriveRequestError(503))
      .mockResolvedValueOnce({ files: [backup] })
    await openBackups()
    expect(screen.getByText('driveBackup.error.list')).toBeTruthy()
    fireEvent.click(button('driveBackup.refresh'))
    await screen.findByText(backup.name)
    expect(screen.queryByText('driveBackup.error.list')).toBeNull()
  })

  it('keeps the name and timestamp stacked in both row modes', async () => {
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup] })
    await openBackups()
    function expectStacked() {
      const name = screen.getByText(backup.name)
      const timestamp = screen.getByText(
        new Date(backup.createdTime).toLocaleString()
      )
      expect(name.parentElement).toBe(timestamp.parentElement)
      expect(getComputedStyle(name.parentElement as HTMLElement).display).toBe(
        'flex'
      )
      expect(
        getComputedStyle(name.parentElement as HTMLElement).flexDirection
      ).toBe('column')
    }
    expectStacked()
    fireEvent.click(button('driveBackup.selectBackups'))
    expectStacked()
  })

  it('compares all four database slots without applying the restore', async () => {
    const databases = DATABASE_SNAPSHOT_SLOTS.map((slot) => {
      const db = new ArtCharDatabase(slot, new SandboxStorage())
      db.dbMeta.set({ name: `Local ${slot}` })
      return db
    })
    databases[0].weapons.new(initialWeapon('FavoniusSword'))
    const setDatabases = vi.fn()
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup] })
    vi.mocked(readDriveBackup).mockResolvedValue('snapshot')
    vi.mocked(prepareDriveRestore).mockResolvedValue(
      DATABASE_SNAPSHOT_SLOTS.map((slot) => ({
        slot,
        entries: {},
        shadow: 'shadow',
        summary: {
          name: `Saved ${slot}`,
          counts: {
            chars: slot === 1 ? 2 : 0,
            arts: 0,
            weapons: 0,
            teams: 0,
            loadouts: 0,
            builds: 0,
          },
        },
      }))
    )
    await openBackups(true, {
      database: databases[0],
      databases,
      setDatabases,
      setDatabase: vi.fn(),
    })
    const storedBefore = Object.entries(localStorage)
    fireEvent.click(button('driveBackup.restoreNamed: Before farming'))
    const dialog = within(
      await screen.findByRole('dialog', { name: 'driveBackup.restore' })
    )
    expect(readDriveBackup).toHaveBeenCalledWith('token', backup.id)
    expect(dialog.getByText('driveBackup.replaceAllWarning')).toBeTruthy()
    expect(button('driveBackup.replaceAll')).toBeTruthy()
    const beforeHeading = dialog.getByRole('heading', {
      name: 'driveBackup.beforeRestore',
    })
    const afterHeading = dialog.getByRole('heading', {
      name: 'driveBackup.afterRestore',
    })
    expect(dialog.getAllByText('driveBackup.beforeRestore')).toEqual([
      beforeHeading,
    ])
    expect(dialog.getAllByText('driveBackup.afterRestore')).toEqual([
      afterHeading,
    ])
    expect(getComputedStyle(beforeHeading).backgroundColor).not.toBe(
      getComputedStyle(afterHeading).backgroundColor
    )
    let changedBorders: string[] = []
    for (const slot of DATABASE_SNAPSHOT_SLOTS) {
      const pair = within(
        dialog.getByRole('region', { name: `driveBackup.slot: ${slot}` })
      )
      const currentCard = pair.getByRole('region', {
        name: 'driveBackup.beforeRestore',
      })
      const restoredCard = pair.getByRole('region', {
        name: 'driveBackup.afterRestore',
      })
      const current = within(currentCard)
      const restored = within(restoredCard)
      const borders = [currentCard, restoredCard].map(
        (card) => getComputedStyle(card).borderColor
      )
      expect(borders[0]).not.toBe(borders[1])
      const matchingCounts = pair.queryByText('driveBackup.matchingCounts')
      if (slot === 1) {
        expect(matchingCounts).toBeNull()
        changedBorders = borders
      } else {
        expect(matchingCounts).toBeTruthy()
        expect(borders[0]).not.toBe(changedBorders[0])
        expect(borders[1]).not.toBe(changedBorders[1])
      }
      expect(current.getByText(`Local ${slot}`)).toBeTruthy()
      expect(restored.getByText(`Saved ${slot}`)).toBeTruthy()
      expect(
        current.getByText('count.weapons').nextElementSibling?.textContent
      ).toBe(slot === 1 ? '1' : '0')
      const restoredWeapons = restored.getByText('count.weapons')
        .nextElementSibling as HTMLElement
      expect(restoredWeapons.firstChild?.textContent).toBe('0')
      expect(current.queryAllByRole('img')).toHaveLength(0)
      if (slot === 1) {
        expect(restored.getAllByRole('img')).toHaveLength(2)
        const decrease = within(restoredWeapons).getByRole('img', {
          name: 'driveBackup.countDecreases: 1',
        })
        expect(decrease.getAttribute('class')).toContain(
          'MuiSvgIcon-colorError'
        )
        const restoredCharacters = restored.getByText('count.chars')
          .nextElementSibling as HTMLElement
        const increase = within(restoredCharacters).getByRole('img', {
          name: 'driveBackup.countIncreases: 2',
        })
        expect(increase.getAttribute('class')).toContain(
          'MuiSvgIcon-colorSuccess'
        )
      } else {
        expect(restored.queryAllByRole('img')).toHaveLength(0)
      }
    }
    expect(applyDriveRestore).not.toHaveBeenCalled()
    fireEvent.click(button('driveBackup.back'))
    expect(applyDriveRestore).not.toHaveBeenCalled()
    expect(setDatabases).not.toHaveBeenCalled()
    expect(Object.entries(localStorage)).toEqual(storedBefore)
    expect(
      screen.getByRole('dialog', { name: 'driveBackup.modalTitle' })
    ).toBeTruthy()
    expect(button('driveBackup.restoreNamed: Before farming')).toBeTruthy()
    expect(listDriveBackups).toHaveBeenCalledTimes(1)
  })

  it('keeps recovery data available after leaving a failed restore', async () => {
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup] })
    vi.mocked(readDriveBackup).mockResolvedValue('snapshot')
    vi.mocked(prepareDriveRestore).mockResolvedValueOnce([])
    vi.mocked(applyDriveRestore).mockImplementationOnce(() => {
      throw new DatabaseSnapshotRollbackError(
        new Error('Restore failed'),
        [new Error('Rollback failed')],
        {
          format: 'Optimizer Database Restore Recovery',
          version: 1,
          storageType: 'go',
          slots: [
            {
              slot: 1,
              entries: { dbMeta: 'previous value' },
              shadowKey: 'extraDatabase_1',
              shadow: null,
            },
          ],
        }
      )
    })
    await openBackups()
    fireEvent.click(button('driveBackup.restoreNamed: Before farming'))
    fireEvent.click(
      await screen.findByRole('button', { name: 'driveBackup.replaceAll' })
    )
    expect(screen.getByText('driveBackup.error.rollback')).toBeTruthy()
    expect(button('driveBackup.downloadRecovery')).toBeTruthy()
    fireEvent.click(button('driveBackup.back'))
    fireEvent.click(button('driveBackup.close'))
    expect(button('driveBackup.downloadRecovery')).toBeTruthy()
  })

  it('does not offer to replace local data if the worker rejects the backup', async () => {
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup] })
    vi.mocked(readDriveBackup).mockResolvedValue('invalid backup')
    vi.mocked(prepareDriveRestore).mockResolvedValueOnce(undefined)
    await openBackups()
    fireEvent.click(button('driveBackup.restoreNamed: Before farming'))
    await screen.findByText('driveBackup.error.invalid')
    expect(
      screen.queryByRole('button', { name: 'driveBackup.replaceAll' })
    ).toBeNull()
  })

  it('renames a backup and only deletes it after confirmation', async () => {
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup] })
    await openBackups()
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'driveBackup.renameNamed: Before farming',
      })
    )
    fireEvent.change(
      screen.getByRole('textbox', { name: 'driveBackup.name' }),
      {
        target: { value: ' After farming ' },
      }
    )
    vi.mocked(updateDriveBackup).mockResolvedValue({
      ...backup,
      name: 'After farming',
    })
    fireEvent.click(button('driveBackup.rename'))
    await screen.findByText('After farming')
    expect(updateDriveBackup).toHaveBeenCalledWith('token', backup.id, {
      name: 'After farming',
    })

    fireEvent.click(button('driveBackup.deleteNamed: After farming'))
    expect(
      screen.getByText('driveBackup.deleteWarning: After farming')
    ).toBeTruthy()
    expect(deleteDriveBackup).not.toHaveBeenCalled()
    fireEvent.click(button('driveBackup.cancel'))
    expect(deleteDriveBackup).not.toHaveBeenCalled()

    fireEvent.click(button('driveBackup.deleteNamed: After farming'))
    fireEvent.click(button('driveBackup.delete'))
    await screen.findByText('driveBackup.empty')
    expect(deleteDriveBackup).toHaveBeenCalledWith('token', backup.id)
    expect(readDriveBackup).not.toHaveBeenCalled()
  })

  it('selects backups across pages and permanently deletes only the confirmed selection', async () => {
    const older = { ...backup, id: 'older', name: 'Older backup' }
    const keep = { ...backup, id: 'keep', name: 'Keep this backup' }
    let finishFirst!: () => void
    let finishSecond!: () => void
    vi.mocked(deleteDriveBackup)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishFirst = resolve
        })
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishSecond = resolve
        })
      )
    vi.mocked(listDriveBackups)
      .mockResolvedValueOnce({
        files: [backup, keep],
        nextPageToken: 'older-page',
      })
      .mockResolvedValueOnce({ files: [older] })
    await openBackups()
    fireEvent.click(button('driveBackup.selectBackups'))
    expect(
      (button('driveBackup.deleteSelectedCount: 0') as HTMLButtonElement)
        .disabled
    ).toBe(true)
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'driveBackup.selectAllShown' })
    )
    fireEvent.click(screen.getByText(keep.name))
    fireEvent.click(button('driveBackup.more'))
    fireEvent.click(await screen.findByText(older.name))
    fireEvent.click(button('driveBackup.deleteSelectedCount: 2'))
    expect(
      screen.getByText('driveBackup.deleteSelectedWarning: 2')
    ).toBeTruthy()
    expect(screen.getByText(older.name)).toBeTruthy()
    expect(screen.queryByText(keep.name)).toBeNull()
    fireEvent.click(button('driveBackup.cancel'))
    expect(deleteDriveBackup).not.toHaveBeenCalled()

    fireEvent.click(button('driveBackup.deleteSelectedCount: 2'))
    fireEvent.click(button('driveBackup.deleteSelected'))
    const progress = screen.getByRole('progressbar', {
      name: 'driveBackup.deleteProgressLabel',
    })
    expect(progress.getAttribute('aria-valuenow')).toBe('0')
    expect(screen.getByText('driveBackup.deleteStatus.deleting')).toBeTruthy()
    expect(screen.getByText('driveBackup.deleteStatus.pending')).toBeTruthy()

    await act(async () => finishFirst())
    expect(progress.getAttribute('aria-valuenow')).toBe('50')
    expect(screen.getByRole('status').textContent).toBe(
      '1/2 processed, 1 deleted'
    )
    expect(screen.getByText('driveBackup.deleteStatus.deleted')).toBeTruthy()
    expect(screen.getByText('driveBackup.deleteStatus.deleting')).toBeTruthy()

    await act(async () => finishSecond())
    expect(progress.getAttribute('aria-valuenow')).toBe('100')
    expect(screen.getByRole('status').textContent).toBe(
      '2/2 processed, 2 deleted'
    )
    expect(
      screen.getAllByText('driveBackup.deleteStatus.deleted')
    ).toHaveLength(2)
    fireEvent.click(button('driveBackup.back'))
    await screen.findByText(keep.name)
    expect(screen.queryByText(backup.name)).toBeNull()
    expect(screen.queryByText(older.name)).toBeNull()
    expect(deleteDriveBackup.mock.calls).toEqual([
      ['token', backup.id],
      ['token', older.id],
    ])
  })

  it('leaves only failed deletions selected for a retry', async () => {
    const other = { ...backup, id: 'other', name: 'Another backup' }
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup, other] })
    vi.mocked(deleteDriveBackup).mockRejectedValueOnce(
      new DriveRequestError(503)
    )
    await openBackups()
    fireEvent.click(button('driveBackup.selectBackups'))
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'driveBackup.selectAllShown' })
    )
    fireEvent.click(button('driveBackup.deleteSelectedCount: 2'))
    fireEvent.click(button('driveBackup.deleteSelected'))
    await screen.findByText('driveBackup.error.deleteSelected')
    expect(screen.getByRole('status').textContent).toBe(
      '2/2 processed, 1 deleted'
    )
    expect(screen.getByText('driveBackup.deleteStatus.failed')).toBeTruthy()
    expect(screen.getByText('driveBackup.deleteStatus.deleted')).toBeTruthy()
    fireEvent.click(button('driveBackup.back'))
    expect(screen.queryByText(other.name)).toBeNull()
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', {
        name: 'driveBackup.selectNamed: Before farming',
      }).checked
    ).toBe(true)
    fireEvent.click(button('driveBackup.deleteSelectedCount: 1'))
    fireEvent.click(button('driveBackup.deleteSelected'))
    fireEvent.click(
      await screen.findByRole('button', { name: 'driveBackup.back' })
    )
    await screen.findByText('driveBackup.empty')
    expect(deleteDriveBackup.mock.calls).toEqual([
      ['token', backup.id],
      ['token', other.id],
      ['token', backup.id],
    ])
  })

  it('stops deleting remaining backups if the Drive session expires', async () => {
    const other = { ...backup, id: 'other', name: 'Another backup' }
    vi.mocked(listDriveBackups).mockResolvedValue({ files: [backup, other] })
    vi.mocked(deleteDriveBackup).mockRejectedValueOnce(
      new DriveRequestError(401)
    )
    await openBackups()
    fireEvent.click(button('driveBackup.selectBackups'))
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'driveBackup.selectAllShown' })
    )
    fireEvent.click(button('driveBackup.deleteSelectedCount: 2'))
    fireEvent.click(button('driveBackup.deleteSelected'))
    await screen.findByText('driveBackup.error.expired')
    expect(deleteDriveBackup.mock.calls).toEqual([['token', backup.id]])
    expect(getStoredDriveSession(clientId)).toBeUndefined()
  })

  it('pages through Drive favorites and removes an unfavorited item from that list', async () => {
    const starred = { ...backup, appProperties: { favorite: 'true' } }
    vi.mocked(listDriveBackups)
      .mockResolvedValueOnce({ files: [backup], nextPageToken: 'all-page' })
      .mockResolvedValueOnce({ files: [], nextPageToken: 'favorite-page' })
      .mockResolvedValueOnce({ files: [starred] })
    await openBackups()
    await screen.findByText(backup.name)
    expect(
      button('driveBackup.favorite: Before farming').getAttribute(
        'aria-pressed'
      )
    ).toBe('false')

    await act(async () =>
      fireEvent.click(
        screen.getByRole('checkbox', { name: 'driveBackup.favoritesOnly' })
      )
    )
    expect(screen.queryByText(backup.name)).toBeNull()
    expect(listDriveBackups).toHaveBeenLastCalledWith('token', undefined, true)
    fireEvent.click(button('driveBackup.more'))
    await screen.findByText(backup.name)
    expect(listDriveBackups).toHaveBeenLastCalledWith(
      'token',
      'favorite-page',
      true
    )

    vi.mocked(updateDriveBackup).mockResolvedValue({
      ...backup,
      appProperties: { favorite: 'false' },
    })
    const favorite = button('driveBackup.favorite: Before farming')
    expect(favorite.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(favorite)
    await screen.findByText('driveBackup.emptyFavorites')
    expect(updateDriveBackup).toHaveBeenCalledWith('token', backup.id, {
      favorite: false,
    })
  })

  it('discards a pending list if another tab switches accounts', async () => {
    let resolveList!: (page: DriveBackupPage) => void
    vi.mocked(listDriveBackups).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveList = resolve
      })
    )
    await openBackups()
    act(() => {
      storeDriveSession(clientId, {
        token: 'new-token',
        expiresAt: Date.now() + 60_000,
      })
      window.dispatchEvent(
        new StorageEvent('storage', { key: DRIVE_SESSION_STORAGE_KEY })
      )
    })
    await act(async () => resolveList({ files: [backup] }))
    expect(listDriveBackups).toHaveBeenLastCalledWith(
      'new-token',
      undefined,
      false
    )
    expect(screen.getByText('driveBackup.empty')).toBeTruthy()
    expect(screen.queryByText(backup.name)).toBeNull()
  })
})
