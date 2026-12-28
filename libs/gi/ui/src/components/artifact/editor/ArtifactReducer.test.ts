import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { ArtCharDatabase, cachedArtifact } from '@genshin-optimizer/gi/db'
import type { IArtifact } from '@genshin-optimizer/gi/good'
import { artifactReducer, mergeScannedInitialValues } from './ArtifactReducer'

const baseArtifact: IArtifact = {
  setKey: 'GladiatorsFinale',
  rarity: 5,
  level: 0,
  slotKey: 'flower',
  mainStatKey: 'hp',
  location: '',
  lock: false,
  substats: [
    { key: 'critRate_', value: 3.9, initialValue: 3.9 },
    { key: 'critDMG_', value: 7.8, initialValue: 7.8 },
    { key: 'atk_', value: 5.8, initialValue: 5.8 },
    { key: '', value: 0 },
  ],
}

describe('artifactReducer', () => {
  it('clears artifact state on reset', () => {
    expect(artifactReducer(baseArtifact, { type: 'reset' })).toBeUndefined()
  })

  it('replaces artifact state on overwrite', () => {
    const artifact = artifactReducer(baseArtifact, {
      type: 'overwrite',
      artifact: {
        ...baseArtifact,
        level: 12,
        lock: true,
        substats: [
          { key: 'def_', value: 7.3 },
          { key: 'def', value: 23 },
          { key: 'atk', value: 19 },
          { key: '', value: 0 },
        ],
      },
    })

    expect(artifact?.level).toBe(12)
    expect(artifact?.lock).toBe(true)
    expect(artifact?.substats[0].key).toBe('def_')
  })

  it('swaps active substats instead of duplicating keys', () => {
    const artifact = artifactReducer(baseArtifact, {
      type: 'substat',
      index: 1,
      substat: { key: 'critRate_', value: 4.7 },
    })

    expect(artifact?.substats[0].key).toBe('critDMG_')
    expect(artifact?.substats[1].key).toBe('critRate_')
  })

  it('preserves unactivated substats when editing active substats', () => {
    const artifact = artifactReducer(
      {
        ...baseArtifact,
        unactivatedSubstats: [{ key: 'def_', value: 7.3, initialValue: 7.3 }],
      },
      {
        type: 'substat',
        index: 0,
        substat: { key: 'critRate_', value: 4.7 },
      }
    )

    expect(artifact?.unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 7.3,
      initialValue: 7.3,
    })
  })

  it('round-trips the fourth line through the checkbox and retains initialValue', () => {
    const original: IArtifact = {
      ...baseArtifact,
      totalRolls: 4,
      substats: [
        ...baseArtifact.substats.slice(0, 3),
        { key: 'def_', value: 7.3, initialValue: 7.3 },
      ],
    }
    const unchecked = artifactReducer(original, {
      type: 'update',
      artifact: {},
    })!
    expect(
      cachedArtifact(unchecked, 'test').artifact.unactivatedSubstats
    ).toBeUndefined()

    const checked = artifactReducer(unchecked, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: 'def_', value: 7.3 },
    })!
    expect(checked.substats[3].key).toBe('')
    expect(checked.unactivatedSubstats?.[0]).toEqual(original.substats[3])
    expect(checked.totalRolls).toBe(3)
    expect(
      cachedArtifact(checked, 'test').artifact.unactivatedSubstats?.[0].key
    ).toBe('def_')
    expect(original.substats[3].key).toBe('def_')

    const activated = artifactReducer(checked, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 7.3 },
    })!
    expect(activated.substats[3]).toEqual(original.substats[3])
    expect(activated.unactivatedSubstats).toBeUndefined()
    expect(activated.totalRolls).toBe(4)
    expect(
      cachedArtifact(activated, 'test').artifact.unactivatedSubstats
    ).toBeUndefined()
  })

  it('keeps the checkbox selected when the unactivated line is empty or edited', () => {
    let artifact = artifactReducer(baseArtifact, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: '', value: 0 },
    })!
    expect(artifact.unactivatedSubstats?.[0].key).toBe('')
    artifact = artifactReducer(artifact, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: 'def_', value: 0 },
    })!
    expect(artifact.unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 0,
    })
    artifact = artifactReducer(artifact, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: 'def_', value: 7.3 },
    })!
    expect(artifact.unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 7.3,
    })
    artifact = artifactReducer(artifact, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: '', value: 0 },
    })!
    expect(artifact.unactivatedSubstats?.[0].key).toBe('')
  })

  it('swaps active and unactivated lines when selecting an existing key', () => {
    const original: IArtifact = {
      ...baseArtifact,
      unactivatedSubstats: [{ key: 'def_', value: 7.3, initialValue: 7.3 }],
    }
    const swapped = artifactReducer(original, {
      type: 'substat',
      index: 0,
      substat: { key: 'def_', value: 0 },
    })!
    expect(swapped.substats[0]).toEqual(original.unactivatedSubstats![0])
    expect(swapped.unactivatedSubstats?.[0]).toEqual(original.substats[0])
    const swappedBack = artifactReducer(swapped, {
      type: 'unactivatedSubstat',
      index: 3,
      substat: { key: 'def_', value: 0 },
    })!
    expect(swappedBack.substats[0]).toEqual(original.substats[0])
    expect(swappedBack.unactivatedSubstats?.[0]).toEqual(
      original.unactivatedSubstats![0]
    )
  })

  it('activates the unactivated line when the artifact reaches level 4', () => {
    const artifact = artifactReducer(
      {
        ...baseArtifact,
        totalRolls: 3,
        unactivatedSubstats: [{ key: 'def_', value: 7.3 }],
      },
      { type: 'update', artifact: { level: 4 } }
    )!
    expect(artifact.substats[3]).toEqual({ key: 'def_', value: 7.3 })
    expect(artifact.unactivatedSubstats).toEqual([])
    expect(artifact.totalRolls).toBe(4)
  })

  it('clears a conflicting unactivated line when changing the main stat', () => {
    const artifact = artifactReducer(
      {
        ...baseArtifact,
        slotKey: 'circlet',
        mainStatKey: 'def_',
        unactivatedSubstats: [{ key: 'critDMG_', value: 7.8 }],
      },
      {
        type: 'update',
        artifact: {
          mainStatKey: 'critDMG_',
          substats: [
            baseArtifact.substats[0],
            { key: '', value: 0 },
            ...baseArtifact.substats.slice(2),
          ],
        },
      }
    )!
    expect(artifact.mainStatKey).toBe('critDMG_')
    expect(artifact.unactivatedSubstats?.[0]).toEqual({ key: '', value: 0 })
  })

  it('returns undefined for invalid artifact updates', () => {
    const artifact = artifactReducer(baseArtifact, {
      type: 'update',
      artifact: { mainStatKey: 'critRate_' },
    })

    expect(artifact).toBeUndefined()
  })

  it('updates known totalRolls on the 3-line track', () => {
    const artifact = artifactReducer(
      {
        ...baseArtifact,
        totalRolls: 3,
        unactivatedSubstats: [{ key: 'def_', value: 7.3, initialValue: 7.3 }],
      },
      { type: 'update', artifact: { level: 20 } }
    )

    expect(artifact?.totalRolls).toBe(8)
  })

  it('does not count the unlocked fourth line twice when upgrading a 3-liner', () => {
    let artifact = artifactReducer(
      { ...baseArtifact, totalRolls: 3 },
      { type: 'update', artifact: { level: 4 } }
    )!
    expect(artifact.totalRolls).toBe(4)

    artifact = artifactReducer(artifact, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 0 },
    })!
    expect(artifact.totalRolls).toBe(4)
    artifact = artifactReducer(artifact, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 7.3 },
    })!
    expect(artifact.totalRolls).toBe(4)
    expect(cachedArtifact(artifact, 'test').errors).toEqual([])

    artifact = artifactReducer(artifact, {
      type: 'update',
      artifact: { level: 8 },
    })!
    expect(artifact.totalRolls).toBe(5)
    artifact = artifactReducer(artifact, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 14.6 },
    })!
    expect(artifact.totalRolls).toBe(5)
    expect(cachedArtifact(artifact, 'test').errors).toEqual([])
  })

  it('keeps the recorded 3-line track when entering a fourth line after multiple upgrades', () => {
    let artifact = artifactReducer(
      { ...baseArtifact, totalRolls: 3 },
      { type: 'update', artifact: { level: 8 } }
    )!
    artifact = artifactReducer(artifact, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 14.6 },
    })!
    expect(artifact.totalRolls).toBe(5)
    expect(cachedArtifact(artifact, 'test').errors).toEqual([])
  })

  it.each([
    2, 3,
  ])('tracks upgrades for a four-star %s-liner without unactivated substats', (startingLines) => {
    const lines: IArtifact['substats'] = [
      { key: 'critRate_', value: 3.1 },
      { key: 'critDMG_', value: 6.2 },
      { key: 'atk_', value: 4.7 },
      { key: 'def_', value: 5.8 },
    ]
    let artifact: IArtifact = {
      ...baseArtifact,
      setKey: 'Instructor',
      rarity: 4,
      totalRolls: startingLines,
      substats: lines.map((line, index) =>
        index < startingLines ? line : { key: '', value: 0 }
      ),
    }
    for (let index = startingLines; index < 4; index++) {
      artifact = artifactReducer(artifact, {
        type: 'update',
        artifact: { level: (index - startingLines + 1) * 4 },
      })!
      artifact = artifactReducer(artifact, {
        type: 'substat',
        index,
        substat: lines[index],
      })!
      expect(artifact.totalRolls).toBe(index + 1)
      expect(cachedArtifact(artifact, 'test').errors).toEqual([])
    }
    artifact = artifactReducer(artifact, {
      type: 'update',
      artifact: { level: artifact.level + 4 },
    })!
    artifact = artifactReducer(artifact, {
      type: 'substat',
      index: 3,
      substat: { key: 'def_', value: 11.7 },
    })!
    expect(artifact.totalRolls).toBe(5)
    expect(cachedArtifact(artifact, 'test').errors).toEqual([])
  })

  it('updates known totalRolls on the 4-line track', () => {
    const artifact = artifactReducer(
      {
        ...baseArtifact,
        substats: [
          ...baseArtifact.substats.slice(0, 3),
          { key: 'def_', value: 7.3, initialValue: 7.3 },
        ],
        totalRolls: 4,
      },
      { type: 'update', artifact: { level: 20 } }
    )

    expect(artifact?.totalRolls).toBe(9)
  })

  it('leaves unknown totalRolls unknown', () => {
    const artifact = artifactReducer(baseArtifact, {
      type: 'update',
      artifact: { level: 20 },
    })

    expect(artifact?.totalRolls).toBeUndefined()
  })

  it('sets and clears the initial roll of a substat', () => {
    const withInitial = artifactReducer(
      {
        ...baseArtifact,
        substats: [
          { key: 'atk_', value: 46.6 },
          ...baseArtifact.substats.slice(1),
        ],
      },
      { type: 'initialValue', index: 0, value: 5.8 }
    )
    expect(withInitial?.substats[0].initialValue).toBe(5.8)

    const cleared = artifactReducer(withInitial!, {
      type: 'initialValue',
      index: 0,
      value: undefined,
    })
    expect(cleared?.substats[0].initialValue).toBeUndefined()
  })

  it('sets and clears the unactivated fourth line without modifying the active slot', () => {
    const original: IArtifact = {
      ...baseArtifact,
      unactivatedSubstats: [{ key: 'def_', value: 7.3 }],
    }
    const recorded = artifactReducer(original, {
      type: 'initialValue',
      index: 3,
      value: 7.3,
    })!
    expect(recorded.unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 7.3,
      initialValue: 7.3,
    })
    expect(recorded.substats[3]).toEqual({ key: '', value: 0 })
    expect(original.unactivatedSubstats?.[0].initialValue).toBeUndefined()

    const cleared = artifactReducer(recorded, {
      type: 'initialValue',
      index: 3,
      value: undefined,
    })!
    expect(cleared.unactivatedSubstats?.[0]).toEqual({
      key: 'def_',
      value: 7.3,
    })
    expect(cleared.substats[3]).toEqual({ key: '', value: 0 })
  })

  it('preserves initialValue when editing substats', () => {
    const editedArtifact = artifactReducer(baseArtifact, {
      type: 'substat',
      index: 0,
      substat: { key: 'critRate_', value: 4.7 },
    })
    expect(editedArtifact?.substats[0].initialValue).toBe(3.9)

    const activatedArtifact = artifactReducer(
      {
        ...baseArtifact,
        totalRolls: 3,
        unactivatedSubstats: [{ key: 'def_', value: 7.3, initialValue: 7.3 }],
      },
      {
        type: 'unactivatedSubstat',
        index: 3,
        substat: { key: 'def_', value: 8.1 },
      }
    )

    expect(activatedArtifact?.unactivatedSubstats?.[0]?.initialValue).toBe(7.3)
  })
})

