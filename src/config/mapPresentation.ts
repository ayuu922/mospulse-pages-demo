import type { RiskLevelVM } from '@/types/viewModels/map'
import type { LegacyScenePoiTypeVM as ScenePoiTypeVM } from '@/types/viewModels/riskSceneLegacy'
import { riskClassificationText } from '@/config/riskClassification'

/** 风险等级的颜色和标签属于统一展示规范，不应由 mock 数据模块决定。 */
export const riskLevelPresentation: Record<
  RiskLevelVM,
  { label: string; color: string; pillarHeight: number; rmaxLegendLabel: string }
> = {
  1: {
    label: riskClassificationText[1].label,
    color: '#63b8a5',
    pillarHeight: 25,
    rmaxLegendLabel: riskClassificationText[1].rangeLabel,
  },
  2: {
    label: riskClassificationText[2].label,
    color: '#e1c758',
    pillarHeight: 46,
    rmaxLegendLabel: riskClassificationText[2].rangeLabel,
  },
  3: {
    label: riskClassificationText[3].label,
    color: '#e99b47',
    pillarHeight: 76,
    rmaxLegendLabel: riskClassificationText[3].rangeLabel,
  },
  4: {
    label: riskClassificationText[4].label,
    color: '#ec625a',
    pillarHeight: 112,
    rmaxLegendLabel: riskClassificationText[4].rangeLabel,
  },
}

/** 正式热点图例颜色的唯一展示来源；H90、冷点等类别不属于本层。 */
export const formalHotspotPresentation = {
  hotspot_99: { label: '热点 99%', color: '#a9363d' },
  hotspot_95: { label: '热点 95%', color: '#df5b52' },
} as const

/** POI 标记只保存展示语义，真实数量与空间位置仍由 adapter 提供。 */
export const scenePoiPresentation: Record<
  ScenePoiTypeVM,
  { label: string; color: string; marker: string }
> = {
  school: { label: '学校', color: '#4e8fda', marker: '校' },
  hospital: { label: '医院', color: '#ef6a62', marker: '医' },
  park: { label: '公园', color: '#38a67f', marker: '园' },
  market: { label: '市场', color: '#d58a36', marker: '市' },
}
