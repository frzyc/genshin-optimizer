import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import { useBoolState } from '@genshin-optimizer/common/react-util'
import {
  CardThemed,
  InfoTooltip,
  ModalWrapper,
  TextFieldLazy,
} from '@genshin-optimizer/common/ui'
import { arrayMove, clamp, deepClone } from '@genshin-optimizer/common/util'
import type {
  CustomMultiTarget,
  CustomMultiTargetContent,
  CustomTarget,
} from '@genshin-optimizer/gi/db'
import {
  customMultiTargetContent,
  initCustomTarget,
  targetListToExpression,
  validateCustomMultiTarget,
} from '@genshin-optimizer/gi/db'
import { TeamCharacterContext, useDatabase } from '@genshin-optimizer/gi/db-ui'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import ContentPasteIcon from '@mui/icons-material/ContentPaste'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import SaveIcon from '@mui/icons-material/Save'
import UndoIcon from '@mui/icons-material/Undo'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  CardHeader,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  TextField,
  Typography,
} from '@mui/material'
import { useCallback, useContext, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { TargetSelectorModal } from '../Tabs/TabOptimize/Components/TargetSelectorModal'
import CustomTargetDisplay from './CustomTargetDisplay'
import JsonDescWarning from './JsonDescWarning'
import MTargetEditor from './MTargetEditor'
import type { ExpressionContent } from './TargetExpressionEditor'
import TargetExpressionEditor from './TargetExpressionEditor'

function hasContent({ targets, expression, functions }: CustomMultiTarget) {
  return (
    !!targets.length ||
    !!functions?.length ||
    !!expression?.some(({ type }) => type !== 'null')
  )
}

/**
 * Validation drops functions and arguments without a unique name, as well as
 * references to the ones that are not available in that expression
 */
function losesNames(
  before: CustomMultiTargetContent,
  after: CustomMultiTargetContent
) {
  const count = ({
    functions = [],
    expression = [],
  }: CustomMultiTargetContent) =>
    [expression, ...functions.map(({ expression }) => expression)]
      .flat()
      .filter(({ type }) => type === 'function').length +
    functions.reduce((total, { args }) => total + 1 + args.length, 0)
  return count(after) < count(before)
}

/** Lazy text fields only apply their text when they lose focus */
function applyFocusedField() {
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur()
}

/**
 * The content is edited like a document: edits go to a draft, which survives
 * a page reload, and reach the target only when saved. Renaming is immediate.
 */
export default function CustomMultiTargetCard({
  customMultiTarget: saved,
  targetId,
  open,
  onOpen,
  onClose,
  onRename,
  onSave,
  onSaveAsNew,
  onDelete,
}: {
  customMultiTarget: CustomMultiTarget
  targetId: string
  open: boolean
  onOpen: () => void
  onClose: () => void
  onRename: (name: string) => void
  onSave: (content: CustomMultiTargetContent) => void
  onSaveAsNew: (name: string, content: CustomMultiTargetContent) => void
  onDelete: () => void
}) {
  const { t } = useTranslation('page_character')
  const { customTargetDrafts } = useDatabase()
  const { teamCharId } = useContext(TeamCharacterContext)
  const draftKey = customTargetDrafts.draftKey(teamCharId, targetId)
  const draft = useDataManagerBase(customTargetDrafts, draftKey)
  const target: CustomMultiTarget = useMemo(
    () => ({ name: saved.name, ...customMultiTargetContent(draft ?? saved) }),
    [draft, saved]
  )
  const { name, description } = target
  const [descIsJson, setDescIsJson] = useState(false)
  const [showUnsaved, onShowUnsaved, onHideUnsaved] = useBoolState()
  const [newName, setNewName] = useState<string | undefined>()

  const editContent = useCallback(
    (
      edit: (
        content: CustomMultiTargetContent
      ) => Partial<CustomMultiTargetContent>
    ) =>
      customTargetDrafts.edit(teamCharId, targetId, (content) => ({
        ...content,
        ...edit(content),
      })),
    [customTargetDrafts, targetId, teamCharId]
  )
  const setTargets = useCallback(
    (targets: CustomTarget[]) => editContent(() => ({ targets })),
    [editContent]
  )
  const editExpression = useCallback(
    (edit: (content: ExpressionContent) => void) =>
      editContent(({ expression = [], functions = [] }) => {
        const content = structuredClone({ expression, functions })
        edit(content)
        return content
      }),
    [editContent]
  )

  const discardDraft = () => customTargetDrafts.remove(draftKey)

  /** Validated latest content, undefined if it should not be saved */
  const getValidContent = () => {
    const content = customTargetDrafts.getContent(teamCharId, targetId)
    if (!content) return undefined
    const valid = validateCustomMultiTarget({ name, ...content })
    if (!valid) {
      window.alert(t('multiTarget.invalid'))
      return undefined
    }
    if (
      losesNames(content, valid) &&
      !window.confirm(t('multiTarget.confirmLosesNames'))
    )
      return undefined
    return customMultiTargetContent(valid)
  }

  const save = () => {
    applyFocusedField()
    if (!customTargetDrafts.get(draftKey)) return true
    const content = getValidContent()
    if (!content) return false
    onSave(content)
    discardDraft()
    return true
  }

  const saveAsNew = () => {
    if (!newName?.trim()) return
    const content = getValidContent()
    if (!content) return
    setNewName(undefined)
    onSaveAsNew(newName, content)
    // Same as in documents: the edits went to the new one
    discardDraft()
  }

  const close = () => {
    onHideUnsaved()
    setNewName(undefined)
    onClose()
  }
  const requestClose = () => {
    applyFocusedField()
    // Read from the database, the applied field is not rendered yet
    if (customTargetDrafts.get(draftKey)) onShowUnsaved()
    else close()
  }

  const onDiscard = () => {
    if (window.confirm(t('multiTarget.confirmDiscard'))) discardDraft()
  }

  const onDeleteConfirm = () => {
    if (
      (draft || hasContent(saved)) &&
      !window.confirm(t('multiTarget.confirmDelete', { name }))
    )
      return
    onDelete()
  }

  /**
   * Appends a new custom target (optionally with `multi` variants) and
   * selects it, so the newly added target is immediately shown for editing.
   */
  const addTarget = useCallback(
    (t: string[], multi?: number) => {
      const targets = [...target.targets, initCustomTarget(t, multi)]
      setTargets(targets)
      setSelectedTarget(targets.length - 1)
    },
    [target.targets, setTargets]
  )

  const setCustomTarget = useCallback(
    (index: number) => (ctarget: CustomTarget) => {
      const targets = [...target.targets]
      targets[index] = ctarget
      setTargets(targets)
    },
    [target.targets, setTargets]
  )

  const deleteCustomTarget = useCallback(
    (index: number) => () => {
      if (
        Object.values(target.targets[index].bonusStats).length &&
        !window.confirm(t('multiTarget.confirm'))
      )
        return
      const targets = [...target.targets]
      targets.splice(index, 1)
      setTargets(targets)
    },
    [target.targets, setTargets, t]
  )

  const [selectedTarget, setSelectedTarget] = useState(-1)
  const setTargetIndex = useCallback(
    (oldInd: number) => (newRank?: number) => {
      if (newRank === undefined || newRank === 0) return
      newRank = clamp(newRank, 1, target.targets.length)
      const newInd = newRank - 1
      const targets = [...target.targets]
      arrayMove(targets, oldInd, newInd)
      setTargets(targets)
      setSelectedTarget(newRank - 1)
    },
    [target.targets, setTargets]
  )

  const dupCustomTarget = useCallback(
    (index: number) => () => {
      const targets = [...target.targets]
      targets.splice(index, 0, deepClone(targets[index]))
      setTargets(targets)
    },
    [target.targets, setTargets]
  )

  const copyToClipboard = () =>
    navigator.clipboard
      .writeText(JSON.stringify(target))
      .then(() => alert(t('multiTarget.copyMsg')))
      .catch(console.error)

  const customTargetDisplays = useMemo(
    () =>
      target.targets.map((t, i) => (
        <CustomTargetDisplay
          key={t.path.join() + i}
          selected={selectedTarget === i}
          setSelect={() =>
            selectedTarget === i ? setSelectedTarget(-1) : setSelectedTarget(i)
          }
          customTarget={t}
          rank={i + 1}
        />
      )),
    [selectedTarget, target.targets]
  )
  const selectedTargetValid = clamp(
    selectedTarget,
    -1,
    target.targets.length - 1
  )

  return (
    <>
      <CardThemed bgt="light">
        <CardActionArea onClick={onOpen}>
          <CardHeader
            title={
              <Box display="flex" gap={1} alignItems="center">
                {saved.expression ? (
                  <Chip
                    sx={{ minWidth: '8em' }}
                    color="electro"
                    label={
                      <Trans t={t} i18nKey="multiTarget.expression">
                        Expression
                      </Trans>
                    }
                  />
                ) : (
                  <Chip
                    sx={{ minWidth: '8em' }}
                    color={saved.targets.length ? 'success' : undefined}
                    label={
                      <Trans
                        t={t}
                        i18nKey="multiTarget.target"
                        count={saved.targets.length}
                      >
                        {{ count: saved.targets.length }} Targets
                      </Trans>
                    }
                  />
                )}
                <Typography>{name}</Typography>
                {saved.description && (
                  <InfoTooltip
                    title={<Typography>{saved.description}</Typography>}
                  />
                )}
                {draft && (
                  <Chip color="warning" label={t('multiTarget.unsaved')} />
                )}
              </Box>
            }
          />
        </CardActionArea>
      </CardThemed>
      <ModalWrapper open={open} onClose={requestClose}>
        <CardThemed sx={{ overflow: 'visible' }}>
          <CardHeader
            title={
              <Box display="flex" gap={1} alignItems="center">
                <span>{name}</span>
                {draft && (
                  <Chip color="warning" label={t('multiTarget.unsaved')} />
                )}
              </Box>
            }
            action={
              <IconButton onClick={requestClose}>
                <CloseIcon />
              </IconButton>
            }
          />
          <Divider />
          <CardContent
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <TextFieldLazy
              fullWidth
              label={t('multiTarget.label')}
              value={name}
              onChange={(newName) => newName !== name && onRename(newName)}
            />
            {description && descIsJson && <JsonDescWarning />}
            <TextFieldLazy
              fullWidth
              label={t('multiTarget.desc')}
              value={description}
              onChange={(description) => {
                setDescIsJson(
                  description
                    ? (() => {
                        try {
                          JSON.parse(description)
                          return true
                        } catch (_e) {
                          return false
                        }
                      })()
                    : false
                )
                editContent(() => ({ description }))
              }}
              multiline
              minRows={2}
            />

            <Box display="flex" gap={2} flexWrap="wrap">
              <Button
                onClick={save}
                color={draft ? 'success' : 'info'}
                sx={{ flexGrow: 1 }}
                startIcon={<SaveIcon />}
              >
                {t('multiTarget.save')}
              </Button>
              <Button
                onClick={() =>
                  setNewName(
                    newName === undefined ? `${name} (Copy)` : undefined
                  )
                }
                color="info"
                sx={{ flexGrow: 1 }}
                startIcon={<ContentCopyIcon />}
              >
                {t('multiTarget.saveAsNew')}
              </Button>
              {draft && (
                <Button
                  onClick={onDiscard}
                  color="warning"
                  sx={{ flexGrow: 1 }}
                  startIcon={<UndoIcon />}
                >
                  {t('multiTarget.discard')}
                </Button>
              )}
              <Button
                color="info"
                onClick={copyToClipboard}
                startIcon={<ContentPasteIcon />}
                sx={{ flexGrow: 1 }}
              >
                {t('multiTarget.export')}
              </Button>
              {!target.expression && (
                <Button
                  color="warning"
                  onClick={() =>
                    editContent((content) =>
                      customMultiTargetContent(
                        targetListToExpression({ name, ...content })
                      )
                    )
                  }
                >
                  {t`multiTarget.convertToExpression`}
                </Button>
              )}
              <Button color="error" onClick={onDeleteConfirm}>
                <DeleteForeverIcon />
              </Button>
            </Box>
            {newName !== undefined && (
              <Box display="flex" gap={2}>
                <TextField
                  autoFocus
                  fullWidth
                  size="small"
                  label={t('multiTarget.newName')}
                  value={newName}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveAsNew()
                    if (e.key !== 'Escape') return
                    // Only close the field, not the whole editor
                    e.stopPropagation()
                    setNewName(undefined)
                  }}
                />
                <Button
                  color="success"
                  disabled={!newName.trim()}
                  onClick={saveAsNew}
                >
                  {t('multiTarget.create')}
                </Button>
                <Button color="info" onClick={() => setNewName(undefined)}>
                  {t('multiTarget.cancel')}
                </Button>
              </Box>
            )}
          </CardContent>
          <Divider />
          <CardContent
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              position: 'relative',
            }}
          >
            {target.expression ? (
              <TargetExpressionEditor
                expression={target.expression}
                functions={target.functions}
                editContent={editExpression}
              />
            ) : (
              <>
                {customTargetDisplays}
                <AddCustomTargetBtn setTarget={addTarget} />
                {target.targets[selectedTargetValid] && (
                  <MTargetEditor
                    customTarget={target.targets[selectedTargetValid]}
                    setCustomTarget={setCustomTarget(selectedTargetValid)}
                    deleteCustomTarget={deleteCustomTarget(selectedTargetValid)}
                    rank={selectedTargetValid + 1}
                    maxRank={target.targets.length}
                    setTargetIndex={setTargetIndex(selectedTargetValid)}
                    onDup={dupCustomTarget(selectedTargetValid)}
                  />
                )}
              </>
            )}
          </CardContent>
        </CardThemed>
      </ModalWrapper>
      <Dialog open={showUnsaved} onClose={onHideUnsaved}>
        <DialogTitle>{t('multiTarget.unsaved')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('multiTarget.unsavedPrompt', { name })}
          </DialogContentText>
        </DialogContent>
        <DialogActions disableSpacing sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button color="info" onClick={onHideUnsaved}>
            {t('multiTarget.cancel')}
          </Button>
          <Button
            color="error"
            onClick={() => {
              discardDraft()
              close()
            }}
          >
            {t('multiTarget.deleteDraft')}
          </Button>
          <Button color="warning" onClick={close}>
            {t('multiTarget.keepDraft')}
          </Button>
          <Button
            color="success"
            onClick={() => (save() ? close() : onHideUnsaved())}
          >
            {t('multiTarget.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

function AddCustomTargetBtn({
  setTarget,
}: {
  setTarget: (t: string[], m?: number) => void
}) {
  const { t } = useTranslation('page_character')
  const [show, onShow, onClose] = useBoolState(false)
  const setTargetHandler = useCallback(
    (target: string[], multi?: number) => {
      onClose()
      setTarget(target, multi)
    },
    [onClose, setTarget]
  )

  return (
    <>
      <Button fullWidth onClick={onShow} startIcon={<AddIcon />} sx={{ mb: 1 }}>
        {t('multiTarget.addNewTarget')}
      </Button>
      <TargetSelectorModal
        showEmptyTargets
        flatOnly
        excludeHeal
        show={show}
        onClose={onClose}
        setTarget={setTargetHandler}
        excludeSections={[
          'basic',
          'bonusStats',
          'custom',
          'character',
          'teamBuff',
        ]}
      />
    </>
  )
}
