import type {
  ExposureStatistic,
  GiCategory,
  HotspotAnalysisMode,
  HotspotFilters,
  HotspotGrid,
  HotspotLegendItem,
  HotspotMapLabel,
  HotspotQuarter,
  HotspotRegion,
  HotspotSnapshot,
  LisaCategory,
  MigrationCategory,
} from '@/types/hotspotAnalysis'
import { classifyRiskScore } from '@/config/riskClassification'
import { quarterOptionsVM } from '@/config/dataSource'

export const hotspotRegionOptions: HotspotRegion[] = [
  '广州市',
  '越秀区',
  '海珠区',
  '天河区',
  '荔湾区',
  '白云区',
  '番禺区',
  '黄埔区',
]

export const hotspotQuarterOptions: HotspotQuarter[] = quarterOptionsVM.map(
  (option) => option.label as HotspotQuarter,
)

export const hotspotModeOptions: Array<{ value: HotspotAnalysisMode; label: string }> = [
  { value: 'gi-star', label: 'Getis-Ord Gi*' },
  { value: 'lisa', label: 'LISA 聚类' },
  { value: 'migration', label: '热点迁移' },
]

export const hotspotMapLabels: HotspotMapLabel[] = [
  { name: '花都区', x: 23, y: 25 },
  { name: '白云区', x: 45, y: 30 },
  { name: '荔湾区', x: 34, y: 54 },
  { name: '越秀区', x: 50, y: 46 },
  { name: '黄埔区', x: 70, y: 41 },
  { name: '海珠区', x: 56, y: 64 },
  { name: '番禺区', x: 69, y: 76 },
  { name: '南沙区', x: 81, y: 87 },
]

export const hotspotDisclaimer =
  '当前热点、聚类、迁移与暴露结果均为类型安全的前端演示数据，未连接 PySAL、PostGIS 或 MapGIS 服务。'

export const giLegend: HotspotLegendItem[] = [
  { key: 'hotspot', label: '热点', color: '#e9554f' },
  { key: 'secondary-hotspot', label: '次热点', color: '#f2a052' },
  { key: 'not-significant', label: '不显著', color: '#dce8e4' },
  { key: 'secondary-coldspot', label: '次冷点', color: '#86c5ba' },
  { key: 'coldspot', label: '冷点', color: '#3c9389' },
]

export const lisaLegend: HotspotLegendItem[] = [
  { key: 'high-high', label: '高—高聚类', color: '#e9554f' },
  { key: 'low-low', label: '低—低聚类', color: '#3c9389' },
  { key: 'high-low', label: '高—低异常', color: '#f2a052' },
  { key: 'low-high', label: '低—高异常', color: '#8d78c5' },
  { key: 'not-significant', label: '不显著', color: '#dce8e4' },
]

export const migrationLegend: HotspotLegendItem[] = [
  { key: 'new', label: '新增热点', color: '#ee665f' },
  { key: 'persistent', label: '持续热点', color: '#a93f3c' },
  { key: 'intensified', label: '增强热点', color: '#f19a4e' },
  { key: 'weakened', label: '减弱热点', color: '#e5c45c' },
  { key: 'disappeared', label: '消失热点', color: '#77b9ad' },
  { key: 'stable-non-hotspot', label: '稳定非热点', color: '#dce8e4' },
]

const districts = ['越秀区', '海珠区', '天河区', '荔湾区', '白云区', '番禺区', '黄埔区']
const streetNames = [
  '北京街道',
  '江南中街道',
  '石牌街道',
  '西村街道',
  '同和街道',
  '市桥街道',
  '联和街道',
  '东山街道',
  '赤岗街道',
  '猎德街道',
  '芳村街道',
  '钟村街道',
]

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits))
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

function createSeed(filters: HotspotFilters, revision: number) {
  const source = `${filters.region}-${filters.currentQuarter}-${filters.comparisonQuarter}-${filters.mode}-${revision}`
  return [...source].reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 5),
    0,
  )
}

