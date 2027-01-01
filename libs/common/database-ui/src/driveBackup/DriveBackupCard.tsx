import {
  type DatabaseSnapshotRecovery,
  DatabaseSnapshotRollbackError,
  type DriveBackup,
  type DriveBackupPage,
  DriveRequestError,
} from '@genshin-optimizer/common/database'
import { CardThemed, ModalWrapper } from '@genshin-optimizer/common/ui'
import { isDev } from '@genshin-optimizer/common/util'
import {
  Close,
  Cloud,
  CloudUpload,
  Delete,
  Edit,
  ExpandMore,
  Refresh,
  Restore,
  Star,
  StarBorder,
} from '@mui/icons-material'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CardActions,
  CardContent,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  type BatchDeleteStatus,
  DriveBatchDeleteProgress,
} from './DriveBatchDeleteProgress'
import { DriveReconnectButton } from './DriveReconnectButton'
import { DriveRestoreComparison } from './DriveRestoreComparison'
import { type DriveSessionState, useDriveSession } from './DriveSessionProvider'
import { DriveTokenIndicator } from './DriveTokenIndicator'
import type {
  DriveDatabaseAdapter,
  PreparedDriveSnapshotSlot,
} from './driveBackupConfig'
import { useDriveBackupTimestamp } from './useDriveBackupTimestamp'

type DriveBackupCardProps<T> = {
  databases: readonly T[]
  setDatabases: (databases: T[]) => void
  adapter: DriveDatabaseAdapter<T>
}

export function DriveBackupCard<T>(props: DriveBackupCardProps<T>) {
  const { t } = useTranslation('drive')
  const [open, setOpen] = useState(false)
  const [preferenceError, setPreferenceError] = useState(false)
  const [recovery, setRecovery] = useState<DatabaseSnapshotRecovery>()
  const drive = useDriveSession()
  const backupTimestamp = useDriveBackupTimestamp(drive?.lastBackup)
  if (!drive) return null
  const account = drive.session?.account?.trim().toLowerCase()
  const enabled =
    !!drive.automaticBackupAccount &&
    (!account || drive.automaticBackupAccount === account)
  const supported = !!navigator.locks

  return (
    <CardThemed bgt="light">
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Cloud />
        <Typography variant="h5">{t('driveBackup.title')}</Typography>
      </CardContent>
      <Divider />
      <CardContent>
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography>{t('driveBackup.description')}</Typography>
          {!open && recovery && <RestoreRecoveryAlert recovery={recovery} />}
          <Stack
            direction="row"
            useFlexGap
            spacing={1}
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <DriveTokenIndicator showLabel />
            <DriveReconnectButton />
          </Stack>
          <Stack>
            <FormControlLabel
              label={t('driveBackup.automatic')}
              control={
                <Switch
                  checked={enabled}
                  disabled={!enabled && (!supported || !account)}
                  onChange={(_, checked) =>
                    setPreferenceError(
                      !drive.setAutomaticBackupEnabled(checked)
                    )
                  }
                />
              }
            />
            <Typography variant="body2">{backupTimestamp}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('driveBackup.automaticDescription')}
            </Typography>
            {!supported ? (
              <Typography variant="body2" color="text.secondary">
                {t('driveBackup.automaticUnsupported')}
              </Typography>
            ) : enabled ? (
              <Typography variant="body2" color="text.secondary">
                {t('driveBackup.automaticAccount', {
                  email: drive.automaticBackupAccount,
                })}
              </Typography>
            ) : !account ? (
              <Typography variant="body2" color="text.secondary">
                {t('driveBackup.automaticConnect')}
              </Typography>
            ) : null}
            {preferenceError && (
              <Alert severity="error">
                {t('driveBackup.error.automaticPreference')}
              </Alert>
            )}
          </Stack>
          <Button onClick={() => setOpen(true)}>
            {t('driveBackup.manage')}
          </Button>
        </Stack>
      </CardContent>
      {open && (
        <DriveBackupDialog
          {...drive}
          {...props}
          recovery={recovery}
          onRecovery={(data) =>
            setRecovery((firstFailure) => firstFailure ?? data)
          }
          onClose={() => setOpen(false)}
        />
      )}
    </CardThemed>
  )
}

