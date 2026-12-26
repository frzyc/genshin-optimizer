import { uiDataForTeam } from '@genshin-optimizer/gi/uidata'
import { dataObjForCharacterNew, input } from '@genshin-optimizer/gi/wr'
import { data as fischl } from '../Fischl'
import { data as kaeya } from '../Kaeya'
import { data as lisa } from '../Lisa'
import { data } from './index'

function bonuses(constellation: number, enabled: boolean) {
  const team = uiDataForTeam(
    {
      Anastasya: [
        data,
        dataObjForCharacterNew({
          key: 'Anastasya',
          level: 90,
          ascension: 6,
          constellation,
          talent: { auto: 8, skill: 8, burst: 8 },
          hitMode: 'avgHit',
          infusionAura: '',
          reaction: undefined,
          bonusStats: {},
          enemyOverride: {},
          customMultiTargets: [],
          conditional: {
            resonance: {},
            reaction: {},
            Anastasya: {
              accolades: enabled ? 'on' : '',
              blessing: 'honor',
              sealedTeam: 'on',
            },
          },
        }),
      ],
      Kaeya: [kaeya],
      Fischl: [fischl],
      Lisa: [lisa],
    },
    'F',
    'Anastasya'
  )
  const ui = team.Anastasya!.target
  return {
    atk: ui.get(input.premod.atk_).value,
    em: ui.get(input.premod.eleMas).value,
    crit: ui.get(input.premod.critDMG_).value,
  }
}

describe('Anastasya receiving Accolades from Sealed teammates', () => {
  it.each([
    [0, 0, 0, 0.48],
    [1, 0.3, 120, 0.48],
    [4, 0.39, 156, 0.624],
  ])('uses the original holders’ elements at C%i', (con, atk, em, crit) => {
    const before = bonuses(con, false)
    const after = bonuses(con, true)
    expect(after.atk - before.atk).toBeCloseTo(atk)
    expect(after.em - before.em).toBeCloseTo(em)
    expect(after.crit - before.crit).toBeCloseTo(crit)
  })
})
