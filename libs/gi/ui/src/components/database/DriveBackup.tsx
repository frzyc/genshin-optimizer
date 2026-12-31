import {
  type DriveDatabaseAdapter,
  DriveAutomaticBackup as SharedDriveAutomaticBackup,
  DriveBackupCard as SharedDriveBackupCard,
  DriveSessionProvider as SharedDriveSessionProvider,
} from '@genshin-optimizer/common/database-ui'
import type { ArtCharDatabase } from '@genshin-optimizer/gi/db'
import { DatabaseContext } from '@genshin-optimizer/gi/db-ui'
import { type ReactNode, useContext } from 'react'
import { databaseSummaryCountKeys, summarizeDatabase } from './databaseSummary'
import {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
} from './driveSnapshot'
import { genshinDriveConfig } from './googleDrive'

const adapter: DriveDatabaseAdapter<ArtCharDatabase> = {
  applyDriveRestore,
  prepareDriveRestore,
  serializeDriveSnapshot,
  summarizeDatabase,
  countNamespace: 'settings',
  countLabels: Object.fromEntries(
    databaseSummaryCountKeys.map((key) => [key, `count.${key}`])
  ),
}

export function DriveSessionProvider({
  children,
  clientId,
}: {
  children: ReactNode
  clientId?: string
}) {
  return (
    <SharedDriveSessionProvider config={genshinDriveConfig} clientId={clientId}>
      {children}
    </SharedDriveSessionProvider>
  )
}

export function DriveAutomaticBackup() {
  const { databases } = useContext(DatabaseContext)
  return (
    <SharedDriveAutomaticBackup
      databases={databases}
      serializeDriveSnapshot={serializeDriveSnapshot}
    />
  )
}

export function DriveBackupCard() {
  const { databases, setDatabases } = useContext(DatabaseContext)
  return (
    <SharedDriveBackupCard
      adapter={adapter}
      databases={databases}
      setDatabases={setDatabases}
    />
  )
}
