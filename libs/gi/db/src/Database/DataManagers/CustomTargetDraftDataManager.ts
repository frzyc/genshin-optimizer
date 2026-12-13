import type { ArtCharDatabase } from '../ArtCharDatabase'
import { DataManager } from '../DataManager'
import type { CustomMultiTarget } from './CustomMultiTarget'

/** The part of a target that is edited as a document, unlike its name. */
export type CustomMultiTargetContent = Pick<
  CustomMultiTarget,
  'description' | 'targets' | 'functions' | 'expression'
>

export interface CustomTargetDraft extends CustomMultiTargetContent {
  teamCharId: string
  targetId: string
}

const storagePrefix = 'customTargetDraft_'

export function customMultiTargetContent({
  description,
  targets,
  functions,
  expression,
}: CustomMultiTargetContent): CustomMultiTargetContent {
  return { description, targets, functions, expression }
}

/**
 * Unsaved edits of the custom targets. A draft exists only while it differs
 * from the saved target. Its content is deliberately not validated, that only
 * happens when it is saved to the target. Drafts are not exported.
 */
export class CustomTargetDraftDataManager extends DataManager<
  string,
  'customTargetDrafts',
  CustomTargetDraft,
  CustomTargetDraft,
  ArtCharDatabase
> {
  constructor(database: ArtCharDatabase) {
    super(database, 'customTargetDrafts')
    for (const key of this.database.storage.keys)
      if (key.startsWith(storagePrefix) && !this.set(key, {}))
        this.database.storage.remove(key)

    this.prune()
    this.database.teamChars.followAny(() => this.prune())
  }
  override validate(obj: unknown): CustomTargetDraft | undefined {
    const {
      teamCharId,
      targetId,
      description,
      targets,
      functions,
      expression,
    } = obj as CustomTargetDraft
    if (typeof teamCharId !== 'string' || typeof targetId !== 'string')
      return undefined
    if (!Array.isArray(targets)) return undefined
    return {
      teamCharId,
      targetId,
      description,
      targets,
      functions: Array.isArray(functions) ? functions : undefined,
      expression: Array.isArray(expression) ? expression : undefined,
    }
  }
  override exportGOOD() {}
  override importGOOD() {}

  draftKey(teamCharId: string, targetId: string) {
    return `${storagePrefix}${teamCharId}_${targetId}`
  }
  private getSaved(teamCharId: string, targetId: string) {
    return this.database.teamChars
      .get(teamCharId)
      ?.customMultiTargets.find(({ id }) => id === targetId)
  }
  /** The draft, or the saved content when there are no unsaved edits. */
  getContent(
    teamCharId: string,
    targetId: string
  ): CustomMultiTargetContent | undefined {
    const content =
      this.get(this.draftKey(teamCharId, targetId)) ??
      this.getSaved(teamCharId, targetId)
    return content && customMultiTargetContent(content)
  }
  /** The content is frozen, `update` must return a new one. */
  edit(
    teamCharId: string,
    targetId: string,
    update: (content: CustomMultiTargetContent) => CustomMultiTargetContent
  ) {
    const saved = this.getSaved(teamCharId, targetId)
    const content = this.getContent(teamCharId, targetId)
    if (!saved || !content) return
    const key = this.draftKey(teamCharId, targetId)
    const edited = customMultiTargetContent(update(content))
    if (
      JSON.stringify(edited) === JSON.stringify(customMultiTargetContent(saved))
    )
      this.remove(key)
    else this.set(key, { teamCharId, targetId, ...edited })
  }
  /** Remove drafts of targets that no longer exist. */
  private prune() {
    this.entries.forEach(([key, { teamCharId, targetId }]) => {
      if (!this.getSaved(teamCharId, targetId)) this.remove(key)
    })
  }
}
