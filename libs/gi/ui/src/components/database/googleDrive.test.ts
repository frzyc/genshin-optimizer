import { createGoogleDriveClient } from '@genshin-optimizer/common/database'
import { compressToB64Gzip } from '@genshin-optimizer/common/util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearStoredDriveSession,
  connectGoogleDrive,
  createDriveBackup,
  DRIVE_SESSION_STORAGE_KEY,
  DriveAccountMismatchError,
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

const scope = 'https://www.googleapis.com/auth/drive.appdata'
const encodedSnapshot = compressToB64Gzip({
  format: 'Genshin Optimizer Database Backup',
  version: 1,
})

function mockTokenClient(response: Record<string, unknown> | 'popup_closed') {
  const requestAccessToken = vi.fn()
  const initTokenClient = vi.fn((config) => ({
    requestAccessToken: (options: unknown) => {
      requestAccessToken(options)
      if (response === 'popup_closed') config.error_callback()
      else config.callback(response)
    },
  }))
  vi.stubGlobal('window', {
    google: { accounts: { oauth2: { initTokenClient } } },
  })
  return { initTokenClient, requestAccessToken }
}

function mockFetch(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function mockAuthorizedDrive(
  emailAddress: string | null = 'player@example.com'
) {
  const oauth = mockTokenClient({
    access_token: 'access-token',
    expires_in: '3600',
    scope,
  })
  const fetch = mockFetch(Response.json({ user: { emailAddress } }))
  return { ...oauth, fetch }
}

function mockStorage(values = new Map<string, string>()) {
  vi.stubGlobal('window', {
    ...(typeof window === 'undefined' ? {} : window),
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  })
  return values
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Drive app data authorization', () => {
  it('only requests app data access and lets the user choose an account', async () => {
    const { initTokenClient, requestAccessToken, fetch } = mockAuthorizedDrive()
    const session = await connectGoogleDrive('public-client-id')
    expect(initTokenClient).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 'public-client-id',
        scope,
        include_granted_scopes: false,
      })
    )
    expect(requestAccessToken).toHaveBeenCalledWith({
      prompt: 'select_account',
    })
    expect(session.token).toBe('access-token')
    expect(session.expiresAt).toBeGreaterThan(Date.now())
    expect(session.account).toBe('player@example.com')
    const [[url, options]] = fetch.mock.calls
    const about = new URL(String(url))
    expect(about.origin + about.pathname).toBe(
      'https://www.googleapis.com/drive/v3/about'
    )
    expect(about.searchParams.get('fields')).toBe('user(emailAddress)')
    expect(new Headers(options?.headers).get('Authorization')).toBe(
      'Bearer access-token'
    )
  })

  it('passes the saved email as a hint without forcing the account picker', async () => {
    const { requestAccessToken } = mockAuthorizedDrive()
    const account = 'Player@example.com'
    await expect(
      connectGoogleDrive('public-client-id', account)
    ).resolves.toMatchObject({
      account: 'player@example.com',
    })
    expect(requestAccessToken).toHaveBeenCalledWith({
      prompt: '',
      login_hint: account,
    })
  })

  it.each([
    'other@example.com',
    null,
  ])('rejects a hinted sign-in that cannot verify the account (%j)', async (email) => {
    mockAuthorizedDrive(email)
    await expect(
      connectGoogleDrive('public-client-id', 'player@example.com')
    ).rejects.toBeInstanceOf(DriveAccountMismatchError)
  })

  it('allows an explicit sign-in without remembering the account when no email is returned', async () => {
    mockAuthorizedDrive(null)
    const session = await connectGoogleDrive('public-client-id')
    expect(session.account).toBeUndefined()
  })

  it.each([
    { error: 'access_denied' },
    {
      access_token: 'token',
      expires_in: 3600,
      scope: `${scope} another.scope`,
    },
    { access_token: 'token', expires_in: 0, scope },
  ])('rejects unusable token responses (%j)', async (response) => {
    mockTokenClient(response)
    await expect(connectGoogleDrive('public-client-id')).rejects.toThrow()
  })

  it('rejects when the popup is closed', async () => {
    mockTokenClient('popup_closed')
    await expect(connectGoogleDrive('public-client-id')).rejects.toThrow()
  })
})

