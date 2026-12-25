// copy from libs\zzz\dm\src\dm\character\characterKeys.json with sussy chars removed
export const allCharacterKeys = [
  'Alice',
  'Anby',
  'Anton',
  'Aria',
  'AstraYao',
  'Banyue',
  'Ben',
  'Billy',
  'Burnice',
  'Caesar',
  'Cissia',
  'Claret',
  'Corin',
  'Dialyn',
  'Ellen',
  'Evelyn',
  'Grace',
  'Harumasa',
  'Hugo',
  'Jane',
  'JuFufu',
  'Kafka',
  'Koleda',
  'Lighter',
  'Lucia',
  'Lucy',
  'Lycaon',
  'Manato',
  'Miyabi',
  'NangongYu',
  'Nekomata',
  'Nicole',
  'Norma',
  'OrphieMagus',
  'PanYinhu',
  'Phoenix',
  'Piper',
  'Promeia',
  'Pulchra',
  'Pyrois',
  'Qingyi',
  'Remielle',
  'Rina',
  'Robin',
  'Roxy',
  'Seed',
  'Seth',
  'Severian',
  'Sigrid',
  'Soldier0Anby',
  'Soldier11',
  'Soukaku',
  'StarlightBilly',
  'Sunbringer',
  'Sunna',
  'Trigger',
  'Velina',
  'Vivian',
  'Yanagi',
  'YeShunguang',
  'Yidhari',
  'Yixuan',
  'Yuzuha',
  'Zhao',
  'ZhuYuan',
] as const
export type CharacterKey = (typeof allCharacterKeys)[number]

export const allLocationKeys = [...allCharacterKeys, ''] as const
export type LocationKey = (typeof allLocationKeys)[number]

export const allSpecialtyKeys = [
  'attack',
  'stun',
  'anomaly',
  'support',
  'defense',
  'rupture',
  'armorer',
] as const
export type SpecialtyKey = (typeof allSpecialtyKeys)[number]

export const allFactionKeys = [
  'RandomPlay',
  'CunningHares',
  'BelebogHeavyIndustries',
  'VictoriaHousekeepingCo',
  'NewEriduDefenseForce',
  'CriminalInvestigationSpecialResponseTeam',
  'SonsOfCalydon',
  'HollowSpecialOoperationsSection6',
  'StarsOfLyra',
  'Mockingbird',
  'YunkuiSummit',
  'SpookShack',
  'KrampusComplianceAuthority',
  'AngelsOfDelusion',
  'RoscaeliferExternalStrategyDepartment',
  'Phaethon',
  'CovenantOfDayat',
  'UnknownRealm',
] as const
export type FactionKey = (typeof allFactionKeys)[number]

export const allAttackTypeKeys = ['slash', 'strike', 'pierce'] as const
export type AttackTypeKey = (typeof allAttackTypeKeys)[number]

export const allCharacterRarityKeys = ['S', 'A'] as const
export type CharacterRarityKey = (typeof allCharacterRarityKeys)[number]

export const coreLevel = [15, 25, 35, 45, 55, 60] as const

export const allCoreKeys = ['A', 'B', 'C', 'D', 'E', 'F'] as const
export type CoreKey = (typeof allCoreKeys)[number]

export const allCoreKeysWithNone = [
  'None',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
] as const

export const allSkillKeys = [
  'basic',
  'dodge',
  'assist',
  'special',
  'chain',
] as const
export type SkillKey = (typeof allSkillKeys)[number]
export function isSkillKey(tKey: string): tKey is SkillKey {
  return allSkillKeys.includes(tKey as SkillKey)
}
