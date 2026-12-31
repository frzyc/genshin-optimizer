import { uiDataForTeam } from '@genshin-optimizer/gi/uidata'
import { common, dataObjForCharacterNew } from '@genshin-optimizer/gi/wr'
import { data } from './index'

function hits(constellation: number, radiance: string, transferred: number) {
  const char = dataObjForCharacterNew({
    key: 'Odette',
    level: 90,
    ascension: 6,
    constellation,
    talent: { auto: 8, skill: 8, burst: 8 },
    hitMode: 'hit',
    infusionAura: '',
    reaction: undefined,
    bonusStats: {},
    enemyOverride: {},
    customMultiTargets: [],
    conditional: {
      resonance: {},
      reaction: {},
      Odette: {
        a0StellarRadiance: radiance,
        a1TeamSplendor: String(transferred),
      },
    },
  })
  const team = uiDataForTeam({ Odette: [char, data, common] }, 'F', 'Odette')
  const ui = team.Odette!.target
  const variant = radiance === 'ss' ? 'Stellarswirl' : 'Stellarconduct'
  const { skill, constellation1 } = data.display!
  return {
    coda: ui.get(skill[`coda${variant}Dmg`]).value,
    plume: ui.get(skill[`plume${variant}Dmg`]).value,
    wing: ui.get(skill[`wing${variant}Dmg`]).value,
    extra: ui.get(constellation1[`${variant.toLowerCase()}_dmg`]).value,
  }
}

describe('Odette’s Marvelous Splendor', () => {
  it.each([
    [0, 'sc', 4],
    [1, 'ss', 6],
    [2, 'sc', 3],
    [5, 'ss', 6],
  ] as const)('C%i %s: Coda hits before transferring %i stacks', (c, r, n) => {
    const initial = hits(c, r, 0)
    const later = hits(c, r, n)
    expect(initial.coda).toBeGreaterThan(0)
    expect(later.coda).toBeCloseTo(initial.coda)
    expect(later.extra).toBeCloseTo(initial.extra)
    expect(later.plume).toBeLessThan(initial.plume)
    expect(later.wing).toBeLessThan(initial.wing)
  })

  it('does not count transferred stacks twice at C6', () => {
    expect(hits(6, 'sc', 6)).toEqual(hits(6, 'sc', 0))
  })
})
