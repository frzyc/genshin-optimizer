import {
  CardThemed,
  InfoTooltip,
  ModalWrapper,
} from '@genshin-optimizer/common/ui'
import type { CustomMultiTarget } from '@genshin-optimizer/gi/db'
import {
  initCustomMultiTarget,
  newCustomMultiTargetId,
} from '@genshin-optimizer/gi/db'
import { TeamCharacterContext, useDatabase } from '@genshin-optimizer/gi/db-ui'
import { DataContext } from '@genshin-optimizer/gi/ui'
import { UIData } from '@genshin-optimizer/gi/uidata'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import DashboardCustomizeIcon from '@mui/icons-material/DashboardCustomize'
import {
  Box,
  Button,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  IconButton,
  Skeleton,
  Typography,
} from '@mui/material'
import { Suspense, useCallback, useContext, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import CustomMultiTargetCard from './CustomMultiTargetCard'
import CustomMultiTargetImportBtn from './CustomMultiTargetImportBtn'

// The database makes sure that every stored target has an id
type StoredTarget = CustomMultiTarget & { id: string }

export function CustomMultiTargetModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const database = useDatabase()
  const { t } = useTranslation('page_character')
  const { teamChar, teamCharId } = useContext(TeamCharacterContext)
  const customMultiTargets = teamChar.customMultiTargets as StoredTarget[]
  const [openId, setOpenId] = useState<string | undefined>()

  // Changes are applied to the database right away. Unsaved edits of a target
  // are kept separately, see `CustomMultiTargetCard`.
  const setCustomMultiTargets = useCallback(
    (update: (targets: CustomMultiTarget[]) => CustomMultiTarget[]) =>
      database.teamChars.set(teamCharId, ({ customMultiTargets }) => ({
        customMultiTargets: update(customMultiTargets),
      })),
    [database, teamCharId]
  )
  /** Appends, as the optimization target refers to the targets by index */
  const addCustomMultiTarget = useCallback(
    (target: CustomMultiTarget) => {
      const id = newCustomMultiTargetId()
      setCustomMultiTargets((targets) => [...targets, { ...target, id }])
      return id
    },
    [setCustomMultiTargets]
  )
  const addNewCustomMultiTarget = useCallback(() => {
    setOpenId(
      addCustomMultiTarget(initCustomMultiTarget(customMultiTargets.length + 1))
    )
  }, [addCustomMultiTarget, customMultiTargets.length])
  const updateCustomMultiTarget = useCallback(
    (targetId: string, update: Partial<CustomMultiTarget>) =>
      setCustomMultiTargets((targets) =>
        targets.map((target) =>
          target.id === targetId ? { ...target, ...update } : target
        )
      ),
    [setCustomMultiTargets]
  )
  const deleteCustomMultiTarget = useCallback(
    (targetId: string) =>
      setCustomMultiTargets((targets) =>
        targets.filter(({ id }) => id !== targetId)
      ),
    [setCustomMultiTargets]
  )

  const { data: origUIData, teamData } = useContext(DataContext)
  const dataContextObj = useMemo(() => {
    // Make sure that the fields we're deleting belong to
    // copies. We don't need deep copies though, as the
    // rest of the Data are still intact.
    const origData = origUIData.data[0]
    const newData = {
      ...origData,
      hit: { ...origData.hit },
      infusion: { ...origData.infusion },
    }
    delete newData.hit.reaction
    delete newData.infusion.team
    return {
      data: new UIData(newData, undefined),
      teamData,
    }
  }, [origUIData, teamData])

  const customMultiTargetDisplays = useMemo(
    () =>
      customMultiTargets.map((ctar) => (
        <Grid item key={ctar.id} xs={1}>
          <CustomMultiTargetCard
            customMultiTarget={ctar}
            targetId={ctar.id}
            open={openId === ctar.id}
            onOpen={() => setOpenId(ctar.id)}
            onClose={() => setOpenId(undefined)}
            onRename={(name) => updateCustomMultiTarget(ctar.id, { name })}
            onSave={(content) => updateCustomMultiTarget(ctar.id, content)}
            onSaveAsNew={(name, content) =>
              setOpenId(addCustomMultiTarget({ ...content, name }))
            }
            onDelete={() => deleteCustomMultiTarget(ctar.id)}
          />
        </Grid>
      )),
    [
      addCustomMultiTarget,
      customMultiTargets,
      deleteCustomMultiTarget,
      openId,
      updateCustomMultiTarget,
    ]
  )

  return (
    <DataContext.Provider value={dataContextObj}>
      <ModalWrapper
        open={open}
        onClose={onClose}
        containerProps={{ sx: { overflow: 'visible' } }}
      >
        <Suspense
          fallback={
            <Skeleton variant="rectangular" height="100%" width="100%" />
          }
        >
          <CardThemed>
            <CardHeader
              title={
                <Box display="flex" gap={1} alignItems="center">
                  <DashboardCustomizeIcon />
                  <Typography variant="h6">{t('multiTarget.title')}</Typography>
                  <InfoTooltip
                    title={
                      <Typography>
                        <Trans t={t} i18nKey="multiTarget.info1">
                          Note: Community created Multi-Optimization Targets can
                          be found within the
                          <a
                            href={process.env['NX_URL_DISCORD_GO']}
                            target="_blank"
                            rel="noreferrer"
                          >
                            GO Discord
                          </a>
                          or
                          <a
                            href={process.env['NX_URL_KQM_MULTI_GUIDE']}
                            target="_blank"
                            rel="noreferrer"
                          >
                            KQM Multi-Opt Guide
                          </a>
                          , however the validity of such configurations cannot
                          be guaranteed.
                        </Trans>
                        <br />
                        <br />
                        {t('multiTarget.info2')}
                      </Typography>
                    }
                  />
                </Box>
              }
              action={
                <IconButton onClick={onClose}>
                  <CloseIcon />
                </IconButton>
              }
            />
            <Divider />
            <CardContent
              sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
            >
              <Box>
                <Grid container columns={{ xs: 1, md: 2 }} spacing={2}>
                  <Grid item xs={1}>
                    <Button
                      fullWidth
                      onClick={addNewCustomMultiTarget}
                      startIcon={<AddIcon />}
                    >
                      {t('multiTarget.addNewMTarget')}
                    </Button>
                  </Grid>
                  <Grid item xs={1}>
                    <CustomMultiTargetImportBtn
                      setCustomMultiTarget={addCustomMultiTarget}
                      btnProps={{ fullWidth: true }}
                    />
                  </Grid>
                  {customMultiTargetDisplays}
                </Grid>
              </Box>
            </CardContent>
          </CardThemed>
        </Suspense>
      </ModalWrapper>
    </DataContext.Provider>
  )
}
