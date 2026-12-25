import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { IridescentStarsong } from '@genshin-optimizer/zzz/formula'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'IridescentStarsong'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = IridescentStarsong.conditionals
const buff = IridescentStarsong.buffs

const sheet: UISheetElement = {
  title: chg('phase'),
  img: icon,
  documents: [
    {
      type: 'text',
      text: (
        <PhaseWrapper wKey={key}>
          {(phase) => chg(`phaseDescs.${phase - 1}`)}
        </PhaseWrapper>
      ),
    },
    {
      type: 'fields',
      fields: [fieldForBuff(buff.passive_shield_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('grantsShield'),
        metadata: cond.grantsShield,
        fields: [fieldForBuff(buff.cond_laceration_dmg_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('aftershocks'),
        metadata: cond.aftershocks,
        fields: [fieldForBuff(buff.cond_common_dmg_)],
      },
    },
  ],
}

export default sheet