describe('remembered Drive account', () => {
  it('persists and forgets only the email hint', async () => {
    mockAuthorizedDrive()
    const values = mockStorage()
    const session = await connectGoogleDrive('public-client-id')
    rememberDriveAccount(session.account)
    expect(getRememberedDriveAccount()).toBe('player@example.com')
    expect([...values]).toEqual([
      ['genshinOptimizer.googleDriveAccount', 'player@example.com'],
    ])
    rememberDriveAccount()
    expect(getRememberedDriveAccount()).toBeUndefined()
  })

  it('does not require access to local storage', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
    expect(getRememberedDriveAccount()).toBeUndefined()
    expect(() => rememberDriveAccount('player@example.com')).not.toThrow()
    expect(() => rememberDriveAccount()).not.toThrow()
  })
})

describe('cached Drive access', () => {
  const clientId = 'public-client-id'
  const session = {
    token: 'access-token',
    expiresAt: 2000,
    account: 'player@example.com',
  }

  it('reuses an unexpired token for the same OAuth client without requesting authorization', () => {
    vi.useFakeTimers().setSystemTime(1000)
    const values = mockStorage()
    const sessionWithExtra = {
      ...session,
      refresh_token: 'should-not-be-saved',
    }
    storeDriveSession(clientId, sessionWithExtra)
    // Simulate loading the app again with the same browser storage.
    mockStorage(values)
    expect(getStoredDriveSession('other-client-id')).toBeUndefined()
    expect(getStoredDriveSession(clientId)).toEqual(session)
    expect(DRIVE_SESSION_STORAGE_KEY).toBe(
      'genshinOptimizer.googleDriveSession'
    )
    expect(JSON.parse(values.get(DRIVE_SESSION_STORAGE_KEY) ?? 'null')).toEqual(
      {
        clientId,
        ...session,
      }
    )
  })

  it('removes expired tokens without removing the account hint', () => {
    vi.useFakeTimers().setSystemTime(1000)
    const values = mockStorage()
    rememberDriveAccount(session.account)
    storeDriveSession(clientId, session)
    vi.setSystemTime(2000)
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expect([...values.values()]).toEqual([session.account])
    storeDriveSession(clientId, session)
    expect([...values.values()]).toEqual([session.account])
  })

  it('removes a broken cache entry and falls back to sign-in', () => {
    vi.useFakeTimers().setSystemTime(1000)
    const values = mockStorage()
    storeDriveSession(clientId, session)
    const [key] = values.keys()
    values.set(key, '{')
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expect(values.size).toBe(0)
  })

  it('clears only the rejected token, or any token when forgetting the account', () => {
    vi.useFakeTimers().setSystemTime(1000)
    mockStorage()
    storeDriveSession(clientId, session)
    clearStoredDriveSession('old-token')
    expect(getStoredDriveSession(clientId)).toEqual(session)
    clearStoredDriveSession(session.token)
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    storeDriveSession(clientId, session)
    clearStoredDriveSession()
    expect(getStoredDriveSession(clientId)).toBeUndefined()
  })

  it('does not require access to browser storage', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
    expect(getStoredDriveSession(clientId)).toBeUndefined()
    expect(() =>
      storeDriveSession(clientId, { ...session, expiresAt: Date.now() + 1000 })
    ).not.toThrow()
    expect(() => clearStoredDriveSession()).not.toThrow()
  })
})