function DriveModal({
  title,
  icon,
  onClose,
  maxWidth = 'sm',
  children,
}: {
  title: string
  icon?: ReactNode
  onClose?: () => void
  maxWidth?: 'sm' | 'md'
  children: ReactNode
}) {
  const { t } = useTranslation('drive')
  const titleId = useId()
  return (
    <ModalWrapper
      open
      onClose={onClose}
      containerProps={{
        maxWidth,
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': titleId,
      }}
    >
      <CardThemed>
        <CardContent
          sx={{ py: 1, display: 'flex', alignItems: 'center', gap: 1 }}
        >
          {icon}
          <Typography id={titleId} component="h2" variant="h6" sx={{ flex: 1 }}>
            {title}
          </Typography>
          <IconButton
            aria-label={t('driveBackup.close')}
            disabled={!onClose}
            onClick={onClose}
          >
            <Close />
          </IconButton>
        </CardContent>
        <Divider />
        {children}
      </CardThemed>
    </ModalWrapper>
  )
}

function RestoreRecoveryAlert({
  recovery,
}: {
  recovery: DatabaseSnapshotRecovery
}) {
  const { t } = useTranslation('drive')
  return (
    <Alert severity="error">
      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="body2">
          {t('driveBackup.error.rollback')}
        </Typography>
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(recovery)], { type: 'application/json' })
            )
            const link = document.createElement('a')
            link.href = url
            link.download = `${recovery.storageType}-database-recovery.json`
            document.body.append(link)
            link.click()
            link.remove()
            window.setTimeout(() => URL.revokeObjectURL(url), 0)
          }}
        >
          {t('driveBackup.downloadRecovery')}
        </Button>
      </Stack>
    </Alert>
  )
}

