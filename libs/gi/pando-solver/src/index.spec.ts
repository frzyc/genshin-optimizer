import { objKeyMap } from '@genshin-optimizer/common/util'
import type {
  ArtifactSetKey,
  ArtifactSlotKey,
} from '@genshin-optimizer/gi/consts'
import { allArtifactSlotKeys } from '@genshin-optimizer/gi/consts'
import type { ICachedArtifact, ICachedWeapon } from '@genshin-optimizer/gi/db'
import type { Calculator } from '@genshin-optimizer/gi/formula'
import {
  artifactsData,
  charData,
  enemyDebuff,
  formulaCatalog,
  genshinCalculatorWithEntries,
  ownBuff,
  pandoContextEntries,
  teamData,
  weaponData,
  withMember,
} from '@genshin-optimizer/gi/formula'
import { compile } from '@genshin-optimizer/pando/engine'
import type { CreateSolverConfigArgs } from './index.js'
import {
  createOptimizeConfig,
  createSolverConfig,
  rainbowFilter,
  StatFilterTagToTag,
} from './index.js'

const SET_A = 'GladiatorsFinale' as ArtifactSetKey
const SET_B = 'WanderersTroupe' as ArtifactSetKey
const SET_C = 'NoblesseOblige' as ArtifactSetKey
const SET_D = 'CrimsonWitchOfFlames' as ArtifactSetKey
const SET_E = 'ViridescentVenerer' as ArtifactSetKey

function wep(id: string): ICachedWeapon {
  return {
    id,
    key: 'FavoniusGreatsword',
    level: 90,
    ascension: 6,
    refinement: 1,
    location: '',
    lock: false,
  } as ICachedWeapon
}

function art(
  id: string,
  slotKey: ArtifactSlotKey,
  setKey: ArtifactSetKey
): ICachedArtifact {
  return {
    id,
    slotKey,
    setKey,
    mainStatKey:
      slotKey === 'flower' ? 'hp' : slotKey === 'plume' ? 'atk' : 'atk_',
    mainStatVal: 100,
    substats: [],
    unactivatedSubstats: undefined,
    level: 20,
    rarity: 5,
    location: '',
    lock: false,
  } as ICachedArtifact
}

function emptyArts() {
  return objKeyMap(allArtifactSlotKeys, () => [] as ICachedArtifact[])
}

function args(
  partial: Partial<CreateSolverConfigArgs> &
    Pick<CreateSolverConfigArgs, 'weapons' | 'artsBySlot' | 'allowRainbow'>
): CreateSolverConfigArgs {
  return {
    calc: dummyCalc,
    frames: [{ tag: { qt: 'final', q: 'atk' }, multiplier: 1 }],
    statFilters: [],
    setFilter2: [],
    setFilter4: [],
    numWorkers: 1,
    numOfBuilds: 5,
    setProgress: () => {},
    ...partial,
  }
}

let dummyCalc: Calculator

function noelleEntries() {
  return [
    ...teamData(['0']),
    ...withMember(
      '0',
      ...charData({
        key: 'Noelle',
        level: 80,
        talent: { auto: 8, skill: 8, burst: 8 },
        ascension: 6,
        constellation: 6,
      }),
      ...weaponData({
        key: 'FavoniusGreatsword',
        level: 90,
        ascension: 6,
        refinement: 1,
        location: 'Noelle',
        lock: false,
      }),
      ...artifactsData([])
    ),
  ]
}

beforeAll(() => {
  dummyCalc = genshinCalculatorWithEntries(noelleEntries()).withTag({
    src: '0',
  })
})

function accepted(filter: Set<string>[] | undefined, ids: string[]) {
  return !!filter?.some((group) => ids.every((id) => group.has(id)))
}