describe('Drive app data requests', () => {
  it('lists only full app data snapshots and supports paging', async () => {
    const data = { files: [{ id: 'snapshot' }], nextPageToken: 'next-page' }
    const fetch = mockFetch(Response.json(data))
    await expect(listDriveBackups('token', 'page+1')).resolves.toEqual(data)
    const [[url, options]] = fetch.mock.calls
    const params = new URL(String(url)).searchParams
    expect(params.get('spaces')).toBe('appDataFolder')
    expect(params.get('q')).toBe(
      "trashed = false and appProperties has { key='kind' and value='genshin-optimizer-all-databases' }"
    )
    expect(params.get('orderBy')).toBe('createdTime desc')
    expect(params.get('pageToken')).toBe('page+1')
    expect(params.has('key')).toBe(false)
    expect(new Headers(options?.headers).get('Authorization')).toBe(
      'Bearer token'
    )
    expect(options?.redirect).toBe('error')
  })

  it('queries private favorite metadata across pages', async () => {
    const fetch = mockFetch(Response.json({ files: [] }))
    await listDriveBackups('token', 'favorites-page', true)
    const [[url]] = fetch.mock.calls
    const params = new URL(String(url)).searchParams
    expect(params.get('q')).toBe(
      "trashed = false and appProperties has { key='kind' and value='genshin-optimizer-all-databases' } and appProperties has { key='favorite' and value='true' }"
    )
    expect(params.get('pageToken')).toBe('favorites-page')
    expect(params.get('fields')).toBe(
      'nextPageToken,files(id,name,createdTime,appProperties)'
    )
  })

  it('uploads the encoded snapshot as plain text with matching Drive metadata', async () => {
    const fetch = mockFetch(Response.json({ id: 'snapshot' }))
    await createDriveBackup('token', encodedSnapshot)
    const [[url, options]] = fetch.mock.calls
    expect(String(url)).toBe(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id'
    )
    expect(options?.method).toBe('POST')
    const boundary = new Headers(options?.headers)
      .get('Content-Type')
      ?.split('boundary=')[1]
    expect(boundary).toBeTruthy()
    const [, metadata, data, end] = String(options?.body).split(`--${boundary}`)
    expect(JSON.parse(metadata.split('\r\n\r\n')[1])).toEqual({
      name: 'Genshin Optimizer - All Databases',
      mimeType: 'text/plain',
      parents: ['appDataFolder'],
      appProperties: { kind: 'genshin-optimizer-all-databases' },
    })
    expect(data).toBe(
      `\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${encodedSnapshot}\r\n`
    )
    expect(end).toBe('--\r\n')
  })

  it.each([
    ['  Before farming  ', 'Before farming'],
    ['   ', 'Genshin Optimizer - All Databases'],
  ])('uses the expected filename for %j', async (name, expected) => {
    const fetch = mockFetch(Response.json({ id: 'snapshot' }))
    await createDriveBackup('token', encodedSnapshot, name)
    const [[, options]] = fetch.mock.calls
    const metadata = String(options?.body).split('\r\n\r\n')[1].split('\r\n')[0]
    expect(JSON.parse(metadata).name).toBe(expected)
  })

  it.each([
    [{ name: '  Renamed  ' }, { name: 'Renamed' }],
    [
      { favorite: true },
      {
        appProperties: {
          kind: 'genshin-optimizer-all-databases',
          favorite: 'true',
        },
      },
    ],
    [
      { favorite: false },
      {
        appProperties: {
          kind: 'genshin-optimizer-all-databases',
          favorite: 'false',
        },
      },
    ],
  ])('updates backup metadata only: %j', async (changes, expected) => {
    const data = {
      id: 'snapshot/1',
      name: 'Backup',
      createdTime: '2026-01-01',
      ...expected,
    }
    const fetch = mockFetch(Response.json(data))
    await expect(
      updateDriveBackup('token', 'snapshot/1', changes)
    ).resolves.toEqual(data)
    const [[url, options]] = fetch.mock.calls
    expect(String(url)).toBe(
      'https://www.googleapis.com/drive/v3/files/snapshot%2F1?fields=id%2Cname%2CcreatedTime%2CappProperties'
    )
    expect(options?.method).toBe('PATCH')
    expect(new Headers(options?.headers).get('Content-Type')).toBe(
      'application/json'
    )
    expect(JSON.parse(String(options?.body))).toEqual(expected)
  })

  it('permanently deletes a backup without updating its trash state', async () => {
    const fetch = mockFetch(new Response(null, { status: 204 }))
    await deleteDriveBackup('token', 'snapshot/1')
    const [[url, options]] = fetch.mock.calls
    expect(String(url)).toBe(
      'https://www.googleapis.com/drive/v3/files/snapshot%2F1'
    )
    expect(options?.method).toBe('DELETE')
    expect(options?.body).toBeUndefined()
  })

  it('returns the encoded text unchanged for restore', async () => {
    const fetch = mockFetch(new Response(encodedSnapshot))
    await expect(readDriveBackup('token', 'file-id')).resolves.toBe(
      encodedSnapshot
    )
    expect(String(fetch.mock.calls[0][0])).toBe(
      'https://www.googleapis.com/drive/v3/files/file-id?alt=media'
    )
  })

  it('reports an expired token without using the response body', async () => {
    mockFetch(new Response('should not be read', { status: 401 }))
    await expect(listDriveBackups('expired')).rejects.toEqual(
      new DriveRequestError(401)
    )
  })
})

