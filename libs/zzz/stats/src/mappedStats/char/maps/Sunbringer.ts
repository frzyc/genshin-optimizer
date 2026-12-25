import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '../../../char'

const key: CharacterKey = 'Sunbringer'
const data_gen = getCharStat(key)

const dm = {
  basic: {
    BasicAttackThornbreak:
      data_gen.skillParams['basic']['BasicAttackThornbreak'],
    BasicAttackFlagbearer:
      data_gen.skillParams['basic']['BasicAttackFlagbearer'],
    BasicAttackFlagbearerGatheringBlades:
      data_gen.skillParams['basic']['BasicAttackFlagbearerGatheringBlades'],
    BasicAttackHurledLight:
      data_gen.skillParams['basic']['BasicAttackHurledLight'],
  },
  dodge: {
    DodgePhaseCollapse: data_gen.skillParams['dodge']['DodgePhaseCollapse'],
    DashAttackVoidCleave: data_gen.skillParams['dodge']['DashAttackVoidCleave'],
    DodgeCounterRisingEmbers:
      data_gen.skillParams['dodge']['DodgeCounterRisingEmbers'],
    DodgeSpatialReconstruction:
      data_gen.skillParams['dodge']['DodgeSpatialReconstruction'],
    DashAttackRealityReversal:
      data_gen.skillParams['dodge']['DashAttackRealityReversal'],
    DodgeExpedition: data_gen.skillParams['dodge']['DodgeExpedition'],
    DashAttackExpeditionShadowrealmAssault:
      data_gen.skillParams['dodge']['DashAttackExpeditionShadowrealmAssault'],
    DodgeCounterFrostflameEdge:
      data_gen.skillParams['dodge']['DodgeCounterFrostflameEdge'],
    SwitchControlUnitedAsOne:
      data_gen.skillParams['dodge']['SwitchControlUnitedAsOne'],
  },
  special: {
    SpecialAttackNightburn:
      data_gen.skillParams['special']['SpecialAttackNightburn'],
    EXSpecialAttackNightburnDawnrise:
      data_gen.skillParams['special']['EXSpecialAttackNightburnDawnrise'],
    EXSpecialAttackNightburnDawnriseModified:
      data_gen.skillParams['special'][
        'EXSpecialAttackNightburnDawnriseModified'
      ],
    EXSpecialAttackNightburnEternalDarknesssDemise:
      data_gen.skillParams['special'][
        'EXSpecialAttackNightburnEternalDarknesssDemise'
      ],
    SpecialAttackKindledLight:
      data_gen.skillParams['special']['SpecialAttackKindledLight'],
    EXSpecialAttackKindledLightFadingDarkness:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightFadingDarkness'
      ],
    EXSpecialAttackKindledLightFadingDarknessModified:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightFadingDarknessModified'
      ],
    EXSpecialAttackKindledLightTorchOfEternalDay:
      data_gen.skillParams['special'][
        'EXSpecialAttackKindledLightTorchOfEternalDay'
      ],
  },
  chain: {
    ChainAttackADreamForAll:
      data_gen.skillParams['chain']['ChainAttackADreamForAll'],
    UltimateFaceTheRoadAheadTogether:
      data_gen.skillParams['chain']['UltimateFaceTheRoadAheadTogether'],
    ChainAttackInTheNameOfSunbringer:
      data_gen.skillParams['chain']['ChainAttackInTheNameOfSunbringer'],
    UltimateThisWishShallReshapeTheWorld:
      data_gen.skillParams['chain']['UltimateThisWishShallReshapeTheWorld'],
  },
  assist: {
    QuickAssistFearlessAid:
      data_gen.skillParams['assist']['QuickAssistFearlessAid'],
    AssistFollowUpUnfalteringZeal:
      data_gen.skillParams['assist']['AssistFollowUpUnfalteringZeal'],
    QuickAssistBladesPath:
      data_gen.skillParams['assist']['QuickAssistBladesPath'],
    AssistFollowUpUnwaveringDevotion:
      data_gen.skillParams['assist']['AssistFollowUpUnwaveringDevotion'],
    DefensiveAssistVowOfProtection:
      data_gen.skillParams['assist']['DefensiveAssistVowOfProtection'],
    CounterAssistBastionOfHope:
      data_gen.skillParams['assist']['CounterAssistBastionOfHope'],
    AssistFollowUpLighthouseInTheSky:
      data_gen.skillParams['assist']['AssistFollowUpLighthouseInTheSky'],
  },
  core: {
    gashStacks: data_gen.coreParams[0][0],
    maimTriggered: data_gen.coreParams[1][0],
    crit_threshold: data_gen.coreParams[2][0],
    crit_dmg_step: data_gen.coreParams[3][0],
    initial_crit_: data_gen.coreParams[4][0],
    sharpnessRecovered: data_gen.coreParams[5][0],
    investigationCooldown: data_gen.coreParams[6][0],
    crit_: data_gen.coreParams[7],
    defIgn_: data_gen.coreParams[8],
    eternalDayDuration: data_gen.coreParams[9][0],
    dazeInc_: data_gen.coreParams[10][0],
    gashBuildup_: data_gen.coreParams[11][0],
    assistFollowUp_dmg_: data_gen.coreParams[12][0],
    wishfireGained: data_gen.coreParams[13][0],
    maxWishfire: data_gen.coreParams[14][0],
    wishfireThreshold: data_gen.coreParams[15][0],
    wishfireConsumed: data_gen.coreParams[16][0],
    wishfireConsumedOther: data_gen.coreParams[17][0],
    wishfireCooldown: data_gen.coreParams[18][0],
    embermarkSunbringer: data_gen.coreParams[19][0],
    embermarkOthers: data_gen.coreParams[20][0],
    emberburstInstances: data_gen.coreParams[21][0],
  },
  ability: {
    laceration_dmg_: data_gen.abilityParams[0],
    duration: data_gen.abilityParams[1],
  },
  m1: {
    wishfireGained: data_gen.mindscapeParams[0][0],
    investigationCooldown: data_gen.mindscapeParams[0][1],
    wishfireGainedDefeated: data_gen.mindscapeParams[0][2],
    cooldown: data_gen.mindscapeParams[0][3],
    gashBuildup_: data_gen.mindscapeParams[0][4],
    fire_resIgn_: data_gen.mindscapeParams[0][5],
  },
  m2: {
    embermark: data_gen.mindscapeParams[1][0],
    moreEmbermark: data_gen.mindscapeParams[1][1],
    decibels: data_gen.mindscapeParams[1][2],
    maxDecibels: data_gen.mindscapeParams[1][3],
  },
  m4: {
    common_dmg_: data_gen.mindscapeParams[3][0],
    decibels: data_gen.mindscapeParams[3][1],
    cooldown: data_gen.mindscapeParams[3][2],
    embermark: data_gen.mindscapeParams[3][3],
    moreCooldown: data_gen.mindscapeParams[3][4],
  },
  m6: {
    defIgn_: data_gen.mindscapeParams[5][0],
    preparation: data_gen.mindscapeParams[5][1],
    cooldown: data_gen.mindscapeParams[5][2],
    embermark: data_gen.mindscapeParams[5][3],
  },
} as const

export default dm
