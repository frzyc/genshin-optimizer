import {
  type BackupCompletion,
  DriveAccountMismatchError,
  type DriveSession,
} from '@genshin-optimizer/common/database'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  automaticBackupStorage,
  type DriveBackupConfig,
} from './driveBackupConfig'

declare const __GOOGLE_DRIVE_CLIENT_ID__: string
const configuredClientId =
  typeof __GOOGLE_DRIVE_CLIENT_ID__ === 'string'
    ? __GOOGLE_DRIVE_CLIENT_ID__.trim()
    : ''

type IdentityStatus = 'idle' | 'loading' | 'ready' | 'error'
type ConnectError =
  | 'driveBackup.error.connect'
  | 'driveBackup.error.accountMismatch'

export type DriveSessionState = {
  config: DriveBackupConfig
  clientId: string
  session?: DriveSession
  rememberedAccount?: string
  identity: IdentityStatus
  loadIdentity: () => Promise<boolean>
  connecting: boolean
  connect: (accountHint?: string) => Promise<ConnectError | undefined>
  forgetAccount: () => void
  automaticBackupAccount?: string
  lastBackup?: BackupCompletion
  recordBackupCompletion: (kind: BackupCompletion['kind']) => void
  setAutomaticBackupEnabled: (enabled: boolean) => boolean
  saveSession: (session: DriveSession) => void
  clearSession: (token?: string) => void
}

const DriveSessionContext = createContext<DriveSessionState | undefined>(
  undefined
)

export function useDriveSession() {
  return useContext(DriveSessionContext)
}

