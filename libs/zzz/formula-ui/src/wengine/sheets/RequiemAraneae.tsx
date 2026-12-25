import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { RequiemAraneae } from '@genshin-optimizer/zzz/formula'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'RequiemAraneae'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = RequiemAraneae.conditionals
const buff = RequiemAraneae.buffs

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
      type: 'conditional',
      conditional: {
        label: ch('exSpecialElectric'),
        metadata: cond.exSpecialElectric,
        fields: [
          fieldForBuff(buff.cond_anomProf),
          fieldForBuff(buff.cond_common_dmg_),
          fieldForBuff(buff.cond_disorder_buff_),
        ],
      },
    },
  ],
}

export default sheet
