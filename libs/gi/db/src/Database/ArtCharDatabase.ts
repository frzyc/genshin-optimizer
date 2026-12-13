import type { DBStorage } from '@genshin-optimizer/common/database'
import { Database, SandboxStorage } from '@genshin-optimizer/common/database'
import { compressToB64Gzip } from '@genshin-optimizer/common/util'
import type { GenderKey } from '@genshin-optimizer/gi/consts'
import type { IGOOD } from '@genshin-optimizer/gi/good'
import { DBMetaEntry } from './DataEntries/DBMetaEntry'
import { DisplayArchiveEntry } from './DataEntries/DisplayArchiveEntry'
import { DisplayArtifactEntry } from './DataEntries/DisplayArtifactEntry'
import { DisplayCharacterEntry } from './DataEntries/DisplayCharacterEntry'
import { DisplayTeamEntry } from './DataEntries/DisplayTeamEntry'
import { DisplayToolEntry } from './DataEntries/DisplayTool'
import { DisplayWeaponEntry } from './DataEntries/DisplayWeaponEntry'
import { ArtifactDataManager } from './DataManagers/ArtifactDataManager'
import { BuildDataManager } from './DataManagers/BuildDataManager'
import { BuildTcDataManager } from './DataManagers/BuildTcDataManager'
import { CharacterDataManager } from './DataManagers/CharacterDataManager'
import { CharMetaDataManager } from './DataManagers/CharMetaDataManager'
import { CustomTargetDraftDataManager } from './DataManagers/CustomTargetDraftDataManager'
import { GeneratedBuildListDataManager } from './DataManagers/GeneratedBuildListDataManager'
import { OptConfigDataManager } from './DataManagers/OptConfigDataManager'
import { PandoGeneratedBuildListDataManager } from './DataManagers/PandoGeneratedBuildListDataManager'
import { PandoOptConfigDataManager } from './DataManagers/PandoOptConfigDataManager'
import { PandoTeamDataManager } from './DataManagers/PandoTeamDataManager'
import { TeamCharacterDataManager } from './DataManagers/TeamCharacterDataManager'
import { TeamDataManager } from './DataManagers/TeamDataManager'
import { WeaponDataManager } from './DataManagers/WeaponDataManager'
import type { IGO, ImportResult } from './exim'
import { GOSource, newImportResult } from './exim'
import { currentDBVersion, migrate, migrateGOOD } from './migrate'
export class ArtCharDatabase extends Database {
  arts: ArtifactDataManager
  chars: CharacterDataManager
  buildTcs: BuildTcDataManager
  weapons: WeaponDataManager
  optConfigs: OptConfigDataManager
  generatedBuildList: GeneratedBuildListDataManager
  charMeta: CharMetaDataManager
  builds: BuildDataManager
  teamChars: TeamCharacterDataManager
  customTargetDrafts: CustomTargetDraftDataManager
  teams: TeamDataManager
  pandoGeneratedBuildList: PandoGeneratedBuildListDataManager
  pandoOptConfigs: PandoOptConfigDataManager
  pandoTeams: PandoTeamDataManager

  dbMeta: DBMetaEntry
  displayWeapon: DisplayWeaponEntry
  displayArtifact: DisplayArtifactEntry
  displayCharacter: DisplayCharacterEntry
  displayArchive: DisplayArchiveEntry
  displayTool: DisplayToolEntry
  displayTeam: DisplayTeamEntry
  dbIndex: 1 | 2 | 3 | 4
  dbVer: number

