import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Robin'
const data_gen = getCharStat(key)

const dm = {
  basic: {
    BasicAttackGentleNotes:
      data_gen.skillParams['basic']['BasicAttackGentleNotes'],
  },
  dodge: {
    DodgeSwayToTheMusic: data_gen.skillParams['dodge']['DodgeSwayToTheMusic'],
    DashAttackMusicalFeatherstep:
      data_gen.skillParams['dodge']['DashAttackMusicalFeatherstep'],
    DodgeCounterTwinklingRhythm:
      data_gen.skillParams['dodge']['DodgeCounterTwinklingRhythm'],
  },
  special: {
    SpecialAttackAllVoicesSingWithMe:
      data_gen.skillParams['special']['SpecialAttackAllVoicesSingWithMe'],
    SpecialAttackSongsInHarmony:
      data_gen.skillParams['special']['SpecialAttackSongsInHarmony'],
    EXSpecialAttackSeismicChorus:
      data_gen.skillParams['special']['EXSpecialAttackSeismicChorus'],
  },
  chain: {
    ChainAttackBoomingBeat:
      data_gen.skillParams['chain']['ChainAttackBoomingBeat'],
    UltimateStellarConcerto:
      data_gen.skillParams['chain']['UltimateStellarConcerto'],
  },
  assist: {
    EntrySkillMomentOfStarglow:
      data_gen.skillParams['assist']['EntrySkillMomentOfStarglow'],
    QuickAssistLastMinuteEntrance:
      data_gen.skillParams['assist']['QuickAssistLastMinuteEntrance'],
    DefensiveAssistSoundwaveReverb:
      data_gen.skillParams['assist']['DefensiveAssistSoundwaveReverb'],
    AssistFollowUpShiningAid:
      data_gen.skillParams['assist']['AssistFollowUpShiningAid'],
    CounterAssistNeverendingHarmony:
      data_gen.skillParams['assist']['CounterAssistNeverendingHarmony'],
    AssistFollowUpPerfectRhythm:
      data_gen.skillParams['assist']['AssistFollowUpPerfectRhythm'],
  },
  core: {
    shieldDuration: data_gen.coreParams[0][0],
    maxShieldDuration: data_gen.coreParams[1][0],
    maxShield_: data_gen.coreParams[2][0],
    common_dmg_: data_gen.coreParams[3],
    rousingAriaDuration: data_gen.coreParams[4][0],
    backstageConcertoDuration: data_gen.coreParams[5][0],
    maxStarglow: data_gen.coreParams[6][0],
    starglowThreshold: data_gen.coreParams[7][0],
    starglowConsumed: data_gen.coreParams[8][0],
    accentBeatGained: data_gen.coreParams[9][0],
    maxAccentBeat: data_gen.coreParams[10][0],
    accentBeatConsumed: data_gen.coreParams[11][0],
    defBonus_: data_gen.coreParams[12][0],
    energyRestored: data_gen.coreParams[13][0],
  },
  ability: {
    decibelsGained: data_gen.abilityParams[0],
    cooldown: data_gen.abilityParams[1],
    atk: data_gen.abilityParams[2],
    atkStep: data_gen.abilityParams[3],
    maxAtk: data_gen.abilityParams[4],
  },
  m1: {
    harmonicProtectionGained: data_gen.mindscapeParams[0][0],
    maxHarmonicProtection: data_gen.mindscapeParams[0][1],
    harmonicProtectionConsumed: data_gen.mindscapeParams[0][2],
    initialHarmonicProtection: data_gen.mindscapeParams[0][3],
    cooldown: data_gen.mindscapeParams[0][4],
    defIgn_: data_gen.mindscapeParams[0][5],
    duration: data_gen.mindscapeParams[0][6],
  },
  m2: {
    resIgn_: data_gen.mindscapeParams[1][0],
    duration: data_gen.mindscapeParams[1][1],
  },
  m4: {
    common_dmg_: data_gen.mindscapeParams[3][0],
    cooldown: data_gen.mindscapeParams[3][1],
  },
  m6: {
    mv_mult_: data_gen.mindscapeParams[5][0],
    sharp_dmg_: data_gen.mindscapeParams[5][1],
  },
} as const

export default dm
