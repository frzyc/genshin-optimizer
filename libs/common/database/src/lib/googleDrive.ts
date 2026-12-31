const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const GOOGLE_IDENTITY_URL = 'https://accounts.google.com/gsi/client'
const FILES_URL = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'
const BACKUP_FIELDS = 'id,name,createdTime,appProperties'
const BACKUP_MIME_TYPE = 'text/plain'

export type DriveSession = {
  token: string
  expiresAt: number
  account?: string | undefined
}

export type DriveBackup = {
  id: string
  name: string
  createdTime: string
  appProperties?: { favorite?: string }
}

export type DriveBackupPage = {
  files: DriveBackup[]
  nextPageToken?: string | undefined
}

export type DriveBackupChanges = { name?: string; favorite?: boolean }

export type GoogleDriveClientOptions = {
  backupKind: string
  defaultBackupName: string
  accountStorageKey: string
  sessionStorageKey: string
}

export type GoogleDriveClient = ReturnType<typeof createGoogleDriveClient>

type StoredDriveSession = DriveSession & { clientId: string }

function parseStoredDriveSession(raw: string): StoredDriveSession | undefined {
  try {
    const value: Partial<StoredDriveSession> | null = JSON.parse(raw)
    if (
      typeof value?.clientId !== 'string' ||
      typeof value.token !== 'string' ||
      !value.token.trim() ||
      typeof value.expiresAt !== 'number' ||
      !Number.isFinite(value.expiresAt) ||
      (value.account !== undefined && typeof value.account !== 'string')
    )
      return undefined
    return {
      clientId: value.clientId,
      token: value.token,
      expiresAt: value.expiresAt,
      account: value.account,
    }
  } catch {
    return undefined
  }
}

type GoogleOAuth = {
  initTokenClient(config: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    callback: (response: {
      access_token?: string
      expires_in?: string | number
      scope?: string
      error?: string
    }) => void
    error_callback: () => void
  }): {
    requestAccessToken(config: { prompt: string; login_hint?: string }): void
  }
}

type IdentityWindow = Window & {
  google?: { accounts?: { oauth2?: GoogleOAuth } }
}

function getOAuth() {
  return (window as IdentityWindow).google?.accounts?.oauth2
}

let scriptLoad: Promise<void> | undefined

function loadGoogleIdentity() {
  if (getOAuth()) return Promise.resolve()
  scriptLoad ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      script.remove()
      reject(new Error('Google Identity Services failed to load'))
    }
    script.src = GOOGLE_IDENTITY_URL
    script.async = true
    script.onload = () => (getOAuth() ? resolve() : fail())
    script.onerror = fail
    document.head.append(script)
  }).catch((error: unknown) => {
    scriptLoad = undefined
    throw error
  })
  return scriptLoad
}

export class DriveAccountMismatchError extends Error {}

// Call directly from the Connect button so the browser allows the OAuth popup.
async function connectGoogleDrive(
  clientId: string,
  accountHint?: string
): Promise<DriveSession> {
  const session = await new Promise<Omit<DriveSession, 'account'>>(
    (resolve, reject) => {
      const oauth = getOAuth()
      if (!oauth) throw new Error('Google Identity Services is not ready')
      const tokenClient = oauth.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        include_granted_scopes: false,
        callback: (response) => {
          const expiresIn = Number(response.expires_in)
          if (
            response.error ||
            !response.access_token ||
            response.scope?.trim() !== DRIVE_SCOPE ||
            !Number.isFinite(expiresIn) ||
            expiresIn <= 0
          ) {
            reject(new Error('Google Drive access was not granted'))
            return
          }
          resolve({
            token: response.access_token,
            expiresAt: Date.now() + expiresIn * 1000,
          })
        },
        error_callback: () => reject(new Error('Google sign-in popup failed')),
      })
      tokenClient.requestAccessToken(
        accountHint
          ? { prompt: '', login_hint: accountHint }
          : { prompt: 'select_account' }
      )
    }
  )

  const url = new URL('https://www.googleapis.com/drive/v3/about')
  url.searchParams.set('fields', 'user(emailAddress)')
  const response = await driveFetch(url, session.token)
  const about: { user?: { emailAddress?: string } } = await response.json()
  const account = about.user?.emailAddress?.trim() || undefined
  // A login hint is not a guarantee of which account Google authorized.
  if (accountHint && account?.toLowerCase() !== accountHint.toLowerCase())
    throw new DriveAccountMismatchError(
      'The remembered Google account was not verified'
    )
  return { ...session, account }
}

export class DriveRequestError extends Error {
  constructor(public readonly status: number) {
    super(`Google Drive request failed (${status})`)
  }
}

async function driveFetch(url: URL, token: string, init?: RequestInit) {
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'omit',
    redirect: 'error',
  })
  if (!response.ok) throw new DriveRequestError(response.status)
  return response
}

async function deleteDriveBackup(token: string, id: string) {
  const url = new URL(`${FILES_URL}/${encodeURIComponent(id)}`)
  await driveFetch(url, token, { method: 'DELETE' })
}

