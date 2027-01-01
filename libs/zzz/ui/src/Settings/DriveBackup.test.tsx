import {
  DATABASE_SNAPSHOT_SLOTS,
  type DatabaseSnapshotRequest,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { DriveTokenIndicator } from '@genshin-optimizer/common/database-ui'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  DatabaseProvider,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ZenlessDriveBackupCard, ZenlessDriveProvider } from './DriveBackup'
import { processDriveSnapshotRequest } from './driveSnapshotCodec'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string; slot?: number }) => {
      const value = values?.name ?? values?.slot
      return value === undefined ? key : `${key}: ${value}`
    },
  }),
}))

const clientId = 'public-test-client-id'

function CurrentNames() {
  const { databases } = useDatabaseContext()
  return (
    <output aria-label="Current names">
      {databases.map((db) => db.dbMeta.get().name).join(', ')}
    </output>
  )
}

function renderDrive(id = clientId) {
  return render(
    <DatabaseProvider>
      <ZenlessDriveProvider clientId={id}>
        <DriveTokenIndicator />
        <ZenlessDriveBackupCard />
        <CurrentNames />
      </ZenlessDriveProvider>
    </DatabaseProvider>
  )
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

it('hides Drive controls with no OAuth client ID', () => {
  renderDrive('')
  expect(screen.queryByRole('img')).toBeNull()
  expect(
    screen.queryByRole('button', { name: 'driveBackup.manage' })
  ).toBeNull()
})

it('uses the ZO session and backup kind and restores ZO slots only after confirmation', async () => {
  const session = {
    clientId,
    expiresAt: Date.now() + 60_000,
    account: 'player@example.com',
  }
  localStorage.setItem(
    'genshinOptimizer.googleDriveSession',
    JSON.stringify({ ...session, token: 'go-token' })
  )
  localStorage.setItem(
    'zenlessOptimizer.googleDriveSession',
    JSON.stringify({ ...session, token: 'zo-token' })
  )
  localStorage.setItem('extraDatabase_1', 'GO shadow')
  vi.stubGlobal('google', { accounts: { oauth2: {} } })
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (event: {
        data: ReturnType<typeof processDriveSnapshotRequest>
      }) => void

      postMessage(request: DatabaseSnapshotRequest) {
        queueMicrotask(() =>
          this.onmessage?.({ data: processDriveSnapshotRequest(request) })
        )
      }

      terminate() {}
    }
  )
  const names = DATABASE_SNAPSHOT_SLOTS.map((slot) => `Restored ${slot}`)
  const encoded = processDriveSnapshotRequest({
    type: 'encode',
    databases: DATABASE_SNAPSHOT_SLOTS.map((slot) => {
      const db = new ZzzDatabase(slot, new SandboxStorage(undefined, 'zzz'))
      db.dbMeta.set({ name: names[slot - 1] })
      return db.exportZOOD()
    }),
  })
  if (encoded.type !== 'encoded') throw new Error('Expected encoded ZO backup')
  const fetch = vi.fn(async (url: URL, _options: RequestInit) =>
    url.searchParams.get('alt') === 'media'
      ? new Response(encoded.snapshot)
      : Response.json({
          files: [{ id: 'one', name: 'My backup', createdTime: '2026-01-01' }],
        })
  )
  vi.stubGlobal('fetch', fetch)

  renderDrive()
  expect(
    screen.getByRole('img', { name: 'driveBackup.tokenActive' })
  ).toBeTruthy()
  const currentNames = screen.getByRole('status', { name: 'Current names' })
  const before = currentNames.textContent
  fireEvent.click(screen.getByRole('button', { name: 'driveBackup.manage' }))
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'driveBackup.restoreNamed: My backup',
    })
  )
  const dialog = within(
    await screen.findByRole('dialog', { name: 'driveBackup.restore' })
  )
  const [listUrl, listOptions] = fetch.mock.calls[0]
  expect(listUrl.searchParams.get('q')).toContain(
    'zenless-optimizer-all-databases'
  )
  expect((listOptions.headers as Headers).get('Authorization')).toBe(
    'Bearer zo-token'
  )
  const preview = within(
    dialog.getByRole('region', { name: 'driveBackup.slot: 4' })
  )
  expect(preview.getByText('Restored 4')).toBeTruthy()
  expect(preview.getAllByText('count.wengines')).toHaveLength(2)
  expect(currentNames.textContent).toBe(before)

  fireEvent.click(
    dialog.getByRole('button', { name: 'driveBackup.replaceAll' })
  )
  expect(currentNames.textContent).toBe(names.join(', '))
  expect(localStorage.getItem('zzz_extraDatabase_4')).toBeTruthy()
  expect(localStorage.getItem('extraDatabase_1')).toBe('GO shadow')
})