function getGiCategory(zScore: number): GiCategory {
  if (zScore >= 2.25) return 'hotspot'
  if (zScore >= 1.45) return 'secondary-hotspot'
  if (zScore <= -2.25) return 'coldspot'
  if (zScore <= -1.45) return 'secondary-coldspot'
  return 'not-significant'
}

function getPValue(zScore: number) {
  const absoluteScore = Math.abs(zScore)
  if (absoluteScore >= 2.58) return 0.009
  if (absoluteScore >= 1.96) return 0.032
  if (absoluteScore >= 1.65) return 0.071
  return 0.184
}

function getLisaCategory(index: number, riskValue: number, seed: number): LisaCategory {
  const signal = (index * 7 + seed) % 13
  const riskLevel = classifyRiskScore(riskValue)
  if (riskLevel === 4 && signal < 8) return 'high-high'
  if (riskLevel === 1 && signal < 8) return 'low-low'
  if (riskLevel === 4 && signal >= 8) return 'high-low'
  if (riskLevel <= 2 && signal >= 9) return 'low-high'
  return 'not-significant'
}

function getMigrationCategory(index: number, giCategory: GiCategory, seed: number): MigrationCategory {
  const signal = (index * 11 + seed) % 17
  if (giCategory === 'hotspot' && signal < 4) return 'new'
  if (giCategory === 'hotspot' && signal < 10) return 'persistent'
  if (giCategory === 'hotspot' || giCategory === 'secondary-hotspot') return 'intensified'
  if (signal === 10 || signal === 11) return 'weakened'
  if (signal === 12) return 'disappeared'
  return 'stable-non-hotspot'
}

function createGrids(filters: HotspotFilters, seed: number): HotspotGrid[] {
  const regionIndex = hotspotRegionOptions.indexOf(filters.region)
  const quarterIndex = hotspotQuarterOptions.indexOf(filters.currentQuarter)

  return Array.from({ length: 72 }, (_, index) => {
    const row = Math.floor(index / 12)
    const column = index % 12
    const centerDistance = Math.abs(column - 6) + Math.abs(row - 3)
    const spatialSignal = ((index * 43 + seed * 7 + row * 19) % 360) / 100
    const centerBoost = Math.max(0, 1.25 - centerDistance * 0.16)
    const riskValue = round(
      clamp(0.68 + spatialSignal + centerBoost + quarterIndex * 0.04 + regionIndex * 0.02, 0.72, 4.91),
    )
    const rawZScore = (riskValue - 2.55) * 1.52 + (((index + seed) % 9) - 4) * 0.16
    const zScore = round(clamp(rawZScore, -3.42, 3.78))
    const giCategory = getGiCategory(zScore)
    const lisaCategory = getLisaCategory(index, riskValue, seed)
    const migrationCategory = getMigrationCategory(index, giCategory, seed)
    const district =
      filters.region === '广州市'
        ? (districts[index % districts.length] ?? '越秀区')
        : filters.region
    const poi = {
      schools: (index + seed) % 5,
      hospitals: (index * 3 + seed) % 4,
      parks: (index * 5 + seed) % 5,
      markets: (index * 7 + seed) % 6,
    }
    const exposedPopulation = 680 + ((index * 587 + seed * 13) % 11200)
    const poiTotal = poi.schools + poi.hospitals + poi.parks + poi.markets
    const priorityScore = Math.round(
      clamp(riskValue * 10 + Math.abs(zScore) * 4 + exposedPopulation / 700 + poiTotal * 0.9, 35, 99),
    )

    return {
      id: `GZ-HS-${String(21000 + ((seed + index * 131) % 78000)).padStart(5, '0')}`,
      district,
      streetName: streetNames[(index + regionIndex) % streetNames.length] ?? '北京街道',
      riskValue,
      zScore,
      pValue: getPValue(zScore),
      giCategory,
      lisaCategory,
      migrationCategory,
      exposedPopulation,
      poi,
      priorityScore,
    }
  })
}

