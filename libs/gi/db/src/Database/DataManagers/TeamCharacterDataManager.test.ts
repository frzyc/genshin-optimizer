import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ArtCharDatabase } from '../ArtCharDatabase'
import type { OptConfig } from './OptConfigDataManager'

describe('TeamCharacterDataManager.removeCustomMultiTarget', () => {
  /** Remove the target at `index` out of `a`, `b` and `c` */
  const remove = (index: number, optConfig: Partial<OptConfig>) => {
    const db = new ArtCharDatabase(1, new SandboxStorage())
    const teamCharId = db.teamChars.new('Bennett', {
      customMultiTargets: ['a', 'b', 'c'].map((name) => ({
        name,
        targets: [],
      })),
    })
    const { optConfigId, customMultiTargets } = db.teamChars.get(teamCharId)!
    db.optConfigs.set(optConfigId, optConfig)
    db.teamChars.removeCustomMultiTarget(
      teamCharId,
      customMultiTargets[index].id!
    )
    const { optimizationTarget, plotBase } = db.optConfigs.get(optConfigId)!
    return {
      names: db.teamChars
        .get(teamCharId)!
        .customMultiTargets.map(({ name }) => name),
      optimizationTarget,
      plotBase,
    }
  }

  it('keeps pointing to the same targets', () => {
    expect(
      remove(1, {
        optimizationTarget: ['custom', '2'],
        plotBase: ['custom', '0'],
      })
    ).toEqual({
      names: ['a', 'c'],
      optimizationTarget: ['custom', '1'],
      plotBase: ['custom', '0'],
    })
  })

  it('clears references to the removed target', () => {
    expect(
      remove(1, {
        optimizationTarget: ['custom', '1'],
        plotBase: ['custom', '2'],
      })
    ).toEqual({
      names: ['a', 'c'],
      optimizationTarget: undefined,
      plotBase: ['custom', '1'],
    })
  })

  it('does not touch other kinds of targets', () => {
    expect(
      remove(0, { optimizationTarget: ['normal', '1'] }).optimizationTarget
    ).toEqual(['normal', '1'])
  })
})
