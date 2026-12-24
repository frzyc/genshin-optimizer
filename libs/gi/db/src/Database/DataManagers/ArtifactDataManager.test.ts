import { createTestDBStorage } from '@genshin-optimizer/common/database'
import { allArtifactSetKeys, artMaxLevel } from '@genshin-optimizer/gi/consts'
import type { IArtifact } from '@genshin-optimizer/gi/good'
import { allStats } from '@genshin-optimizer/gi/stats'
import { artDisplayValue } from '@genshin-optimizer/gi/util'
import { ArtCharDatabase } from '../ArtCharDatabase'
import { cachedArtifact, validateArtifact } from './ArtifactDataManager'

describe('cachedArtifact roll reconstruction', () => {
  const artifact: IArtifact = {
    setKey: 'Instructor',
    rarity: 4,
    level: 16,
    slotKey: 'flower',
    mainStatKey: 'hp',
    location: '',
    lock: false,
    substats: [
      { key: 'hp_', value: 14.5, initialValue: 3.3 },
      { key: 'atk', value: 11 },
      { key: 'def', value: 13 },
      { key: 'critRate_', value: 2.2 },
    ],
  }

  it('preserves the displayed total and initial roll for four-star HP%', () => {
    const { artifact: cached, errors } = cachedArtifact(artifact, 'test')
    const substat = cached.substats[0]

    expect(errors).toEqual([])
    expect(substat.rolls).toHaveLength(4)
    expect(substat.rolls[0]).toBeCloseTo(3.26)
    const rollTotal = substat.rolls.reduce((sum, roll) => sum + roll, 0)
    expect(rollTotal).toBeCloseTo(substat.accurateValue)
    expect(artDisplayValue(rollTotal, '%')).toBe('14.5')
    expect(artDisplayValue(substat.accurateValue, '%')).toBe('14.5')
  })

  it('keeps the original decomposition when no initial roll is recorded', () => {
    const { artifact: cached, errors } = cachedArtifact(
      {
        ...artifact,
        substats: [{ key: 'hp_', value: 14.5 }, ...artifact.substats.slice(1)],
      },
      'test'
    )
    const substat = cached.substats[0]

    expect(errors).toEqual([])
    expect(substat.rolls).toHaveLength(4)
    expect(
      artDisplayValue(
        substat.rolls.reduce((sum, roll) => sum + roll, 0),
        '%'
      )
    ).toBe('14.5')
    expect(artDisplayValue(substat.accurateValue, '%')).toBe('14.5')
  })

  it('uses the recorded initial roll to resolve ambiguous roll counts', () => {
    const { artifact: cached, errors } = cachedArtifact(
      {
        ...artifact,
        totalRolls: 7,
        substats: [
          { key: 'hp_', value: 13.5, initialValue: 3.3 },
          ...artifact.substats.slice(1),
        ],
      },
      'test'
    )
    const substat = cached.substats[0]

    expect(errors).toEqual([])
    expect(substat.rolls).toHaveLength(4)
    expect(substat.rolls[0]).toBeCloseTo(3.26)
    expect(
      artDisplayValue(
        substat.rolls.reduce((sum, roll) => sum + roll, 0),
        '%'
      )
    ).toBe('13.5')
    expect(artDisplayValue(substat.accurateValue, '%')).toBe('13.5')
  })

  it('reports a conflict when an initial roll cannot satisfy recorded totalRolls', () => {
    const base: IArtifact = {
      setKey: 'GladiatorsFinale',
      rarity: 5,
      level: 12,
      slotKey: 'flower',
      mainStatKey: 'hp',
      location: '',
      lock: false,
      substats: [
        { key: 'critRate_', value: 3.9 },
        { key: 'critDMG_', value: 7.8 },
        { key: 'atk_', value: 5.8 },
        { key: 'def_', value: 20.4, initialValue: 5.1 },
      ],
    }
    const conflict = cachedArtifact({ ...base, totalRolls: 6 }, 'test')
    expect(conflict.artifact.substats[3].rolls).toHaveLength(4)
    expect(conflict.errors).toContain(
      'Recorded totalRolls is 6, but the selected substats and initial rolls are incompatible (reconstructed 7 rolls).'
    )

    for (const totalRolls of [undefined, 7]) {
      const valid = cachedArtifact({ ...base, totalRolls }, 'test')
      expect(valid.errors).toEqual([])
      expect(valid.artifact.substats[3].rolls).toHaveLength(4)
      expect(valid.artifact.substats[3].initialValue).toBe(5.1)
    }

    const unspecifiedInitial = cachedArtifact(
      {
        ...base,
        totalRolls: 6,
        substats: [...base.substats.slice(0, 3), { key: 'def_', value: 20.4 }],
      },
      'test'
    )
    expect(unspecifiedInitial.errors).toEqual([])
    expect(unspecifiedInitial.artifact.substats[3].rolls).toHaveLength(3)
  })

  it('does not count an unactivated substat toward recorded totalRolls', () => {
    const result = cachedArtifact(
      {
        setKey: 'GladiatorsFinale',
        rarity: 5,
        level: 0,
        slotKey: 'flower',
        mainStatKey: 'hp',
        location: '',
        lock: false,
        totalRolls: 3,
        substats: [
          { key: 'critRate_', value: 3.9 },
          { key: 'critDMG_', value: 7.8 },
          { key: 'atk_', value: 5.8 },
          { key: '', value: 0 },
        ],
        unactivatedSubstats: [{ key: 'def_', value: 7.3 }],
      },
      'test'
    )
    expect(result.errors).toEqual([])
  })

  it('falls back to a valid decomposition when the initial roll is incompatible', () => {
    const { artifact: cached, errors } = cachedArtifact(
      {
        ...artifact,
        substats: [
          { key: 'hp_', value: 14.5, initialValue: 4.7 },
          ...artifact.substats.slice(1),
        ],
      },
      'test'
    )
    const substat = cached.substats[0]

    expect(errors).toEqual([])
    expect(substat.initialValue).toBe(4.7)
    expect(substat.rolls).toHaveLength(4)
    expect(
      artDisplayValue(
        substat.rolls.reduce((sum, roll) => sum + roll, 0),
        '%'
      )
    ).toBe('14.5')
    expect(artDisplayValue(substat.accurateValue, '%')).toBe('14.5')
  })

  it('reports an invalid substat when no total matches', () => {
    const { artifact: cached, errors } = cachedArtifact(
      {
        ...artifact,
        substats: [
          { key: 'hp_', value: 14.6, initialValue: 3.3 },
          ...artifact.substats.slice(1),
        ],
      },
      'test'
    )

    expect(errors).toContain('Invalid substat HP')
    expect(cached.substats[0].rolls).toEqual([])
    expect(cached.substats[0].accurateValue).toBe(14.6)
  })
})

