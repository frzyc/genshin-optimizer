import type { ICharacter } from '@genshin-optimizer/gi/good'
import { genshinCalculatorWithEntries } from '../../index'
import { charData, teamData, withMember } from '../../util'
import { enemyDebuff, own, ownBuff } from '../util'

describe('0U damage', () => {
  function damage(
    key: ICharacter['key'],
    amp: '' | 'vaporize' | 'melt',
    cata: '' | 'aggravate' | 'spread'
  ) {
    const calc = genshinCalculatorWithEntries([
      ...teamData(['0']),
      ...withMember(
        '0',
        ...charData({
          key,
          level: 80,
          talent: { auto: 8, skill: 8, burst: 8 },
          ascension: 6,
          constellation: 0,
        })
      ),
      enemyDebuff.reaction.cata.add(cata),
      enemyDebuff.reaction.amp.add(amp),
      enemyDebuff.common.lvl.add(90),
      enemyDebuff.common.preRes.add(0.1),
      ownBuff.common.critMode.add('nonCrit'),
    ]).withTag({ src: '0' })
    const formulas = calc.listFormulas(own.listing.formulas)
    return (name: string) =>
      calc.compute(formulas.find((x) => x.tag.name === name)!).val as number
  }

  test('Hu Tao Blood Blossom can trigger Melt', () => {
    const base = damage('HuTao', '', '')
    const reacting = damage('HuTao', 'melt', '')
    expect(reacting('skill')).toBeGreaterThan(base('skill'))
  })

  test.each([
    ['Furina', 'thornBladeDmg', 'skill_bubbleDmg', 'vaporize', ''],
    ['Neuvillette', 'skill_thorn', 'skill', 'vaporize', ''],
    ['Sigewinne', 'skill_bladeDmg', 'skill', 'vaporize', ''],
    ['TravelerHydro', 'skill_thorn', 'burst', 'vaporize', ''],
    ['Chevreuse', 'skill_blade', 'skill_press', 'vaporize', ''],
    ['Lyney', 'charged_spiritbreath', 'skill', 'vaporize', ''],
    ['Charlotte', 'thornDmg', 'photoPressDmg', 'melt', ''],
    ['Escoffier', 'bladeDmg', 'skill', 'melt', ''],
    ['Freminet', 'thornDmg', 'burst', 'melt', ''],
    ['Wriothesley', 'burst_blade', 'burst', 'melt', ''],
    ['Clorinde', 'skill_bladeDmg', 'burst', '', 'aggravate'],
    ['Lisa', 'skill_press', 'skill_stack0', '', 'aggravate'],
    ['Emilie', 'skill_thorn', 'skill', '', 'spread'],
  ] as const)('%s %s cannot react', (key, hit, control, amp, cata) => {
    const base = damage(key, '', '')
    const reacting = damage(key, amp, cata)
    expect(base(hit)).toBeGreaterThan(0)
    expect(reacting(control)).toBeGreaterThan(base(control))
    expect(reacting(hit)).toBe(base(hit))
  })
})