describe('gi pando solver', () => {
  test('six candidate columns; optWeapon false is a 1-weapon column', () => {
    const artsBySlot = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      artsBySlot[slot].push(art(`${slot}-a`, slot, SET_A))
    }
    const cfg = createSolverConfig(
      args({
        allowRainbow: true,
        weapons: [wep('w1')],
        artsBySlot,
      })
    )
    expect(cfg.candidates).toHaveLength(6)
    expect(cfg.candidates[0]).toHaveLength(1)
    expect(cfg.candidates[0][0].id).toBe('w1')
    allArtifactSlotKeys.forEach((slot, i) => {
      expect(cfg.candidates[i + 1]).toHaveLength(1)
      expect(cfg.candidates[i + 1][0].id).toBe(`${slot}-a`)
    })
  })

  test('empty weapon or artifact slot disables generate', () => {
    const artsBySlot = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      artsBySlot[slot].push(art(`${slot}-a`, slot, SET_A))
    }
    expect(
      createOptimizeConfig(
        args({ allowRainbow: true, weapons: [], artsBySlot })
      )
    ).toBeNull()

    const missingCirclet = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      if (slot === 'circlet') continue
      missingCirclet[slot].push(art(`${slot}-a`, slot, SET_A))
    }
    expect(
      createOptimizeConfig(
        args({
          allowRainbow: true,
          weapons: [wep('w1')],
          artsBySlot: missingCirclet,
        })
      )
    ).toBeNull()
  })

  test('rainbow off keeps AAAAR and AAAAA, drops AABBC and RRRRR', () => {
    const artsBySlot = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      artsBySlot[slot].push(art(`A-${slot}`, slot, SET_A))
      artsBySlot[slot].push(art(`B-${slot}`, slot, SET_B))
    }
    artsBySlot.circlet.push(art('C-circlet', 'circlet', SET_C))
    artsBySlot.flower.push(art('D-flower', 'flower', SET_D))
    artsBySlot.plume.push(art('E-plume', 'plume', SET_E))

    const cfg = args({
      allowRainbow: false,
      weapons: [wep('w1')],
      artsBySlot,
    })
    const filter = rainbowFilter(cfg)
    expect(filter?.length).toBeGreaterThan(0)

    const aaaar = [
      'w1',
      'A-flower',
      'A-plume',
      'A-sands',
      'A-goblet',
      'B-circlet',
    ]
    const aaaaa = [
      'w1',
      'A-flower',
      'A-plume',
      'A-sands',
      'A-goblet',
      'A-circlet',
    ]
    const aabbc = [
      'w1',
      'A-flower',
      'A-plume',
      'B-sands',
      'B-goblet',
      'C-circlet',
    ]
    const rrrrr = [
      'w1',
      'D-flower',
      'E-plume',
      'B-sands',
      'A-goblet',
      'C-circlet',
    ]

    expect(accepted(filter, aaaar)).toBe(true)
    expect(accepted(filter, aaaaa)).toBe(true)
    expect(accepted(filter, aabbc)).toBe(false)
    expect(accepted(filter, rrrrr)).toBe(false)

    const opt = createOptimizeConfig(cfg)
    expect(opt).not.toBeNull()
    expect(opt!.filter?.length).toBeGreaterThan(0)
  })

  test('rainbow on does not attach ID groups', () => {
    const artsBySlot = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      artsBySlot[slot].push(art(`${slot}-a`, slot, SET_A))
    }
    const opt = createOptimizeConfig(
      args({
        allowRainbow: true,
        weapons: [wep('w1')],
        artsBySlot,
      })
    )
    expect(opt).not.toBeNull()
    expect(opt!.filter).toBeUndefined()
  })

  test('StatFilterTagToTag maps db tags onto formula own/agg reads', () => {
    expect(StatFilterTagToTag({ q: 'atk', qt: 'final' })).toEqual({
      et: 'own',
      sheet: 'agg',
      src: '0',
      q: 'atk',
      qt: 'final',
    })
    expect(
      StatFilterTagToTag({ q: 'dmg_', qt: 'final', ele: 'geo' })
    ).toMatchObject({
      q: 'dmg_',
      qt: 'final',
      ele: 'geo',
    })
    expect(
      StatFilterTagToTag({ q: 'atk', qt: 'final', ele: 'geo' })
    ).not.toHaveProperty('ele')
  })

  test('elemental DMG bonus goblet counts toward an elemental hit', () => {
    const artsBySlot = emptyArts()
    for (const slot of allArtifactSlotKeys) {
      artsBySlot[slot].push(art(`${slot}-a`, slot, SET_A))
    }
    artsBySlot.goblet = [
      {
        ...art('goblet-geo', 'goblet', SET_A),
        mainStatKey: 'geo_dmg_',
        mainStatVal: 46.6,
      },
      {
        ...art('goblet-hp', 'goblet', SET_A),
        mainStatKey: 'hp_',
        mainStatVal: 46.6,
      },
    ]
    // Damage formulas need an enemy and a crit mode
    const calc = genshinCalculatorWithEntries([
      ...noelleEntries(),
      enemyDebuff.common.lvl.add(100),
      enemyDebuff.common.preRes.add(0.1),
      ownBuff.common.critMode.add('avg'),
      ...pandoContextEntries({ memberKeys: ['0'] }),
    ]).withTag({ src: '0' })
    const cfg = createSolverConfig(
      args({
        calc,
        allowRainbow: true,
        weapons: [wep('w1')],
        artsBySlot,
        frames: [
          {
            tag: formulaCatalog.Noelle!['skill']!.dims['dmg']!,
            multiplier: 1,
          },
        ],
      })
    )
    const evaluate = compile(cfg.nodes, 'q', cfg.candidates.length)
    const gobletColumn = allArtifactSlotKeys.indexOf('goblet') + 1
    const skillDmg = (gobletId: string) =>
      evaluate(
        cfg.candidates.map((column, i) =>
          i === gobletColumn
            ? column.find((c) => c.id === gobletId)!
            : column[0]
        )
      )[0]
    expect(skillDmg('goblet-geo')).toBeGreaterThan(skillDmg('goblet-hp'))
  })
})