describe('Drive clients sharing an OAuth client and origin', () => {
  const otherAppOptions = {
    backupKind: 'other-optimizer-all-databases',
    defaultBackupName: 'Other Optimizer - All Databases',
    accountStorageKey: 'otherOptimizer.googleDriveAccount',
    sessionStorageKey: 'otherOptimizer.googleDriveSession',
  }
  const otherDrive = createGoogleDriveClient(otherAppOptions)

  it('keeps accounts and cached sessions separate for the same OAuth client ID', () => {
    vi.useFakeTimers().setSystemTime(1000)
    mockStorage()
    const clientId = 'shared-client-id'
    const goSession = {
      token: 'go-token',
      expiresAt: 2000,
      account: 'go@example.com',
    }
    const otherSession = {
      token: 'other-token',
      expiresAt: 2000,
      account: 'other@example.com',
    }

    storeDriveSession(clientId, goSession)
    rememberDriveAccount(goSession.account)
    expect(otherDrive.getStoredDriveSession(clientId)).toBeUndefined()
    expect(otherDrive.getRememberedDriveAccount()).toBeUndefined()

    otherDrive.storeDriveSession(clientId, otherSession)
    otherDrive.rememberDriveAccount(otherSession.account)
    expect(otherDrive.getStoredDriveSession(clientId)).toEqual(otherSession)
    expect(otherDrive.getRememberedDriveAccount()).toBe(otherSession.account)
    expect(getStoredDriveSession(clientId)).toEqual(goSession)
    expect(getRememberedDriveAccount()).toBe(goSession.account)

    otherDrive.clearStoredDriveSession()
    otherDrive.rememberDriveAccount()
    expect(otherDrive.getStoredDriveSession(clientId)).toBeUndefined()
    expect(otherDrive.getRememberedDriveAccount()).toBeUndefined()
    expect(getStoredDriveSession(clientId)).toEqual(goSession)
    expect(getRememberedDriveAccount()).toBe(goSession.account)
  })

  it('lists only the configured backup kind even with the same access token', async () => {
    const fetch = mockFetch(Response.json({ files: [] })).mockResolvedValueOnce(
      Response.json({ files: [] })
    )
    await listDriveBackups('shared-token', undefined, true)
    await otherDrive.listDriveBackups('shared-token', undefined, true)
    const queries = fetch.mock.calls.map(([url]) =>
      new URL(String(url)).searchParams.get('q')
    )
    expect(queries).toEqual([
      "trashed = false and appProperties has { key='kind' and value='genshin-optimizer-all-databases' } and appProperties has { key='favorite' and value='true' }",
      "trashed = false and appProperties has { key='kind' and value='other-optimizer-all-databases' } and appProperties has { key='favorite' and value='true' }",
    ])
  })

  it('uses the configured default name and backup kind when writing metadata', async () => {
    const fetch = mockFetch(Response.json({ id: 'snapshot' }))
    await otherDrive.createDriveBackup('shared-token', encodedSnapshot)
    await otherDrive.updateDriveBackup('shared-token', 'snapshot', {
      favorite: true,
    })
    const [[, upload], [, update]] = fetch.mock.calls
    const metadata = String(upload?.body).split('\r\n\r\n')[1].split('\r\n')[0]
    expect(JSON.parse(metadata)).toMatchObject({
      name: otherAppOptions.defaultBackupName,
      appProperties: { kind: otherAppOptions.backupKind },
    })
    expect(JSON.parse(String(update?.body))).toEqual({
      appProperties: { kind: otherAppOptions.backupKind, favorite: 'true' },
    })
  })

  it('escapes quotes and backslashes in a configured backup kind for Drive queries', async () => {
    const client = createGoogleDriveClient({
      ...otherAppOptions,
      backupKind: "other's\\backups",
    })
    const fetch = mockFetch(Response.json({ files: [] }))
    await client.listDriveBackups('shared-token')
    const [[url]] = fetch.mock.calls
    expect(new URL(String(url)).searchParams.get('q')).toBe(
      "trashed = false and appProperties has { key='kind' and value='other\\'s\\\\backups' }"
    )
  })
})