async function readDriveBackup(token: string, id: string) {
  const url = new URL(`${FILES_URL}/${encodeURIComponent(id)}`)
  url.search = 'alt=media'
  const response = await driveFetch(url, token)
  return response.text()
}

/**
 * Use distinct backup kinds and localStorage keys for apps sharing an OAuth
 * client or origin. The kind filters listings; callers should use file IDs
 * from their own listings for reads, updates, and deletes.
 */
export function createGoogleDriveClient({
  backupKind,
  defaultBackupName,
  accountStorageKey,
  sessionStorageKey,
}: GoogleDriveClientOptions) {
  const queryKind = backupKind.replace(/['\\]/g, '\\$&')
  const query = `trashed = false and appProperties has { key='kind' and value='${queryKind}' }`

  function getStoredDriveSession(clientId: string): DriveSession | undefined {
    try {
      const raw = window.localStorage.getItem(sessionStorageKey)
      if (raw === null) return undefined
      const cached = parseStoredDriveSession(raw)
      if (!cached || cached.expiresAt <= Date.now()) {
        window.localStorage.removeItem(sessionStorageKey)
        return undefined
      }
      if (cached.clientId === clientId)
        return {
          token: cached.token,
          expiresAt: cached.expiresAt,
          account: cached.account,
        }
    } catch {
      // Backup still works when browser storage is unavailable.
    }
    return undefined
  }

  function storeDriveSession(clientId: string, session: DriveSession) {
    try {
      if (session.expiresAt > Date.now()) {
        const { token, expiresAt, account } = session
        window.localStorage.setItem(
          sessionStorageKey,
          JSON.stringify({ clientId, token, expiresAt, account })
        )
      }
    } catch {
      // Keep using the session in memory if the write fails.
    }
  }

  function clearStoredDriveSession(token?: string) {
    try {
      const raw = window.localStorage.getItem(sessionStorageKey)
      if (raw === null) return
      // An expired request must not clear a newer token saved by another tab.
      if (token === undefined || parseStoredDriveSession(raw)?.token === token)
        window.localStorage.removeItem(sessionStorageKey)
    } catch {
      // Storage may have been blocked or cleared by the browser.
    }
  }

  function getRememberedDriveAccount() {
    try {
      return window.localStorage.getItem(accountStorageKey)?.trim() || undefined
    } catch {
      return undefined
    }
  }

  function rememberDriveAccount(account?: string) {
    try {
      if (account) window.localStorage.setItem(accountStorageKey, account)
      else window.localStorage.removeItem(accountStorageKey)
    } catch {
      // Backup still works when browser storage is unavailable.
    }
  }

  async function listDriveBackups(
    token: string,
    pageToken?: string,
    favoritesOnly = false
  ): Promise<DriveBackupPage> {
    const url = new URL(FILES_URL)
    url.search = new URLSearchParams({
      spaces: 'appDataFolder',
      q: favoritesOnly
        ? `${query} and appProperties has { key='favorite' and value='true' }`
        : query,
      orderBy: 'createdTime desc',
      pageSize: '20',
      fields: `nextPageToken,files(${BACKUP_FIELDS})`,
      ...(pageToken && { pageToken }),
    }).toString()
    const response = await driveFetch(url, token)
    const { files = [], nextPageToken }: Partial<DriveBackupPage> =
      await response.json()
    return { files, nextPageToken }
  }

  async function createDriveBackup(
    token: string,
    snapshot: string,
    name?: string
  ) {
    const url = new URL(UPLOAD_URL)
    url.search = 'uploadType=multipart&fields=id'
    const boundary = crypto.randomUUID()
    const metadata = JSON.stringify({
      name: name?.trim() || defaultBackupName,
      mimeType: BACKUP_MIME_TYPE,
      parents: ['appDataFolder'],
      appProperties: { kind: backupKind },
    })
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      `Content-Type: ${BACKUP_MIME_TYPE}; charset=UTF-8`,
      '',
      snapshot,
      `--${boundary}--`,
      '',
    ].join('\r\n')
    await driveFetch(url, token, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    })
  }

  async function updateDriveBackup(
    token: string,
    id: string,
    { name, favorite }: DriveBackupChanges
  ): Promise<DriveBackup> {
    const url = new URL(`${FILES_URL}/${encodeURIComponent(id)}`)
    url.searchParams.set('fields', BACKUP_FIELDS)
    const response = await driveFetch(url, token, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name?.trim(),
        ...(favorite !== undefined && {
          appProperties: { kind: backupKind, favorite: String(favorite) },
        }),
      }),
    })
    return response.json()
  }

  return {
    loadGoogleIdentity,
    connectGoogleDrive,
    getStoredDriveSession,
    storeDriveSession,
    clearStoredDriveSession,
    getRememberedDriveAccount,
    rememberDriveAccount,
    listDriveBackups,
    createDriveBackup,
    updateDriveBackup,
    deleteDriveBackup,
    readDriveBackup,
  }
}
