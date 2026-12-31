import {
  createDriveBackupConfig,
  DriveAutomaticBackup,
  DriveBackupCard,
  type DriveDatabaseAdapter,
  DriveSessionProvider,
} from '@genshin-optimizer/common/database-ui'
import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import type { ReactNode } from 'react'
import {
  type databaseSummaryCountKeys,
  summarizeDatabase,
} from './databaseSummary'
import {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
} from './driveSnapshot'

const zenlessDriveConfig = createDriveBackupConfig({
  appName: 'Zenless Optimizer',
  storageNamespace: 'zenlessOptimizer',
  backupKind: 'zenless-optimizer-all-databases',
})

const adapter: DriveDatabaseAdapter<ZzzDatabase> = {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
  summarizeDatabase,
  countNamespace: 'page_settings',
  countLabels: {
    characters: 'count.chars',
    discs: 'count.discs',
    wengines: 'count.wengines',
    teams: 'count.teams',
    optimizationConfigs: 'count.optimizationConfigs',
    generatedBuildLists: 'count.generatedBuildLists',
  } satisfies Record<(typeof databaseSummaryCountKeys)[number], string>,
}

export function ZenlessDriveProvider({
  children,
  clientId,
}: {
  children: ReactNode
  clientId?: string
}) {
  const { databases } = useDatabaseContext()
  return (
    <DriveSessionProvider config={zenlessDriveConfig} clientId={clientId}>
      <DriveAutomaticBackup
        databases={databases}
        serializeDriveSnapshot={serializeDriveSnapshot}
      />
      {children}
    </DriveSessionProvider>
  )
}

export function ZenlessDriveBackupCard() {
  const { databases, setDatabases } = useDatabaseContext()
  return (
    <DriveBackupCard
      adapter={adapter}
      databases={databases}
      setDatabases={setDatabases}
    />
  )
}
