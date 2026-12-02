import type {
  MicrohabitatComparison,
  MicrohabitatCompositionItem,
  MicrohabitatFilters,
  MicrohabitatGrid,
  MicrohabitatMapLabel,
  MicrohabitatQuarter,
  MicrohabitatRegion,
  MicrohabitatRiskFilter,
  MicrohabitatRiskLevel,
  MicrohabitatSnapshot,
  ShapContribution,
  StreetViewPoint,
} from '@/types/microhabitat'
import { classifyRiskScore, riskClassificationText } from '@/config/riskClassification'
import { quarterOptionsVM } from '@/config/dataSource'

export const microhabitatRegionOptions: MicrohabitatRegion[] = [
  '广州市',
  '越秀区',
  '海珠区',
  '天河区',
  '荔湾区',
  '白云区',
  '番禺区',
  '黄埔区',
]

export const microhabitatQuarterOptions: MicrohabitatQuarter[] = quarterOptionsVM.map(
  (option) => option.label as MicrohabitatQuarter,
)

export const microhabitatRiskOptions: Array<{ value: MicrohabitatRiskFilter; label: string }> = [
  { value: 'all', label: '全部风险等级' },
  { value: 'level-4', label: riskClassificationText[4].label },
  { value: 'level-3', label: riskClassificationText[3].label },
  { value: 'level-2', label: riskClassificationText[2].label },
  { value: 'level-1', label: riskClassificationText[1].label },
]

export const microhabitatMapLabels: MicrohabitatMapLabel[] = [
  { name: '花都区', x: 21, y: 25 },
  { name: '白云区', x: 44, y: 30 },
  { name: '荔湾区', x: 33, y: 55 },
  { name: '越秀区', x: 50, y: 47 },
  { name: '黄埔区', x: 70, y: 42 },
  { name: '海珠区', x: 56, y: 65 },
  { name: '番禺区', x: 69, y: 77 },
  { name: '南沙区', x: 81, y: 87 },
]

export const microhabitatDisclaimer =
  '当前街景、PSPNet 分割、SHAP 贡献和解释文本均为前端演示内容，未连接真实街景、模型计算或 MapGIS 服务。'

export const riskLevelLabels: Record<MicrohabitatRiskLevel, string> = {
  1: riskClassificationText[1].label,
  2: riskClassificationText[2].label,
  3: riskClassificationText[3].label,
  4: riskClassificationText[4].label,
}

const districts = ['越秀区', '海珠区', '天河区', '荔湾区', '白云区', '番禺区', '黄埔区']
const streetNames = [
  '北京街道',
  '赤岗街道',
  '石牌街道',
  '芳村街道',
  '同和街道',
  '市桥街道',
  '联和街道',
  '东山街道',
  '江南中街道',
  '猎德街道',
]
const hotspotStatuses = ['持续热点', '新增热点', '增强热点', '次热点', '不显著']
const compositionMeta: Array<Pick<MicrohabitatCompositionItem, 'key' | 'label' | 'color'>> = [
  { key: 'vegetation', label: '植被', color: '#348f72' },
  { key: 'building', label: '建筑', color: '#d6a24a' },
  { key: 'road', label: '道路', color: '#687c79' },
  { key: 'sky', label: '天空', color: '#77bac2' },
  { key: 'permeable', label: '透水地面', color: '#8bb77b' },
  { key: 'light-infrastructure', label: '轻型基础设施', color: '#8d78b7' },
]
const shapVariables = [
  '温度与降水交互项',
  '人口密度',
  '轻型基础设施',
  '植被覆盖度',
  '一般建筑结构',
  '透水地面',
  '道路密度',
  '历史风险值',
]

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits))
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

function createSeed(filters: Pick<MicrohabitatFilters, 'region' | 'quarter'>, revision: number) {
  const source = `${filters.region}-${filters.quarter}-${revision}`
  return [...source].reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 7),
    0,
  )
}

function getRiskLevel(rmax: number): MicrohabitatRiskLevel {
  return classifyRiskScore(rmax)
}

function createComposition(index: number, seed: number): MicrohabitatCompositionItem[] {
  const rawValues = compositionMeta.map((_, itemIndex) =>
    8 + ((seed + index * (itemIndex + 5) * 13 + itemIndex * 31) % 29),
  )
  const total = rawValues.reduce((sum, value) => sum + value, 0)
  const normalized = rawValues.map((value) => round((value / total) * 100, 1))
  const difference = round(100 - normalized.reduce((sum, value) => sum + value, 0), 1)
  normalized[0] = round((normalized[0] ?? 0) + difference, 1)

  return compositionMeta.map((item, itemIndex) => ({
    ...item,
    value: normalized[itemIndex] ?? 0,
  }))
}

function createShap(index: number, seed: number): ShapContribution[] {
  return shapVariables
    .map((variable, variableIndex) => {
      const magnitude = 0.08 + ((seed + index * 17 + variableIndex * 23) % 36) / 100
      const positive = variableIndex < 3 || (index + variableIndex + seed) % 4 !== 0
      const value = round(positive ? magnitude : -magnitude)
      return {
        variable,
        value,
        direction: value >= 0 ? ('increase' as const) : ('decrease' as const),
      }
    })
    .sort((first, second) => Math.abs(second.value) - Math.abs(first.value))
}

