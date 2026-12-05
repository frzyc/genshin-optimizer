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
} as const

export default dm