function DriveBackupDialog<T>({
  config: { api, appName },
  adapter,
  databases,
  setDatabases,
  session,
  rememberedAccount,
  identity,
  loadIdentity,
  connecting,
  connect: connectDrive,
  forgetAccount: forgetDriveAccount,
  clearSession,
  recordBackupCompletion,
  recovery,
  onRecovery,
  onClose,
}: DriveBackupCardProps<T> &
  DriveSessionState & {
    recovery?: DatabaseSnapshotRecovery
    onRecovery: (recovery: DatabaseSnapshotRecovery) => void
    onClose: () => void
  }) {
  const { t } = useTranslation('drive')
  const { applyDriveRestore, prepareDriveRestore, serializeDriveSnapshot } =
    adapter
  const {
    createDriveBackup,
    deleteDriveBackup,
    listDriveBackups,
    readDriveBackup,
    updateDriveBackup,
  } = api
  const [working, setWorking] = useState(false)
  const busy = working || connecting
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)
  const [backupName, setBackupName] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [page, setPage] = useState<DriveBackupPage>()
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  )
  const [listRevision, setListRevision] = useState(0)
  const [selectedIds, setSelectedIds] = useState<Set<string>>()
  const accountId = useId()
  const [action, setAction] = useState<
    | { kind: 'rename'; backup: DriveBackup; name: string }
    | { kind: 'delete'; backup: DriveBackup }
    | {
        kind: 'deleteSelected'
        backups: DriveBackup[]
        statuses?: Map<string, BatchDeleteStatus>
      }
  >()
  const [preview, setPreview] = useState<{
    backup: DriveBackup
    replacements: PreparedDriveSnapshotSlot[]
  }>()

  useEffect(() => {
    void loadIdentity()
  }, [loadIdentity])

  const token = session?.token
  const activeToken = useRef(token)
  const snapshotWork = useRef<AbortController>()
  useLayoutEffect(() => {
    // A cached session can change in another tab while a request is pending.
    activeToken.current = token
    const controller = new AbortController()
    snapshotWork.current = controller
    setPage(undefined)
    setSelectedIds(undefined)
    setPreview(undefined)
    setAction(undefined)
    setBackupName('')
    setListStatus('loading')
    setSaved(false)
    return () => {
      activeToken.current = undefined
      controller.abort()
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    let ignore = false
    setListStatus('loading')
    void listDriveBackups(token, undefined, favoritesOnly).then(
      (next) => {
        if (ignore || activeToken.current !== token) return
        setPage(next)
        setListStatus('ready')
      },
      (reason: unknown) => {
        if (ignore || activeToken.current !== token) return
        if (reason instanceof DriveRequestError && reason.status === 401) {
          clearSession(token)
          setError('driveBackup.error.expired')
        } else {
          setListStatus('error')
        }
      }
    )
    return () => {
      ignore = true
    }
  }, [token, favoritesOnly, listRevision, clearSession, listDriveBackups])

  async function connect(accountHint?: string) {
    setError(undefined)
    setSaved(false)
    setError(await connectDrive(accountHint))
  }

  function forgetAccount() {
    forgetDriveAccount()
    setPage(undefined)
    setSaved(false)
    setError(undefined)
  }

  async function run<T>(
    task: (token: string) => Promise<T>,
    errorKey: string,
    onSuccess: (result: T) => void
  ) {
    setWorking(true)
    setSaved(false)
    setError(undefined)
    try {
      if (!session || session.expiresAt <= Date.now())
        throw new DriveRequestError(401)
      const result = await task(session.token)
      if (activeToken.current === token) onSuccess(result)
    } catch (reason) {
      if (activeToken.current !== token) return
      if (reason instanceof DriveRequestError && reason.status === 401) {
        clearSession(token)
        setError('driveBackup.error.expired')
      } else {
        setError(errorKey)
      }
    } finally {
      setWorking(false)
    }
  }

  function save() {
    const signal = snapshotWork.current?.signal
    return run(
      async (token) => {
        const snapshot = await serializeDriveSnapshot(databases, signal)
        signal?.throwIfAborted()
        await createDriveBackup(token, snapshot, backupName)
        recordBackupCompletion('manual')
      },
      'driveBackup.error.save',
      () => {
        setBackupName('')
        if (favoritesOnly) setPage(undefined)
        setFavoritesOnly(false)
        refreshBackups()
        setSaved(true)
      }
    )
  }

  function resetSelection() {
    setSelectedIds(undefined)
    setError((current) =>
      current === 'driveBackup.error.deleteSelected' ? undefined : current
    )
  }

  function refreshBackups() {
    resetSelection()
    setListStatus('loading')
    setListRevision((revision) => revision + 1)
  }

  function loadMore(pageToken: string) {
    return run(
      (token) => listDriveBackups(token, pageToken, favoritesOnly),
      'driveBackup.error.list',
      (next) =>
        setPage((current) => {
          if (!current) return next
          const seen = new Set(current.files.map(({ id }) => id))
          return {
            ...next,
            files: [
              ...current.files,
              ...next.files.filter(({ id }) => !seen.has(id)),
            ],
          }
        })
    )
  }

  function replaceBackup(id: string, replacement?: DriveBackup) {
    setPage(
      (current) =>
        current && {
          ...current,
          files: current.files.flatMap((backup) =>
            backup.id !== id ? [backup] : replacement ? [replacement] : []
          ),
        }
    )
  }

  function toggleFavorite(backup: DriveBackup, favorite: boolean) {
    return run(
      (token) => updateDriveBackup(token, backup.id, { favorite }),
      'driveBackup.error.favorite',
      (updated) =>
        replaceBackup(
          backup.id,
          favoritesOnly && !favorite ? undefined : updated
        )
    )
  }

  function submitAction() {
    if (!action || busy) return
    if (action.kind === 'deleteSelected') {
      if (action.statuses) return
      const { backups } = action
      const signal = snapshotWork.current?.signal
      function markStatus(id: string, status: BatchDeleteStatus) {
        setAction((current) => {
          if (current?.kind !== 'deleteSelected' || current.backups !== backups)
            return current
          const statuses = new Map(current.statuses)
          statuses.set(id, status)
          return { ...current, statuses }
        })
      }
      return run(
        async (token) => {
          const deleted = new Set<string>()
          for (const { id } of backups) {
            signal?.throwIfAborted()
            markStatus(id, 'deleting')
            try {
              await deleteDriveBackup(token, id)
            } catch (reason) {
              if (reason instanceof DriveRequestError && reason.status === 401)
                throw reason
              // A backup that another tab already deleted no longer needs a retry.
              if (
                !(reason instanceof DriveRequestError && reason.status === 404)
              ) {
                markStatus(id, 'failed')
                continue
              }
            }
            deleted.add(id)
            markStatus(id, 'deleted')
          }
          return deleted
        },
        'driveBackup.error.deleteSelected',
        (deleted) => {
          setPage(
            (current) =>
              current && {
                ...current,
                files: current.files.filter(({ id }) => !deleted.has(id)),
              }
          )
          const remaining = backups.filter(({ id }) => !deleted.has(id))
          setSelectedIds(
            remaining.length
              ? new Set(remaining.map(({ id }) => id))
              : undefined
          )
          if (remaining.length) setError('driveBackup.error.deleteSelected')
        }
      )
    }
    const { backup } = action
    if (action.kind === 'delete') {
      return run(
        (token) => deleteDriveBackup(token, backup.id),
        'driveBackup.error.delete',
        () => {
          replaceBackup(backup.id)
          setAction(undefined)
        }
      )
    }
    const name = action.name.trim()
    if (!name || name === backup.name) return
    return run(
      (token) => updateDriveBackup(token, backup.id, { name }),
      'driveBackup.error.rename',
      (updated) => {
        replaceBackup(backup.id, updated)
        setAction(undefined)
      }
    )
  }

  function read(backup: DriveBackup) {
    const signal = snapshotWork.current?.signal
    return run(
      async (token) => {
        const data = await readDriveBackup(token, backup.id)
        return prepareDriveRestore(data, signal)
      },
      'driveBackup.error.read',
      (replacements) => {
        if (replacements) setPreview({ backup, replacements })
        else setError('driveBackup.error.invalid')
      }
    )
  }

  if (action) {
    const deleting = action.kind !== 'rename'
    const batchStarted = action.kind === 'deleteSelected' && !!action.statuses
    const title = t(
      action.kind === 'deleteSelected'
        ? 'driveBackup.deleteSelected'
        : deleting
          ? 'driveBackup.delete'
          : 'driveBackup.rename'
    )
    const cancel = () => {
      setAction(undefined)
      setError(undefined)
    }
    return (
      <DriveModal
        title={title}
        icon={deleting ? <Delete /> : <Edit />}
        onClose={busy ? undefined : cancel}
      >
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault()
            void submitAction()
          }}
        >
          <CardContent>
            <Stack spacing={2}>
              {deleting ? (
                !batchStarted && (
                  <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
                    {action.kind === 'deleteSelected'
                      ? t('driveBackup.deleteSelectedWarning', {
                          count: action.backups.length,
                        })
                      : t('driveBackup.deleteWarning', {
                          name: action.backup.name,
                        })}
                  </Alert>
                )
              ) : (
                <TextField
                  autoFocus
                  disabled={busy}
                  label={t('driveBackup.name')}
                  value={action.name}
                  onChange={(event) =>
                    setAction({ ...action, name: event.target.value })
                  }
                />
              )}
              {action.kind === 'deleteSelected' && (
                <DriveBatchDeleteProgress
                  backups={action.backups}
                  statuses={action.statuses}
                />
              )}
              {busy && action.kind !== 'deleteSelected' && <LinearProgress />}
              {error && <Alert severity="error">{t(error, { appName })}</Alert>}
            </Stack>
          </CardContent>
          <Divider />
          <CardActions sx={{ justifyContent: 'flex-end' }}>
            {batchStarted ? (
              !busy && (
                <Button autoFocus onClick={cancel}>
                  {t('driveBackup.back')}
                </Button>
              )
            ) : (
              <>
                <Button
                  autoFocus={deleting}
                  variant="text"
                  disabled={busy}
                  onClick={cancel}
                >
                  {t('driveBackup.cancel')}
                </Button>
                <Button
                  type="submit"
                  color={deleting ? 'error' : 'info'}
                  disabled={
                    busy ||
                    (!deleting &&
                      (!action.name.trim() ||
                        action.name.trim() === action.backup.name))
                  }
                >
                  {title}
                </Button>
              </>
            )}
          </CardActions>
        </Box>
      </DriveModal>
    )
  }

  if (preview) {
    const { backup, replacements } = preview

    const back = () => {
      setPreview(undefined)
      setError(undefined)
    }
    return (
      <DriveModal
        title={t('driveBackup.restore')}
        icon={<Restore />}
        onClose={back}
        maxWidth="md"
      >
        <CardContent>
          <Stack spacing={2}>
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              {t('driveBackup.preview', {
                name: backup.name,
                date: new Date(backup.createdTime).toLocaleString(),
              })}
            </Typography>
            <Alert severity="warning">
              {t('driveBackup.replaceAllWarning')}
            </Alert>
            <DriveRestoreComparison
              databases={databases}
              adapter={adapter}
              replacements={replacements}
            />
            {recovery && <RestoreRecoveryAlert recovery={recovery} />}
            {error && <Alert severity="error">{t(error, { appName })}</Alert>}
          </Stack>
        </CardContent>
        <Divider />
        <CardActions sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button autoFocus variant="text" onClick={back}>
            {t('driveBackup.back')}
          </Button>
          <Button
            color="warning"
            onClick={() => {
              try {
                setDatabases(applyDriveRestore(databases, replacements))
                onClose()
              } catch (error) {
                if (error instanceof DatabaseSnapshotRollbackError) {
                  onRecovery(error.recovery)
                  setError(undefined)
                } else setError('driveBackup.error.restore')
              }
            }}
          >
            {t('driveBackup.replaceAll')}
          </Button>
        </CardActions>
      </DriveModal>
    )
  }

  const listLoading = listStatus === 'loading'
  const listDisabled = busy || listLoading
  const nextPageToken = page?.nextPageToken
  const files = page?.files ?? []
  const selectedBackups = selectedIds
    ? files.filter(({ id }) => selectedIds.has(id))
    : []
  const allSelected =
    files.length > 0 && selectedBackups.length === files.length
  const accountSummary = session
    ? session.account
      ? t('driveBackup.connectedAccount', { email: session.account })
      : t('driveBackup.accountUnavailable')
    : rememberedAccount
      ? t('driveBackup.rememberedAccount', { email: rememberedAccount })
      : undefined
  const accountControls = (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">
        {t('driveBackup.savedAccessNotice')}
      </Typography>
      {identity === 'error' && (
        <Alert
          severity="error"
          action={
            <Button variant="text" color="inherit" onClick={loadIdentity}>
              {t('driveBackup.retry')}
            </Button>
          }
        >
          {t('driveBackup.error.script')}
        </Alert>
      )}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {!session && identity !== 'error' && (
          <Button
            color="info"
            disabled={identity !== 'ready' || busy}
            onClick={() => connect(rememberedAccount)}
          >
            {t(
              rememberedAccount ? 'driveBackup.continue' : 'driveBackup.connect'
            )}
          </Button>
        )}
        {(session || rememberedAccount) && (
          <>
            <Button
              variant="text"
              disabled={identity !== 'ready' || busy}
              onClick={() => connect()}
            >
              {t('driveBackup.switchAccount')}
            </Button>
            <Button variant="text" disabled={busy} onClick={forgetAccount}>
              {t('driveBackup.forgetAccount')}
            </Button>
            {isDev && session && (
              <Button
                variant="text"
                color="warning"
                disabled={busy}
                onClick={() => clearSession(session.token)}
              >
                {t('driveBackup.clearAccessTokenDev')}
              </Button>
            )}
          </>
        )}
      </Stack>
    </Stack>
  )

  return (
    <DriveModal
      title={t('driveBackup.modalTitle')}
      icon={<Cloud />}
      onClose={onClose}
    >
      {(busy || (!session && identity === 'loading')) && <LinearProgress />}
      {recovery && (
        <CardContent sx={{ pb: 0 }}>
          <RestoreRecoveryAlert recovery={recovery} />
        </CardContent>
      )}
      {error && (
        <CardContent sx={{ pb: 0 }}>
          <Alert severity="error">{t(error, { appName })}</Alert>
        </CardContent>
      )}
      {session ? (
        <>
          <Accordion disableGutters elevation={0} square>
            <AccordionSummary
              id={accountId}
              aria-controls={`${accountId}-details`}
              expandIcon={<ExpandMore />}
            >
              <Stack sx={{ overflowWrap: 'anywhere' }}>
                <Typography>{t('driveBackup.account')}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {accountSummary}
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>{accountControls}</AccordionDetails>
          </Accordion>
          <Divider />
          <CardContent>
            <CardThemed
              bgt="light"
              component="form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!busy) void save()
              }}
            >
              <CardContent>
                <Stack spacing={1.5}>
                  <div>
                    <Typography component="h3" variant="h6">
                      {t('driveBackup.createTitle')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {t('driveBackup.createDescription')}
                    </Typography>
                  </div>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <TextField
                      fullWidth
                      size="small"
                      label={t('driveBackup.nameOptional')}
                      value={backupName}
                      disabled={busy}
                      onChange={(event) => setBackupName(event.target.value)}
                    />
                    <Button
                      type="submit"
                      color="info"
                      startIcon={<CloudUpload />}
                      disabled={busy}
                      sx={{ flexShrink: 0 }}
                    >
                      {t('driveBackup.save')}
                    </Button>
                  </Stack>
                  {saved && (
                    <Alert severity="success">{t('driveBackup.saved')}</Alert>
                  )}
                </Stack>
              </CardContent>
            </CardThemed>
          </CardContent>
          <Divider />
          <CardContent>
            <Stack spacing={1.5}>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                }}
              >
                <Typography component="h3" variant="h6">
                  {t('driveBackup.list')}
                </Typography>
                <Stack direction="row" sx={{ alignItems: 'center' }}>
                  <FormControlLabel
                    label={t('driveBackup.favoritesOnly')}
                    control={
                      <Checkbox
                        size="small"
                        checked={favoritesOnly}
                        disabled={listDisabled}
                        onChange={(_, checked) => {
                          setFavoritesOnly(checked)
                          resetSelection()
                          setPage(undefined)
                          setListStatus('loading')
                        }}
                      />
                    }
                  />
                  <Tooltip title={t('driveBackup.refresh')}>
                    <span>
                      <IconButton
                        size="small"
                        aria-label={t('driveBackup.refresh')}
                        disabled={listDisabled}
                        onClick={refreshBackups}
                      >
                        <Refresh />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              </Stack>
              {listLoading && (
                <LinearProgress aria-label={t('driveBackup.loadingBackups')} />
              )}
              {listStatus === 'error' && (
                <Alert severity="error">{t('driveBackup.error.list')}</Alert>
              )}
              {(files.length > 0 || selectedIds) && (
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <Button
                    size="small"
                    variant="text"
                    disabled={listDisabled}
                    onClick={() =>
                      selectedIds ? resetSelection() : setSelectedIds(new Set())
                    }
                  >
                    {t(
                      selectedIds
                        ? 'driveBackup.doneSelecting'
                        : 'driveBackup.selectBackups'
                    )}
                  </Button>
                  {selectedIds && (
                    <>
                      <FormControlLabel
                        label={t('driveBackup.selectAllShown')}
                        control={
                          <Checkbox
                            size="small"
                            disabled={listDisabled || !files.length}
                            checked={allSelected}
                            indeterminate={
                              selectedBackups.length > 0 && !allSelected
                            }
                            onChange={(_, checked) =>
                              setSelectedIds(
                                new Set(
                                  checked ? files.map(({ id }) => id) : []
                                )
                              )
                            }
                          />
                        }
                      />
                      <Button
                        size="small"
                        color="error"
                        startIcon={<Delete />}
                        disabled={listDisabled || !selectedBackups.length}
                        onClick={() => {
                          setError(undefined)
                          setAction({
                            kind: 'deleteSelected',
                            backups: selectedBackups,
                          })
                        }}
                      >
                        {t('driveBackup.deleteSelectedCount', {
                          count: selectedBackups.length,
                        })}
                      </Button>
                    </>
                  )}
                </Stack>
              )}
              {files.length > 0 && (
                <CardThemed bgt="light">
                  <List disablePadding aria-label={t('driveBackup.list')}>
                    {files.map((backup, index) => (
                      <DriveBackupRow
                        key={backup.id}
                        backup={backup}
                        disabled={listDisabled}
                        divider={index < files.length - 1}
                        selection={
                          selectedIds && {
                            checked: selectedIds.has(backup.id),
                            onChange: (checked) =>
                              setSelectedIds((current) => {
                                if (!current) return current
                                const next = new Set(current)
                                if (checked) next.add(backup.id)
                                else next.delete(backup.id)
                                return next
                              }),
                          }
                        }
                        onRestore={() => read(backup)}
                        onFavorite={(favorite) =>
                          toggleFavorite(backup, favorite)
                        }
                        onRename={() => {
                          setError(undefined)
                          setAction({
                            kind: 'rename',
                            backup,
                            name: backup.name,
                          })
                        }}
                        onDelete={() => {
                          setError(undefined)
                          setAction({ kind: 'delete', backup })
                        }}
                      />
                    ))}
                  </List>
                </CardThemed>
              )}
              {listStatus === 'ready' &&
                !page?.files.length &&
                !nextPageToken && (
                  <Typography variant="body2" color="text.secondary">
                    {t(
                      favoritesOnly
                        ? 'driveBackup.emptyFavorites'
                        : 'driveBackup.empty',
                      { appName }
                    )}
                  </Typography>
                )}
              {nextPageToken && (
                <Button
                  variant="text"
                  disabled={listDisabled}
                  onClick={() => loadMore(nextPageToken)}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {t('driveBackup.more')}
                </Button>
              )}
            </Stack>
          </CardContent>
        </>
      ) : (
        <CardContent>
          <Stack spacing={2}>
            <Typography>{t('driveBackup.description')}</Typography>
            {accountSummary && (
              <Typography sx={{ overflowWrap: 'anywhere' }}>
                {accountSummary}
              </Typography>
            )}
            {accountControls}
          </Stack>
        </CardContent>
      )}
    </DriveModal>
  )
}

