import type { RarityKey } from './common'

export const allArtifactSetKeys = [
  'ADayCarvedFromRisingWinds',
  'Adventurer',
  'ArchaicPetra',
  'AubadeOfMorningstarAndMoon',
  'Berserker',
  'BlizzardStrayer',
  'BloodstainedChivalry',
  'BraveHeart',
  'CelestialGift',
  'CrimsonWitchOfFlames',
  'DeepwoodMemories',
  'DefendersWill',
  'DesertPavilionChronicle',
  'DisenchantmentInDeepShadow',
  'EchoesOfAnOffering',
  'EmblemOfSeveredFate',
  'EmpyreanSojourn',
  'EpochalAdvent',
  'FinaleOfTheDeepGalleries',
  'FlowerOfParadiseLost',
  'FragmentOfHarmonicWhimsy',
  'Gambler',
  'GildedDreams',
  'GladiatorsFinale',
  'GoldenTroupe',
  'HeartOfDepth',
  'HeartOfTheFurnace',
  'HuskOfOpulentDreams',
  'Instructor',
  'Lavawalker',
  'LongNightsOath',
  'LuckyDog',
  'MaidenBeloved',
  'MarechausseeHunter',
  'MartialArtist',
  'NightOfTheSkysUnveiling',
  'NighttimeWhispersInTheEchoingWoods',
  'NoblesseOblige',
  'NymphsDream',
  'ObsidianCodex',
  'OceanHuedClam',
  'PaleFlame',
  'PrayersForDestiny',
  'PrayersForIllumination',
  'PrayersForWisdom',
  'PrayersToSpringtime',
  'ResolutionOfSojourner',
  'RetracingBolide',
  'ScarletProof',
  'Scholar',
  'ScrollOfTheHeroOfCinderCity',
  'ShimenawasReminiscence',
  'SilkenMoonsSerenade',
  'SongOfDaysPast',
  'TenacityOfTheMillelith',
  'TheExile',
  'ThunderingFury',
  'Thundersoother',
  'TinyMiracle',
  'TravelingDoctor',
  'UnfinishedReverie',
  'VermillionHereafter',
  'ViridescentVenerer',
  'VourukashasGlow',
  'WanderersTroupe',
] as const
export type ArtifactSetKey = (typeof allArtifactSetKeys)[number]

export const allArtifactSlotKeys = [
  'flower',
  'plume',
  'sands',
  'goblet',
  'circlet',
] as const
export type ArtifactSlotKey = (typeof allArtifactSlotKeys)[number]

export const artMaxLevel: Record<RarityKey, number> = {
  1: 4,
  2: 4,
  3: 12,
  4: 16,
  5: 20,
} as const

export const artSubstatRollData: Record<
  RarityKey,
  { low: number; high: number; numUpgrades: number }
> = {
  1: { low: 0, high: 0, numUpgrades: 1 },
  2: { low: 0, high: 1, numUpgrades: 2 },
  3: { low: 1, high: 2, numUpgrades: 3 },
  4: { low: 2, high: 3, numUpgrades: 4 },
  5: { low: 3, high: 4, numUpgrades: 5 },
} as const

export const artifactSandsStatKeys = [
  'hp_',
  'def_',
  'atk_',
  'eleMas',
  'enerRech_',
] as const
export type ArtifactSandsStatKey = (typeof artifactSandsStatKeys)[number]

export const artifactGobletStatKeys = [
  'hp_',
  'def_',
  'atk_',
  'eleMas',
  'physical_dmg_',
  'anemo_dmg_',
  'geo_dmg_',
  'electro_dmg_',
  'hydro_dmg_',
  'pyro_dmg_',
  'cryo_dmg_',
  'dendro_dmg_',
] as const
export type ArtifactGobletStatKey = (typeof artifactGobletStatKeys)[number]

export const artifactCircletStatKeys = [
  'hp_',
  'def_',
  'atk_',
  'eleMas',
  'critRate_',
  'critDMG_',
  'heal_',
] as const
export type ArtifactCircletStatKey = (typeof artifactCircletStatKeys)[number]

export const artSlotMainKeys = {
  flower: ['hp'] as readonly MainStatKey[],
  plume: ['atk'] as readonly MainStatKey[],
  sands: artifactSandsStatKeys as readonly MainStatKey[],
  goblet: artifactGobletStatKeys as readonly MainStatKey[],
  circlet: artifactCircletStatKeys as readonly MainStatKey[],
} as const

export const allMainStatKeys = [
  'hp',
  'hp_',
  'atk',
  'atk_',
  'def_',
  'eleMas',
  'enerRech_',
  'critRate_',
  'critDMG_',
  'physical_dmg_',
  'anemo_dmg_',
  'geo_dmg_',
  'electro_dmg_',
  'hydro_dmg_',
  'pyro_dmg_',
  'cryo_dmg_',
  'dendro_dmg_',
  'heal_',
] as const
export const allSubstatKeys = [
  'hp',
  'hp_',
  'atk',
  'atk_',
  'def',
  'def_',
  'eleMas',
  'enerRech_',
  'critRate_',
  'critDMG_',
] as const
export type MainStatKey = (typeof allMainStatKeys)[number]
export type SubstatKey = (typeof allSubstatKeys)[number]

// GO currently only support 3-5 star artifacts
export const allArtifactRarityKeys = [5, 4, 3] as const
export type ArtifactRarity = (typeof allArtifactRarityKeys)[number]

const allArtifactSetCount = [1, 2, 3, 4, 5] as const
export type SetNum = (typeof allArtifactSetCount)[number]

export const allMainSubStatKeys = Array.from(
  new Set([...allSubstatKeys, ...allMainStatKeys] as const)
)
export type MainSubStatKey = (typeof allMainSubStatKeys)[number]
