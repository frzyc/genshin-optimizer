import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ArtCharDatabase } from '../ArtCharDatabase'
import type { CustomMultiTarget } from './CustomMultiTarget'
import { targetListToExpression } from './CustomMultiTarget'

const target = (name: string, value: number): CustomMultiTarget => ({
  name,
  targets: [],
  expression: [{ type: 'constant', value }],
})

describe('CustomTargetDraftDataManager', () => {
  let storage: SandboxStorage
  let db: ArtCharDatabase
  let teamCharId: string
  const targets = (database = db) =>
    database.teamChars.get(teamCharId)!.customMultiTargets
  const setValue = (id: string, value: number) =>
    db.customTargetDrafts.edit(teamCharId, id, (content) => ({
      ...content,
      expression: [{ type: 'constant', value }],
    }))

  beforeEach(() => {
    storage = new SandboxStorage()
    db = new ArtCharDatabase(1, storage)
    teamCharId = db.teamChars.new('Bennett', {
      customMultiTargets: [target('a', 1), { ...target('b', 2) }],
    })
  })

  it('gives the targets stable unique ids', () => {
    const ids = targets().map(({ id }) => id)
    expect(new Set(ids).size).toBe(2)
    expect(ids.every(Boolean)).toBe(true)
    db.teamChars.set(teamCharId, { name: 'renamed' })
    expect(targets().map(({ id }) => id)).toEqual(ids)

    db.teamChars.set(teamCharId, {
      customMultiTargets: [...targets(), targets()[0]],
    })
    expect(new Set(targets().map(({ id }) => id)).size).toBe(3)
    expect(targets()[0].id).toEqual(ids[0])
  })

  it('keeps notifying the open editor after a draft is gone', () => {
    const id = targets()[0].id!
    const key = db.customTargetDrafts.draftKey(teamCharId, id)
    const callback = vi.fn()
    const unfollow = db.customTargetDrafts.follow(key, callback)

    setValue(id, 5)
    // Same as the saved target, which removes the draft
    setValue(id, 1)
    expect(db.customTargetDrafts.get(key)).toBeUndefined()
    callback.mockClear()

    setValue(id, 6)
    expect(callback).toHaveBeenCalled()

    unfollow()
    callback.mockClear()
    setValue(id, 7)
    expect(callback).not.toHaveBeenCalled()
  })

  it('keeps a draft across a reload without touching the saved target', () => {
    const id = targets()[0].id!
    // Not a valid expression, has to be kept as is
    db.customTargetDrafts.edit(teamCharId, id, (content) => ({
      ...content,
      expression: [{ type: 'operation', operation: 'addition' }],
    }))
    const reloaded = new ArtCharDatabase(1, storage)
    expect(
      reloaded.customTargetDrafts.getContent(teamCharId, id)?.expression
    ).toEqual([{ type: 'operation', operation: 'addition' }])
    expect(targets(reloaded)[0].expression).toEqual([
      { type: 'constant', value: 1 },
    ])
  })

  it('removes the draft once it matches the saved target', () => {
    const id = targets()[0].id!
    setValue(id, 5)
    expect(db.customTargetDrafts.keys).toHaveLength(1)
    setValue(id, 1)
    expect(db.customTargetDrafts.keys).toHaveLength(0)
  })

  it('removes drafts together with their target or loadout', () => {
    const [a, b] = targets().map(({ id }) => id!)
    setValue(a, 5)
    setValue(b, 6)
    db.teamChars.set(teamCharId, { customMultiTargets: [targets()[1]] })
    expect(db.customTargetDrafts.values.map((d) => d.targetId)).toEqual([b])
    db.teamChars.remove(teamCharId)
    expect(db.customTargetDrafts.keys).toHaveLength(0)
    expect(
      storage.keys.filter((key) => key.startsWith('customTargetDraft_'))
    ).toHaveLength(0)
  })

  it('does not export drafts', () => {
    setValue(targets()[0].id!, 5)
    expect(JSON.stringify(db.exportGOOD())).not.toContain('raft')
  })

  it('moves drafts with the database slot', () => {
    const id = targets()[0].id!
    setValue(id, 5)
    const other = new ArtCharDatabase(2, new SandboxStorage())
    db.swapStorage(other)
    expect(
      storage.keys.filter((key) => key.startsWith('customTargetDraft_'))
    ).toHaveLength(0)
    expect(
      new ArtCharDatabase(1, db.storage).customTargetDrafts.keys
    ).toHaveLength(1)
  })

  it('converts a frozen list of targets to an expression', () => {
    db.teamChars.set(teamCharId, {
      customMultiTargets: [
        {
          name: 'list',
          targets: [
            {
              weight: 3,
              path: ['burst', '0'],
              hitMode: 'avgHit',
              bonusStats: {},
              description: '',
            },
          ],
        },
      ],
    })
    const { expression } = targetListToExpression(targets()[0])
    expect(expression?.map((u) => u.type)).toEqual([
      'constant',
      'operation',
      'target',
    ])
    expect(targets()[0].targets[0].weight).toBe(3)
  })
})