function getLegend(mode: HotspotAnalysisMode) {
  if (mode === 'lisa') return lisaLegend
  if (mode === 'migration') return migrationLegend
  return giLegend
}

function getGridCategory(grid: HotspotGrid, mode: HotspotAnalysisMode) {
  if (mode === 'lisa') return grid.lisaCategory
  if (mode === 'migration') return grid.migrationCategory
  return grid.giCategory
}

function createExposure(grids: HotspotGrid[]): ExposureStatistic[] {
  const significantGrids = grids.filter(
    (grid) => grid.giCategory === 'hotspot' || grid.giCategory === 'secondary-hotspot',
  )
  const sumPoi = (key: keyof HotspotGrid['poi']) =>
    significantGrids.reduce((total, grid) => total + grid.poi[key], 0)
  const population = significantGrids.reduce((total, grid) => total + grid.exposedPopulation, 0)

  return [
    { key: 'schools', label: '学校', value: sumPoi('schools'), unit: '处', color: '#2e9c8c' },
    { key: 'hospitals', label: '医院', value: sumPoi('hospitals'), unit: '处', color: '#e8645d' },
    { key: 'parks', label: '公园', value: sumPoi('parks'), unit: '处', color: '#6eaa65' },
    { key: 'markets', label: '市场', value: sumPoi('markets'), unit: '处', color: '#e5a342' },
    { key: 'population', label: '暴露人口', value: population, unit: '人', color: '#5d83b8' },
  ]
}

export function createHotspotSnapshot(filters: HotspotFilters, revision = 0): HotspotSnapshot {
  const seed = createSeed(filters, revision)
  const grids = createGrids(filters, seed)
  const legend = getLegend(filters.mode)
  const exposure = createExposure(grids)
  const significantCount = grids.filter(
    (grid) => grid.giCategory === 'hotspot' || grid.giCategory === 'secondary-hotspot',
  ).length
  const persistentCount = grids.filter((grid) => grid.migrationCategory === 'persistent').length
  const exposedPopulation = exposure.find((item) => item.key === 'population')?.value ?? 0
  const poiCount = exposure
    .filter((item) => item.key !== 'population')
    .reduce((total, item) => total + item.value, 0)

  return {
    grids,
    legend,
    metrics: [
      {
        id: 'significant-hotspots',
        label: '显著热点网格数量',
        value: String(significantCount),
        unit: '个',
        description: '热点与次热点演示网格',
        tone: 'danger',
        icon: 'hotspot',
      },
      {
        id: 'persistent-hotspots',
        label: '持续热点数量',
        value: String(persistentCount),
        unit: '个',
        description: '连续季度热点演示结果',
        tone: 'warning',
        icon: 'persistent',
      },
      {
        id: 'exposed-population',
        label: '高风险暴露人口',
        value: (exposedPopulation / 10000).toFixed(1),
        unit: '万人',
        description: '显著热点范围人口汇总',
        tone: 'primary',
        icon: 'population',
      },
      {
        id: 'key-poi',
        label: '涉及重点 POI 数量',
        value: String(poiCount),
        unit: '处',
        description: '学校、医院、公园与市场',
        tone: 'info',
        icon: 'poi',
      },
    ],
    distribution: legend.map((item) => ({
      ...item,
      value: grids.filter((grid) => getGridCategory(grid, filters.mode) === item.key).length,
    })),
    trend: hotspotQuarterOptions.map((quarter, index) => ({
      quarter,
      significant: Math.max(8, significantCount - 12 + index * 2 + ((seed + index) % 6)),
      persistent: Math.max(4, persistentCount - 5 + index + ((seed + index * 3) % 4)),
      newHotspots: Math.max(2, 6 + ((seed + index * 5) % 10)),
    })),
    exposure,
    topTen: [...grids]
      .sort((first, second) => second.priorityScore - first.priorityScore)
      .slice(0, 10),
    generatedAt: `2026-07-22 15:${String(seed % 60).padStart(2, '0')}`,
  }
}
