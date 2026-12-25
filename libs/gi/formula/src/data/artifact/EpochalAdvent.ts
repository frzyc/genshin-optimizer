import {
  type ArtifactSetKey,
  allStellarReactionKeys,
} from '@genshin-optimizer/gi/consts'
import { cmpGE } from '@genshin-optimizer/pando/engine'
import { allBoolConditionals, ownBuff, percent } from '../util'
import { artCount, registerArt } from './util'

const key: ArtifactSetKey = 'EpochalAdvent',
  count = artCount(key)
const { undyingRadiance } = allBoolConditionals(key)

const set4_critRate_ = undyingRadiance.ifOn(cmpGE(count, 4, percent(0.2)))

export default registerArt(
  key,
  ownBuff.premod.atk_.add(cmpGE(count, 2, percent(0.18))),
  ownBuff.premod.critRate_.cryo.add(set4_critRate_),
  // Additional CRIT Rate for Cryo Stellar Glimmer reaction DMG
  ...allStellarReactionKeys.map((k) =>
    ownBuff.premod.critRate_[k].cryo.add(set4_critRate_)
  )
)
