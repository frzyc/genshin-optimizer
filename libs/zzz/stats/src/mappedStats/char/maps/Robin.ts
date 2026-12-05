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
} as const

export default dm
