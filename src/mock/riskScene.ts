import type {
  RiskSceneSnapshot,
  SceneFilters,
  SceneGrid,
  SceneOption,
  ScenePlaceLabel,
  ScenePoi,
  ScenePoiCount,
  ScenePoiType,
  SceneQuarter,
  SceneRegion,
  SceneRiskFilter,
  SceneRiskLevel,
  SceneTheme,
} from '@/types/riskScene'
import { classifyRiskScore, riskClassificationText } from '@/config/riskClassification'
import { quarterOptionsVM } from '@/config/dataSource'

export const sceneRegionOptions: SceneRegion[] = [
  '广州市',
  '越秀区',
  '海珠区',
  '天河区',
  '白云区',
  '番禺区',
]

export const sceneQuarterOptions: SceneQuarter[] = quarterOptionsVM.map(
  (option) => option.label as SceneQuarter,
)

export const sceneThemeOptions: Array<SceneOption<SceneTheme>> = [
  { label: '风险等级', value: 'risk-level' },
  { label: 'Rmax 拉伸', value: 'rmax' },
]

export const sceneRiskFilterOptions: Array<SceneOption<SceneRiskFilter>> = [
  { label: '全部风险', value: 'all' },
  { label: riskClassificationText[1].label, value: 1 },
  { label: riskClassificationText[2].label, value: 2 },
  { label: riskClassificationText[3].label, value: 3 },
  { label: riskClassificationText[4].label, value: 4 },
]

export const sceneRiskLevelMeta: Record<
  SceneRiskLevel,
  { label: string; shortLabel: string; color: string }
> = {
  1: { label: riskClassificationText[1].label, shortLabel: 'Ⅰ级', color: '#63b8a5' },
  2: { label: riskClassificationText[2].label, shortLabel: 'Ⅱ级', color: '#e1c758' },
  3: { label: riskClassificationText[3].label, shortLabel: 'Ⅲ级', color: '#e99b47' },
  4: { label: riskClassificationText[4].label, shortLabel: 'Ⅳ级', color: '#ec625a' },
}

export const scenePoiMeta: Record<ScenePoiType, { label: string; marker: string; color: string }> = {
  school: { label: '学校', marker: '校', color: '#4e8fda' },
  hospital: { label: '医院', marker: '医', color: '#ef6a62' },
  park: { label: '公园', marker: '园', color: '#38a67f' },
  market: { label: '市场', marker: '市', color: '#d58a36' },
}

export const riskSceneDisclaimer =
  '当前为代码原生前端演示场景，网格、POI 与风险值均为 mock 数据，未接入真实 MapGIS 三维场景服务。'

const districts = ['越秀区', '海珠区', '天河区', '白云区', '番禺区', '荔湾区', '黄埔区']
const streets = ['北京街', '江南中街', '石牌街', '黄石街', '市桥街', '逢源街', '联和街']
const hotspotStatuses = ['持续热点', '新增热点', '增强热点', '次热点', '不显著']
const driverPool = [
  '温度与降水交互项',
  '人口密度',
  '轻型基础设施',
  '植被覆盖度',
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

function createSeed(region: SceneRegion, quarter: SceneQuarter, revision: number) {
  const source = `${region}-${quarter}-${revision}`
  return [...source].reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 5),
    0,
  )
}

function getRiskLevel(rmax: number): SceneRiskLevel {
  return classifyRiskScore(rmax)
}

function createPoiCount(seed: number, index: number): ScenePoiCount {
  return {
    school: (seed + index * 3) % 4,
    hospital: (seed + index * 5) % 2,
    park: (seed + index * 7) % 3,
    market: (seed + index * 11) % 3,
  }
}

function createGrids(region: SceneRegion, quarter: SceneQuarter, seed: number): SceneGrid[] {
  const quarterIndex = sceneQuarterOptions.indexOf(quarter)
  const regionIndex = sceneRegionOptions.indexOf(region)

  return Array.from({ length: 70 }, (_, index) => {
    const row = Math.floor(index / 10)
    const column = index % 10
    const spatialSignal = ((index * 41 + seed * 7 + row * 29 + column * 13) % 330) / 100
    const centerBoost = row >= 2 && row <= 5 && column >= 3 && column <= 7 ? 0.42 : 0
    const temporalSignal = quarterIndex * 0.06 + regionIndex * 0.025
    const rmax = round(clamp(0.72 + spatialSignal + centerBoost + temporalSignal, 0.72, 4.88))
    const riskLevel = getRiskLevel(rmax)
    const districtIndex = (index + seed) % districts.length
    const driverOffset = (index + seed) % driverPool.length

    return {
      id: `GZ3D-${String(440100 + ((seed + index * 83) % 8999)).padStart(6, '0')}`,
      row,
      column,
      district: region === '广州市' ? (districts[districtIndex] ?? '越秀区') : region,
      street: streets[(districtIndex + row) % streets.length] ?? '北京街',
      rmax,
      riskLevel,
      hotspotStatus:
        riskLevel === 4
          ? hotspotStatuses[(index + quarterIndex) % 3] ?? '持续热点'
          : (hotspotStatuses[(index + seed) % hotspotStatuses.length] ?? '不显著'),
      exposedPopulation: 620 + ((seed + index * 157) % 4820),
      poiCount: createPoiCount(seed, index),
      drivers: [
        driverPool[driverOffset],
        driverPool[(driverOffset + 2) % driverPool.length],
        driverPool[(driverOffset + 5) % driverPool.length],
      ].filter((driver): driver is string => Boolean(driver)),
    }
  })
}

function createPois(seed: number): ScenePoi[] {
  const poiTypes: ScenePoiType[] = ['school', 'hospital', 'park', 'market']

  return Array.from({ length: 16 }, (_, index) => {
    const type = poiTypes[index % poiTypes.length] ?? 'school'
    const typeLabel = scenePoiMeta[type].label
    return {
      id: `POI-${seed}-${index}`,
      type,
      label: `${typeLabel}${String(index + 1).padStart(2, '0')}`,
      row: (index * 3 + seed) % 7,
      column: (index * 7 + Math.floor(seed / 3)) % 10,
    }
  })
}

function createLabels(region: SceneRegion, seed: number): ScenePlaceLabel[] {
  const labelNames =
    region === '广州市'
      ? ['越秀核心区', '珠江新城', '琶洲片区', '白云新城', '番禺北部']
      : [`${region}中心`, '重点街道', '滨水片区', '公共服务区', '城市更新区']
  const positions = [
    { row: 1, column: 2 },
    { row: 2, column: 7 },
    { row: 4, column: 8 },
    { row: 5, column: 3 },
    { row: 6, column: 7 },
  ]

  return labelNames.map((name, index) => ({
    id: `LABEL-${seed}-${index}`,
    name,
    row: positions[index]?.row ?? index,
    column: positions[index]?.column ?? index,
  }))
}

export function createRiskSceneSnapshot(
  filters: Pick<SceneFilters, 'region' | 'quarter'>,
  revision = 0,
): RiskSceneSnapshot {
  const seed = createSeed(filters.region, filters.quarter, revision)

  return {
    grids: createGrids(filters.region, filters.quarter, seed),
    pois: createPois(seed),
    labels: createLabels(filters.region, seed),
    generatedAt: `2026-07-22 14:${String(seed % 60).padStart(2, '0')}`,
  }
}