describe('ArtifactDataManager', () => {
  let database: ArtCharDatabase
  let artifacts: ArtCharDatabase['arts']

  beforeEach(() => {
    const dbStorage = createTestDBStorage('go')
    database = new ArtCharDatabase(1, dbStorage)
    artifacts = database.arts
  })

  function getValidFlowerSetKey() {
    return allArtifactSetKeys.find(
      (setKey) =>
        allStats.art.data[setKey].slots.includes('flower') &&
        allStats.art.data[setKey].rarities.includes(5)
    )!
  }

  it('distinguishes absent unactivated substats from an editable empty line', () => {
    const artifact = {
      setKey: getValidFlowerSetKey(),
      rarity: 5,
      level: 0,
      slotKey: 'flower',
      mainStatKey: 'hp',
      substats: [],
      location: '',
      lock: false,
    }
    expect(
      validateArtifact(artifact, true)?.unactivatedSubstats
    ).toBeUndefined()
    expect(
      validateArtifact({ ...artifact, unactivatedSubstats: [] }, true)
        ?.unactivatedSubstats
    ).toBeUndefined()
    expect(
      validateArtifact(
        { ...artifact, unactivatedSubstats: [{ key: '', value: 0 }] },
        true
      )?.unactivatedSubstats?.[0]
    ).toEqual({ key: '', value: 0 })
  })

  it('should reject level exceeding max for rarity', () => {
    const validSetKey = getValidFlowerSetKey()
    const invalid = {
      setKey: validSetKey,
      rarity: 5,
      level: artMaxLevel[5] + 1,
      slotKey: 'flower',
      mainStatKey: 'hp',
      substats: [],
      location: '',
      lock: false,
    }
    expect(artifacts['validate'](invalid)).toBeUndefined()
  })

  it('should reject substat with same key as mainstat', () => {
    const validSetKey = getValidFlowerSetKey()
    const invalid = {
      setKey: validSetKey,
      rarity: 5,
      level: 10,
      slotKey: 'flower',
      mainStatKey: 'hp',
      substats: [{ key: 'hp', value: 100 }],
      location: '',
      lock: false,
    }
    expect(artifacts['validate'](invalid)).toBeUndefined()
  })
})
