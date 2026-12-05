import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Kafka'
const data_gen = getCharStat(key)

const dm = {
  basic: {
    BasicAttackTorture: data_gen.skillParams['basic']['BasicAttackTorture'],
    BasicAttackDiscordantEcho:
      data_gen.skillParams['basic']['BasicAttackDiscordantEcho'],
  },
  dodge: {
    DodgeShadowPursuit: data_gen.skillParams['dodge']['DodgeShadowPursuit'],
    DashAttackPlunder: data_gen.skillParams['dodge']['DashAttackPlunder'],
    DodgeCounterEphemeral:
      data_gen.skillParams['dodge']['DodgeCounterEphemeral'],
  },
  special: {
    SpecialAttackNocturneHunt:
      data_gen.skillParams['special']['SpecialAttackNocturneHunt'],
    SpecialAttackNocturneHuntDelirium:
      data_gen.skillParams['special']['SpecialAttackNocturneHuntDelirium'],
    EXSpecialAttackNocturneHuntRecitative:
      data_gen.skillParams['special']['EXSpecialAttackNocturneHuntRecitative'],
    EXSpecialAttackNocturneHuntAria:
      data_gen.skillParams['special']['EXSpecialAttackNocturneHuntAria'],
  },
  chain: {
    ChainAttackMoonlightConcerto:
      data_gen.skillParams['chain']['ChainAttackMoonlightConcerto'],
    UltimateRequiemForYesterday:
      data_gen.skillParams['chain']['UltimateRequiemForYesterday'],
  },
  assist: {
    QuickAssistCaress: data_gen.skillParams['assist']['QuickAssistCaress'],
    DefensiveAssistDominance:
      data_gen.skillParams['assist']['DefensiveAssistDominance'],
    AssistFollowUpMonologue:
      data_gen.skillParams['assist']['AssistFollowUpMonologue'],
  },
} as const

export default dm