function createStreetViews(index: number, seed: number): StreetViewPoint[] {
  return Array.from({ length: 3 }, (_, pointIndex) => ({
    id: `SV-GZ-${String(31000 + ((seed + index * 47 + pointIndex * 173) % 65000)).padStart(5, '0')}`,
    capturedAt: '暂无可靠拍摄时间',
    direction: ['东北', '东南', '西南'][pointIndex] ?? '东北',
    bearing: (45 + index * 19 + pointIndex * 120) % 360,
    sceneVariant: ((pointIndex % 3) + 1) as 1 | 2 | 3,
  }))
}

function createGrid(
  index: number,
  filters: Pick<MicrohabitatFilters, 'region' | 'quarter'>,
  seed: number,
): MicrohabitatGrid {
  const row = Math.floor(index / 10)
  const column = index % 10
  const centerDistance = Math.abs(column - 5) + Math.abs(row - 3)
  const spatialSignal = ((index * 41 + seed * 9 + row * 17) % 355) / 100
  const rmax = round(clamp(0.72 + spatialSignal + Math.max(0, 0.95 - centerDistance * 0.13), 0.75, 4.89))
  const riskLevel = getRiskLevel(rmax)
  const district =
    filters.region === '广州市'
      ? (districts[index % districts.length] ?? '越秀区')
      : filters.region
  const composition = createComposition(index, seed)
  const shap = createShap(index, seed)
  const increasingFactors = shap
    .filter((item) => item.direction === 'increase')
    .slice(0, 3)
    .map((item) => item.variable)
  const reducingFactors = shap
    .filter((item) => item.direction === 'decrease')
    .slice(0, 2)
    .map((item) => item.variable)
  const mainIncrease = increasingFactors[0] ?? '温度与降水交互项'
  const mainDecrease = reducingFactors[0] ?? '透水地面'

  return {
    id: `GZ-MH-${String(12000 + ((seed + index * 109) % 82000)).padStart(5, '0')}`,
    mapIndex: index,
    district,
    streetName: streetNames[index % streetNames.length] ?? '北京街道',
    riskLevel,
    rmax,
    hotspotStatus: hotspotStatuses[(index + seed) % hotspotStatuses.length] ?? '不显著',
    populationDensity: 2800 + ((seed + index * 613) % 22800),
    composition,
    shap,
    streetViews: createStreetViews(index, seed),
    increasingFactors,
    reducingFactors,
    explanationText: `该网格的演示结果显示，${mainIncrease}与周边微生境共同形成主要增风险贡献；${mainDecrease}表现为相对减风险因素。当前内容仅用于展示从街景语义组成到局部 SHAP 解释的前端业务流程。`,
    preventionTip:
      riskLevel >= 3
        ? '建议优先核查积水容器、绿化带隐蔽积水和轻型设施周边，并结合现场监测安排精细化消杀。'
        : '建议保持常规巡查，重点关注雨后积水清理和居民区小型容器管理。',
  }
}

function createComparison(allGrids: MicrohabitatGrid[]): MicrohabitatComparison {
  const sorted = [...allGrids].sort((first, second) => second.rmax - first.rmax)
  const highGrid = sorted[0] ?? allGrids[0]
  const lowGrid = sorted.at(-1) ?? allGrids[0]
  const getValue = (grid: MicrohabitatGrid | undefined, key: MicrohabitatCompositionItem['key']) =>
    grid?.composition.find((item) => item.key === key)?.value ?? 0

  return {
    highGridId: highGrid?.id ?? '暂无',
    lowGridId: lowGrid?.id ?? '暂无',
    metrics: [
      { label: '植被覆盖度', highValue: getValue(highGrid, 'vegetation'), lowValue: getValue(lowGrid, 'vegetation'), unit: '%' },
      { label: '建筑占比', highValue: getValue(highGrid, 'building'), lowValue: getValue(lowGrid, 'building'), unit: '%' },
      { label: '道路占比', highValue: getValue(highGrid, 'road'), lowValue: getValue(lowGrid, 'road'), unit: '%' },
      { label: '天空可视率', highValue: getValue(highGrid, 'sky'), lowValue: getValue(lowGrid, 'sky'), unit: '%' },
      {
        label: '人口密度',
        highValue: highGrid?.populationDensity ?? 0,
        lowValue: lowGrid?.populationDensity ?? 0,
        unit: '人/km²',
      },
    ],
  }
}

export function createMicrohabitatSnapshot(
  filters: MicrohabitatFilters,
  revision = 0,
): MicrohabitatSnapshot {
  const seed = createSeed(filters, revision)
  const allGrids = Array.from({ length: 60 }, (_, index) => createGrid(index, filters, seed))
  const riskLevel = filters.riskLevel === 'all' ? null : Number(filters.riskLevel.slice(-1))
  const grids = riskLevel
    ? allGrids.filter((grid) => grid.riskLevel === riskLevel)
    : allGrids

  return {
    grids,
    allGrids,
    comparison: createComparison(allGrids),
    generatedAt: `2026-07-22 16:${String(seed % 60).padStart(2, '0')}`,
  }
}