function DriveBackupRow({
  backup,
  disabled,
  divider,
  selection,
  onRestore,
  onFavorite,
  onRename,
  onDelete,
}: {
  backup: DriveBackup
  disabled: boolean
  divider: boolean
  selection?: { checked: boolean; onChange: (checked: boolean) => void }
  onRestore: () => void
  onFavorite: (favorite: boolean) => void
  onRename: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation('drive')
  const favorite = backup.appProperties?.favorite === 'true'
  const label = { name: backup.name }
  return (
    <ListItem
      divider={divider}
      disablePadding={!!selection}
      sx={{
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'stretch', sm: 'center' },
        columnGap: 1,
      }}
    >
      <Stack
        component={selection ? 'label' : 'div'}
        direction="row"
        sx={{
          minWidth: 0,
          flex: 1,
          alignItems: 'center',
          ...(selection && {
            alignSelf: 'stretch',
            px: 2,
            py: 1,
            ...(!disabled && {
              cursor: 'pointer',
              '&:hover': { bgcolor: 'action.hover' },
            }),
          }),
        }}
      >
        {selection && (
          <Checkbox
            size="small"
            disabled={disabled}
            checked={selection.checked}
            onChange={(_, checked) => selection.onChange(checked)}
            slotProps={{
              input: { 'aria-label': t('driveBackup.selectNamed', label) },
            }}
          />
        )}
        <Stack
          component="span"
          sx={{ flex: 1, minWidth: 0, my: 0.75, overflowWrap: 'anywhere' }}
        >
          <Typography component="span">{backup.name}</Typography>
          <Typography component="span" variant="body2" color="text.secondary">
            {new Date(backup.createdTime).toLocaleString()}
          </Typography>
        </Stack>
      </Stack>
      {!selection && (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <Tooltip title={t('driveBackup.deleteNamed', label)}>
            <span>
              <IconButton
                size="small"
                aria-label={t('driveBackup.deleteNamed', label)}
                disabled={disabled}
                onClick={onDelete}
              >
                <Delete />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={t('driveBackup.favorite', label)}>
            <span>
              <IconButton
                size="small"
                aria-label={t('driveBackup.favorite', label)}
                aria-pressed={favorite}
                color={favorite ? 'warning' : 'default'}
                disabled={disabled}
                onClick={() => onFavorite(!favorite)}
              >
                {favorite ? <Star /> : <StarBorder />}
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={t('driveBackup.renameNamed', label)}>
            <span>
              <IconButton
                size="small"
                aria-label={t('driveBackup.renameNamed', label)}
                disabled={disabled}
                onClick={onRename}
              >
                <Edit />
              </IconButton>
            </span>
          </Tooltip>
          <Button
            size="small"
            variant="outlined"
            color="info"
            startIcon={<Restore />}
            aria-label={t('driveBackup.restoreNamed', label)}
            disabled={disabled}
            onClick={onRestore}
          >
            {t('driveBackup.restoreButton')}
          </Button>
        </Stack>
      )}
    </ListItem>
  )
}