export function DriveSessionProvider({
  children,
  config,
  clientId = configuredClientId,
}: {
  children: ReactNode
  config: DriveBackupConfig
  clientId?: string
}) {
  const {
    accountStorageKey,
    sessionStorageKey,
    api,
    automaticBackupSchedule,
    driveBackupHistory,
  } = config
  const {
    clearStoredDriveSession,
    connectGoogleDrive,
    getRememberedDriveAccount,
    getStoredDriveSession,
    loadGoogleIdentity,
    rememberDriveAccount,
    storeDriveSession,
  } = api
  const [session, setSession] = useState(() =>
    clientId ? getStoredDriveSession(clientId) : undefined
  )
  const [rememberedAccount, setRememberedAccount] = useState(() =>
    clientId ? getRememberedDriveAccount() : undefined
  )
  const [identity, setIdentity] = useState<IdentityStatus>('idle')
  const identityLoad = useRef<Promise<boolean>>()
  const [connecting, setConnecting] = useState(false)
  const popupInProgress = useRef(false)

  const loadIdentity = useCallback(() => {
    if (identityLoad.current) return identityLoad.current
    setIdentity('loading')
    identityLoad.current = Promise.resolve(loadGoogleIdentity()).then(
      () => {
        setIdentity('ready')
        return true
      },
      () => {
        identityLoad.current = undefined
        setIdentity('error')
        return false
      }
    )
    return identityLoad.current
  }, [loadGoogleIdentity])
  const [automaticBackupAccount, setAutomaticBackupAccount] = useState(() =>
    clientId
      ? automaticBackupSchedule.getEnabledAccount(
          automaticBackupStorage,
          clientId
        )
      : undefined
  )
  const [lastBackup, setLastBackup] = useState(() =>
    clientId
      ? driveBackupHistory.getLastBackup(automaticBackupStorage, clientId)
      : undefined
  )
  const recordBackupCompletion = useCallback(
    (kind: BackupCompletion['kind']) => {
      if (!clientId) return
      const completion = { kind, completedAt: Date.now() }
      driveBackupHistory.recordBackup(
        automaticBackupStorage,
        clientId,
        completion
      )
      setLastBackup(completion)
    },
    [clientId, driveBackupHistory]
  )

  const updateAutomaticBackupAccount = useCallback(
    (account?: string) => {
      if (
        !clientId ||
        !automaticBackupSchedule.setEnabledAccount(
          automaticBackupStorage,
          clientId,
          account
        )
      )
        return false
      setAutomaticBackupAccount(
        automaticBackupSchedule.getEnabledAccount(
          automaticBackupStorage,
          clientId
        )
      )
      return true
    },
    [clientId, automaticBackupSchedule]
  )
  const setAutomaticBackupEnabled = useCallback(
    (enabled: boolean) => {
      if (!enabled) return updateAutomaticBackupAccount()
      if (
        !session?.account ||
        session.expiresAt <= Date.now() ||
        !navigator.locks
      )
        return false
      return updateAutomaticBackupAccount(session.account)
    },
    [session, updateAutomaticBackupAccount]
  )

  const saveSession = useCallback(
    (next: DriveSession) => {
      storeDriveSession(clientId, next)
      rememberDriveAccount(next.account)
      setRememberedAccount(next.account)
      const optedAccount = automaticBackupSchedule.getEnabledAccount(
        automaticBackupStorage,
        clientId
      )
      if (optedAccount && optedAccount !== next.account?.trim().toLowerCase())
        updateAutomaticBackupAccount()
      setSession(next)
    },
    [
      clientId,
      updateAutomaticBackupAccount,
      automaticBackupSchedule,
      rememberDriveAccount,
      storeDriveSession,
    ]
  )
  const clearSession = useCallback(
    (token?: string) => {
      if (token === undefined) updateAutomaticBackupAccount()
      clearStoredDriveSession(token)
      setSession((current) =>
        token === undefined || current?.token === token ? undefined : current
      )
    },
    [updateAutomaticBackupAccount, clearStoredDriveSession]
  )

  const connect = useCallback(
    async (accountHint?: string): Promise<ConnectError | undefined> => {
      if (identity !== 'ready' || popupInProgress.current) return undefined
      popupInProgress.current = true
      setConnecting(true)
      try {
        // Request the token in the click handler, before awaiting anything.
        saveSession(await connectGoogleDrive(clientId, accountHint))
        return undefined
      } catch (reason) {
        return reason instanceof DriveAccountMismatchError
          ? 'driveBackup.error.accountMismatch'
          : 'driveBackup.error.connect'
      } finally {
        popupInProgress.current = false
        setConnecting(false)
      }
    },
    [clientId, identity, saveSession, connectGoogleDrive]
  )

  const forgetAccount = useCallback(() => {
    rememberDriveAccount()
    setRememberedAccount(undefined)
    clearSession()
  }, [clearSession, rememberDriveAccount])

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(
      () => clearSession(session.token),
      Math.max(0, session.expiresAt - Date.now())
    )
    return () => window.clearTimeout(timer)
  }, [session, clearSession])

  useEffect(() => {
    if (!clientId) return
    function updateFromStorage(event: StorageEvent) {
      if (event.key === null || event.key === sessionStorageKey)
        setSession(getStoredDriveSession(clientId))
      if (event.key === null || event.key === accountStorageKey)
        setRememberedAccount(getRememberedDriveAccount())
      if (
        event.key === null ||
        event.key === driveBackupHistory.storageKey(clientId)
      )
        setLastBackup(
          driveBackupHistory.getLastBackup(automaticBackupStorage, clientId)
        )
      if (
        event.key === null ||
        event.key === automaticBackupSchedule.storageKey(clientId)
      )
        setAutomaticBackupAccount(
          automaticBackupSchedule.getEnabledAccount(
            automaticBackupStorage,
            clientId
          )
        )
    }
    window.addEventListener('storage', updateFromStorage)
    return () => window.removeEventListener('storage', updateFromStorage)
  }, [
    clientId,
    sessionStorageKey,
    accountStorageKey,
    getStoredDriveSession,
    getRememberedDriveAccount,
    driveBackupHistory,
    automaticBackupSchedule,
  ])

  const value = useMemo<DriveSessionState>(
    () => ({
      config,
      clientId,
      session,
      rememberedAccount,
      identity,
      loadIdentity,
      connecting,
      connect,
      forgetAccount,
      saveSession,
      clearSession,
      automaticBackupAccount,
      setAutomaticBackupEnabled,
      lastBackup,
      recordBackupCompletion,
    }),
    [
      config,
      clientId,
      session,
      rememberedAccount,
      identity,
      loadIdentity,
      connecting,
      connect,
      forgetAccount,
      saveSession,
      clearSession,
      automaticBackupAccount,
      setAutomaticBackupEnabled,
      lastBackup,
      recordBackupCompletion,
    ]
  )
  return (
    <DriveSessionContext.Provider value={clientId ? value : undefined}>
      {children}
    </DriveSessionContext.Provider>
  )
}