const original: IArtifact = {
  setKey: 'GladiatorsFinale',
  rarity: 5,
  level: 0,
  slotKey: 'flower',
  mainStatKey: 'hp',
  location: '',
  lock: false,
  substats: [
    { key: 'critRate_', value: 3.9, initialValue: 3.9 },
    { key: 'critDMG_', value: 7.8, initialValue: 7.8 },
    { key: 'atk_', value: 5.8, initialValue: 5.8 },
    { key: '', value: 0 },
  ],
  unactivatedSubstats: [{ key: 'def_', value: 7.3, initialValue: 7.3 }],
}

const upgraded: IArtifact = {
  ...original,
  level: 20,
  substats: [
    { key: 'critRate_', value: 11.7 },
    { key: 'critDMG_', value: 15.5 },
    { key: 'atk_', value: 11.7 },
    { key: 'def_', value: 14.6 },
  ],
  unactivatedSubstats: undefined,
}

describe('mergeScannedInitialValues', () => {
  let arts: ArtCharDatabase['arts']
  let id: string

  beforeEach(() => {
    arts = new ArtCharDatabase(1, createTestDBStorage('go')).arts
    id = arts.new(original)
  })

  it('preserves initial values from a matched upgrade, including a newly activated substat', () => {
    const result = mergeScannedInitialValues(upgraded, arts)

    expect(result.substats.map((substat) => substat.initialValue)).toEqual([
      3.9, 7.8, 5.8, 7.3,
    ])
    expect(upgraded.substats.every((s) => s.initialValue === undefined)).toBe(
      true
    )
    expect(arts.get(id)?.substats[0].initialValue).toBe(3.9)
  })

  it('preserves a matching unactivated substat and honors initial values already in the scan', () => {
    const scan: IArtifact = {
      ...original,
      substats: original.substats.map(({ key, value }) => ({ key, value })),
      unactivatedSubstats: [{ key: 'def_', value: 7.3 }],
    }
    scan.substats[0].initialValue = 3.5

    const result = mergeScannedInitialValues(scan, arts, 'new')
    expect(result.substats[0].initialValue).toBe(3.5)
    expect(result.substats[1].initialValue).toBe(7.8)
    expect(result.unactivatedSubstats?.[0].initialValue).toBe(7.3)
    expect(scan.unactivatedSubstats?.[0].initialValue).toBeUndefined()
  })

  it('uses the edited artifact only if findDups matches it', () => {
    const unrelatedId = arts.new({
      ...original,
      setKey: 'WanderersTroupe',
      substats: original.substats.map(({ key, value }) => ({ key, value })),
    })

    expect(
      mergeScannedInitialValues(upgraded, arts, id).substats[0].initialValue
    ).toBe(3.9)
    expect(mergeScannedInitialValues(upgraded, arts, unrelatedId)).toBe(
      upgraded
    )
    expect(mergeScannedInitialValues(upgraded, arts, 'missing')).toBe(upgraded)
  })

  it('prefers a duplicate for new uploads but the specified match when editing', () => {
    const duplicateId = arts.new({
      ...upgraded,
      substats: upgraded.substats.map((substat, index) =>
        index === 0 ? { ...substat, initialValue: 3.1 } : substat
      ),
    })

    expect(
      mergeScannedInitialValues(upgraded, arts).substats[0].initialValue
    ).toBe(3.1)
    expect(
      mergeScannedInitialValues(upgraded, arts, duplicateId).substats[0]
        .initialValue
    ).toBe(3.1)
    expect(
      mergeScannedInitialValues(upgraded, arts, id).substats[0].initialValue
    ).toBe(3.9)
    expect(
      mergeScannedInitialValues(upgraded, arts).substats[1].initialValue
    ).toBeUndefined()
  })

  it('does not copy from unrelated or incompatible scans', () => {
    const differentSet: IArtifact = { ...upgraded, setKey: 'WanderersTroupe' }
    const lowerSubstat: IArtifact = {
      ...upgraded,
      substats: [
        { key: 'critRate_', value: 3.1 },
        ...upgraded.substats.slice(1),
      ],
    }
    expect(mergeScannedInitialValues(differentSet, arts)).toBe(differentSet)
    expect(mergeScannedInitialValues(lowerSubstat, arts)).toBe(lowerSubstat)
  })

  it('does not restore an initial value cleared after the scan when saving', () => {
    const received = mergeScannedInitialValues(upgraded, arts, id)
    const edited = artifactReducer(received, {
      type: 'initialValue',
      index: 0,
      value: undefined,
    })!
    expect(edited.substats[0].initialValue).toBeUndefined()
    expect(arts.set(id, edited)).toBe(true)
    expect(arts.get(id)?.substats[0].initialValue).toBeUndefined()
    expect(arts.get(id)?.substats[1].initialValue).toBe(7.8)
  })
})