  constructor(dbIndex: 1 | 2 | 3 | 4, storage: DBStorage) {
    super(storage)
    migrate(storage)
    // Transfer non DataManager/DataEntry data from storage
    this.dbIndex = dbIndex
    this.dbVer = storage.getDBVersion()
    this.storage.setDBVersion(this.dbVer)
    this.storage.setDBIndex(this.dbIndex)

    // Handle Datamanagers
    this.chars = new CharacterDataManager(this)

    // Weapons needs to be instantiated after character to check for relations
    this.weapons = new WeaponDataManager(this)

    // Artifacts needs to be instantiated after character to check for relations
    this.arts = new ArtifactDataManager(this)

    this.weapons.ensureEquipments()

    // Depends on arts
    this.generatedBuildList = new GeneratedBuildListDataManager(this)
    // Depends on arts and generatedBuildList
    this.optConfigs = new OptConfigDataManager(this)

    this.buildTcs = new BuildTcDataManager(this)
    this.charMeta = new CharMetaDataManager(this)

    this.builds = new BuildDataManager(this)

    // Depends on builds, buildTcs, and optConfigs
    this.teamChars = new TeamCharacterDataManager(this)

    // Depends on TeamChar
    this.customTargetDrafts = new CustomTargetDraftDataManager(this)

    // Depends on TeamChar
    this.teams = new TeamDataManager(this)

    this.pandoGeneratedBuildList = new PandoGeneratedBuildListDataManager(this)
    this.pandoOptConfigs = new PandoOptConfigDataManager(this)
    this.pandoTeams = new PandoTeamDataManager(this)

    // Handle DataEntries
    this.dbMeta = new DBMetaEntry(this)
    this.displayWeapon = new DisplayWeaponEntry(this)
    this.displayArtifact = new DisplayArtifactEntry(this)
    this.displayCharacter = new DisplayCharacterEntry(this)
    this.displayTool = new DisplayToolEntry(this)
    this.displayTeam = new DisplayTeamEntry(this)
    this.displayArchive = new DisplayArchiveEntry(this)

    // invalidates character when things change.
    const updateLastEdit = () => this.dbMeta.set({ lastEdit: Date.now() })

    // IMPORTANT: do not follow changes made to dbMeta,
    // as it would end in infinite loop
    this.chars.followAny(updateLastEdit)
    this.arts.followAny(updateLastEdit)
    this.weapons.followAny(updateLastEdit)
    this.optConfigs.followAny(updateLastEdit)
    this.buildTcs.followAny(updateLastEdit)
    this.charMeta.followAny(updateLastEdit)
    this.builds.followAny(updateLastEdit)
    this.teamChars.followAny(updateLastEdit)
    this.teams.followAny(updateLastEdit)
    this.pandoGeneratedBuildList.followAny(updateLastEdit)
    this.pandoOptConfigs.followAny(updateLastEdit)
    this.pandoTeams.followAny(updateLastEdit)
    this.displayWeapon.follow(updateLastEdit)
    this.displayArtifact.follow(updateLastEdit)
    this.displayCharacter.follow(updateLastEdit)
    this.displayTool.follow(updateLastEdit)
    this.displayTeam.follow(updateLastEdit)
    this.displayArchive.follow(updateLastEdit)
  }
  get dataManagers() {
    // IMPORTANT: it must be chars, weapon, arts in order, to respect import order
    return [
      this.chars,
      this.weapons,
      this.arts,
      this.generatedBuildList,
      this.optConfigs,
      this.buildTcs,
      this.charMeta,
      this.builds,
      this.teamChars,
      this.customTargetDrafts,
      this.teams,
      this.pandoGeneratedBuildList,
      this.pandoOptConfigs,
      this.pandoTeams,
    ] as const
  }
  get dataEntries() {
    return [
      this.dbMeta,
      this.displayWeapon,
      this.displayArtifact,
      this.displayCharacter,
      this.displayTool,
      this.displayTeam,
      this.displayArchive,
    ] as const
  }

  clear() {
    this.dataManagers.map((dm) => dm.clear())
    this.dataEntries.map((de) => de.clear())
  }
  get gender() {
    const gender: GenderKey = this.dbMeta.get().gender ?? 'F'
    return gender
  }
  exportGOOD() {
    const good: Partial<IGO & IGOOD> = {
      format: 'GOOD',
      dbVersion: currentDBVersion,
      source: GOSource,
      version: 3,
    }
    this.dataManagers.map((dm) => dm.exportGOOD(good))
    this.dataEntries.map((de) => de.exportGOOD(good))
    return good as IGO & IGOOD
  }
  importGOOD(
    good: IGOOD & IGO,
    keepWepArtiNotInImport: boolean,
    keepCharNotInImport: boolean,
    ignoreDups: boolean
  ): ImportResult {
    good = migrateGOOD(good)
    const source = good.source ?? 'Unknown'
    // Some Scanners might carry their own id field, which would conflict with GO dup resolution.
    if (source !== 'Genshin Optimizer') {
      good.artifacts?.forEach(
        (a) => delete (a as unknown as { id?: string }).id
      )
      good.weapons?.forEach((a) => delete (a as unknown as { id?: string }).id)
    }
    const result: ImportResult = newImportResult(
      source,
      keepWepArtiNotInImport,
      keepCharNotInImport,
      ignoreDups
    )

    // Follow updates from char/art/weapon to gather import results
    const unfollows = [
      this.chars.followAny((key, reason, value) => {
        const arr = result.characters[reason]
        const ind = arr.findIndex((c) => c?.key === key)
        if (ind < 0) arr.push(value)
        else arr[ind] = value
      }),
      this.arts.followAny((_key, reason, value) =>
        result.artifacts[reason].push(value)
      ),
      this.weapons.followAny((_key, reason, value) =>
        result.weapons[reason].push(value)
      ),
    ]

    this.dataManagers.map((dm) => dm.importGOOD(good, result))
    this.dataEntries.map((de) => de.importGOOD(good, result))
    this.weapons.ensureEquipments()
    unfollows.forEach((f) => f())

    return result
  }
  clearStorage() {
    this.dataManagers.map((dm) => dm.clearStorage())
    this.dataEntries.map((de) => de.clearStorage())
  }
  saveStorage() {
    this.dataManagers.map((dm) => dm.saveStorage())
    this.dataEntries.map((de) => de.saveStorage())
    this.storage.setDBVersion(this.dbVer)
    this.storage.setDBIndex(this.dbIndex)
  }
  swapStorage(other: ArtCharDatabase) {
    this.clearStorage()
    other.clearStorage()

    const thisStorage = this.storage
    this.storage = other.storage
    other.storage = thisStorage

    this.saveStorage()
    other.saveStorage()
  }
  override toExtraLocalDB() {
    const key = `extraDatabase_${this.storage.getDBIndex()}`
    const other = new SandboxStorage()
    const oldstorage = this.storage
    this.storage = other
    this.saveStorage()
    this.storage = oldstorage
    localStorage.setItem(
      key,
      compressToB64Gzip(Object.fromEntries(other.entries))
    )
  }
}
