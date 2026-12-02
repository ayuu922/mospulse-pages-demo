import type {
  GiStarClass,
  HotspotRiskSource,
  LisaCluster,
  ProcessedGistarRecord,
  ProcessedHotspotDataset,
  ProcessedHotspotExposure,
  ProcessedHotspotMigration,
  ProcessedLisaRecord,
} from '@/types/processedHotspot'
import type { ProcessedGridFeature } from '@/types/processedRisk'
import { formalHotspotPresentation } from '@/config/mapPresentation'
import type { QuarterNumber, RegionId } from '@/types/viewModels/common'
import type {
  GiCategoryVM,
  GiStarClassVM,
  HotspotAnalysisModeVM,
  HotspotCentroidChangeVM,
  HotspotGridVM,
  HotspotLegendItemVM,
  HotspotMetricVM,
  HotspotPageVM,
  HotspotQueryVM,
  HotspotRegionRankVM,
  HotspotRiskSourceVM,
  LisaCategoryVM,
  LisaClusterCodeVM,
} from '@/types/viewModels/hotspot'
import type { MapLabelVM, MockGridCellVM } from '@/types/viewModels/map'

const FORMAL_HOTSPOT_CLASSES = new Set<GiStarClass>(['hotspot_95', 'hotspot_99'])
const FORMAL_COLDSPOT_CLASSES = new Set<GiStarClass>(['coldspot_95', 'coldspot_99'])

const giLegend = [
  { key: 'hotspot_99', ...formalHotspotPresentation.hotspot_99 },
  { key: 'hotspot_95', ...formalHotspotPresentation.hotspot_95 },
  { key: 'hotspot_90', label: '热点 90%', color: '#f2a260' },
  { key: 'not_significant', label: '不显著', color: '#dfe7e4' },
  { key: 'coldspot_90', label: '冷点 90%', color: '#9bcfc5' },
  { key: 'coldspot_95', label: '冷点 95%', color: '#559e94' },
  { key: 'coldspot_99', label: '冷点 99%', color: '#286d68' },
] satisfies HotspotLegendItemVM[]

const lisaLegend = [
  { key: 'HH', label: '高值—高值聚集', color: '#d84f49' },
  { key: 'LL', label: '低值—低值聚集', color: '#398c84' },
  { key: 'HL', label: '高值空间离群', color: '#ef9a54' },
  { key: 'LH', label: '低值空间离群', color: '#8a79bd' },
  { key: 'NS', label: '不显著', color: '#dfe7e4' },
] satisfies HotspotLegendItemVM[]

const migrationLegend = [
  { key: 'formal-hotspot', label: '当前显著热点（H95/H99）', color: '#d84f49' },
  { key: 'other-grid', label: '其他网格', color: '#dfe7e4' },
] satisfies HotspotLegendItemVM[]

function parseQuarterId(quarterId: string): { year: number; quarter: QuarterNumber } {
  const match = /^(\d{4})-Q([1-4])$/.exec(quarterId)
  if (!match) throw new Error(`季度标识格式不正确：${quarterId}`)
  return { year: Number(match[1]), quarter: Number(match[2]) as QuarterNumber }
}

function average(values: number[]) {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

function formatNumber(value: number, digits = 2) {
  return value.toFixed(digits)
}

function sourceToVm(source: HotspotRiskSource): HotspotRiskSourceVM {
  return source === 'future_outlook' ? 'future-outlook' : 'historical-reconstruction'
}

function sourceLabel(source: HotspotRiskSource) {
  return source === 'future_outlook' ? '2026风险展望热点' : '历史重建热点'
}

function transitionLabel(migration: ProcessedHotspotMigration) {
  if (migration.transition_type === 'historical_to_future') return '历史重建 → 2026风险展望'
  if (migration.transition_type === 'future_outlook') return '2026风险展望季度变化'
  if (migration.previous_year === null) return '历史重建起始时间片'
  return '历史重建季度变化'
}

function giBroadCategory(category: GiStarClass): GiCategoryVM {
  if (category === 'hotspot_99' || category === 'hotspot_95') return 'hotspot'
  if (category === 'hotspot_90') return 'secondary-hotspot'
  if (category === 'coldspot_99' || category === 'coldspot_95') return 'coldspot'
  if (category === 'coldspot_90') return 'secondary-coldspot'
  return 'not-significant'
}

function lisaBroadCategory(cluster: LisaCluster): LisaCategoryVM {
  return ({ HH: 'high-high', LL: 'low-low', HL: 'high-low', LH: 'low-high', NS: 'not-significant' } as const)[cluster]
}

function getRegion(dataset: ProcessedHotspotDataset, regionId: RegionId) {
  const region = dataset.gridContext.manifest.regions.find((item) => item.id === regionId)
  if (!region) throw new Error(`processed 数据中不存在区域：${regionId}`)
  return region
}

function createRegionLabels(features: ProcessedGridFeature[]): MapLabelVM[] {
  if (features.length === 0) return []
  const grouped = new Map<string, ProcessedGridFeature[]>()
  features.forEach((feature) => grouped.set(feature.district, [...(grouped.get(feature.district) ?? []), feature]))
  const minimumLongitude = Math.min(...features.map((feature) => feature.wgs84_lon))
  const maximumLongitude = Math.max(...features.map((feature) => feature.wgs84_lon))
  const minimumLatitude = Math.min(...features.map((feature) => feature.wgs84_lat))
  const maximumLatitude = Math.max(...features.map((feature) => feature.wgs84_lat))
  const longitudeRange = Math.max(maximumLongitude - minimumLongitude, Number.EPSILON)
  const latitudeRange = Math.max(maximumLatitude - minimumLatitude, Number.EPSILON)
  return [...grouped.entries()].map(([district, districtFeatures]) => ({
    id: district,
    label: district,
    xPercent: (average(districtFeatures.map((item) => item.wgs84_lon)) - minimumLongitude) / longitudeRange * 100,
    yPercent: (maximumLatitude - average(districtFeatures.map((item) => item.wgs84_lat))) / latitudeRange * 100,
  }))
}

function sumExposure(rows: ProcessedHotspotExposure[]) {
  return rows.reduce((total, row) => ({
    hotspotGridCount: total.hotspotGridCount + row.hotspot_grid_count,
    hotspotAreaKm2: total.hotspotAreaKm2 + row.hotspot_area_km2,
    hotspotPopulation: total.hotspotPopulation + row.hotspot_population,
    schools: total.schools + row.hotspot_school_count,
    hospitals: total.hospitals + row.hotspot_hospital_count,
    parks: total.parks + row.hotspot_park_count,
    markets: total.markets + row.hotspot_market_count,
    squares: total.squares + row.hotspot_square_count,
    poiTotal: total.poiTotal + row.hotspot_poi_total,
  }), {
    hotspotGridCount: 0, hotspotAreaKm2: 0, hotspotPopulation: 0,
    schools: 0, hospitals: 0, parks: 0, markets: 0, squares: 0, poiTotal: 0,
  })
}

function createGrid(
  feature: ProcessedGridFeature,
  record: ProcessedGistarRecord | ProcessedLisaRecord,
  mode: HotspotAnalysisModeVM,
): HotspotGridVM {
  const source = sourceToVm(record.risk_source)
  const base: HotspotGridVM = {
    id: feature.grid_id,
    year: record.year,
    quarter: record.quarter,
    district: feature.district,
    streetName: '基础网格',
    riskValue: record.risk_value,
    zScore: 'gi_zscore' in record ? record.gi_zscore : record.lisa_zscore,
    pValue: 'gi_pvalue' in record ? record.gi_pvalue : record.lisa_pvalue,
    giCategory: 'hotspot_class' in record ? giBroadCategory(record.hotspot_class) : 'not-significant',
    lisaCategory: 'lisa_cluster' in record ? lisaBroadCategory(record.lisa_cluster) : 'not-significant',
    migrationCategory: 'hotspot_class' in record && FORMAL_HOTSPOT_CLASSES.has(record.hotspot_class)
      ? 'persistent'
      : 'stable-non-hotspot',
    exposedPopulation: feature.population_count,
    poi: {
      schools: feature.poi_school_count,
      hospitals: feature.poi_hospital_count,
      parks: feature.poi_park_count,
      markets: feature.poi_market_count,
      squares: feature.poi_square_count,
      total: feature.poi_total_count,
    },
    priorityScore: 0,
    analysisMode: mode,
    riskSource: source,
    riskSourceLabel: sourceLabel(record.risk_source),
    areaKm2: feature.area_km2,
  }
  if ('hotspot_class' in record) {
    base.giClass = record.hotspot_class as GiStarClassVM
    base.giZScore = record.gi_zscore
    base.giPValue = record.gi_pvalue
  } else {
    base.lisaCluster = record.lisa_cluster as LisaClusterCodeVM
    base.localMoranI = record.local_moran_i
    base.lisaPValue = record.lisa_pvalue
    base.lisaZScore = record.lisa_zscore
  }
  return base
}

function centroidChangeFromRows(
  current: ProcessedHotspotMigration,
  migrationRows: ProcessedHotspotMigration[],
  features: ProcessedGridFeature[],
): HotspotCentroidChangeVM | null {
  if (current.previous_year === null || current.previous_quarter === null) return null
  const previous = migrationRows.find(
    (item) => item.year === current.previous_year && item.quarter === current.previous_quarter,
  )
  if (!previous || previous.centroid_lon === null || previous.centroid_lat === null || current.centroid_lon === null || current.centroid_lat === null) return null
  const minimumLongitude = Math.min(...features.map((feature) => feature.wgs84_lon))
  const maximumLongitude = Math.max(...features.map((feature) => feature.wgs84_lon))
  const minimumLatitude = Math.min(...features.map((feature) => feature.wgs84_lat))
  const maximumLatitude = Math.max(...features.map((feature) => feature.wgs84_lat))
  const x = (longitude: number) => 5.5 + (longitude - minimumLongitude) / (maximumLongitude - minimumLongitude) * 89
  const y = (latitude: number) => 5.5 + (maximumLatitude - latitude) / (maximumLatitude - minimumLatitude) * 89
  return {
    fromLabel: `${previous.year} Q${previous.quarter}`,
    toLabel: `${current.year} Q${current.quarter}`,
    fromXPercent: x(previous.centroid_lon),
    fromYPercent: y(previous.centroid_lat),
    toXPercent: x(current.centroid_lon),
    toYPercent: y(current.centroid_lat),
    distanceKm: current.centroid_migration_distance_km ?? 0,
    semantics: '风险热点空间重心变化',
  }
}

function createMetrics(
  mode: HotspotAnalysisModeVM,
  records: Array<ProcessedGistarRecord | ProcessedLisaRecord>,
  exposure: ReturnType<typeof sumExposure>,
  migration: ProcessedHotspotMigration,
): HotspotMetricVM[] {
  if (mode === 'lisa') {
    const count = (cluster: LisaCluster) => records.filter(
      (record) => 'lisa_cluster' in record && record.lisa_cluster === cluster,
    ).length
    return [
      { id: 'lisa-hh', label: '高值—高值聚集', value: String(count('HH')), unit: '格', description: 'p_sim < 0.05', tone: 'danger', icon: 'hotspot' },
      { id: 'lisa-ll', label: '低值—低值聚集', value: String(count('LL')), unit: '格', description: 'p_sim < 0.05', tone: 'primary', icon: 'persistent' },
      { id: 'lisa-hl', label: '高值空间离群', value: String(count('HL')), unit: '格', description: '高值被低值包围', tone: 'warning', icon: 'population' },
      { id: 'lisa-lh', label: '低值空间离群', value: String(count('LH')), unit: '格', description: '低值被高值包围', tone: 'info', icon: 'poi' },
    ]
  }
  if (mode === 'migration') {
    return [
      { id: 'current-hotspots', label: '当前显著热点', value: String(exposure.hotspotGridCount), unit: '格', description: '当前筛选区域 H95 + H99', tone: 'danger', icon: 'hotspot' },
      { id: 'persistent-hotspots', label: '全市持续热点', value: String(migration.persistent_hotspot_count), unit: '格', description: '与相邻时间片连续显著', tone: 'warning', icon: 'persistent' },
      { id: 'new-hotspots', label: '全市新增热点', value: String(migration.new_hotspot_count), unit: '格', description: '相邻时间片新增显著热点', tone: 'primary', icon: 'population' },
      { id: 'disappeared-hotspots', label: '全市消失热点', value: String(migration.disappeared_hotspot_count), unit: '格', description: '相邻时间片不再显著', tone: 'info', icon: 'poi' },
    ]
  }
  const gistar = records.filter((record): record is ProcessedGistarRecord => 'hotspot_class' in record)
  return [
    { id: 'significant-hotspots', label: '显著热点网格数', value: String(gistar.filter((item) => FORMAL_HOTSPOT_CLASSES.has(item.hotspot_class)).length), unit: '格', description: '正式口径：H95 + H99', tone: 'danger', icon: 'hotspot' },
    { id: 'significant-coldspots', label: '显著冷点网格数', value: String(gistar.filter((item) => FORMAL_COLDSPOT_CLASSES.has(item.hotspot_class)).length), unit: '格', description: '正式口径：C95 + C99', tone: 'primary', icon: 'persistent' },
    { id: 'hotspot-area', label: '热点面积', value: formatNumber(exposure.hotspotAreaKm2, 1), unit: 'km²', description: '显著热点网格实际面积汇总', tone: 'warning', icon: 'population' },
    { id: 'hotspot-population', label: '热点暴露人口', value: (exposure.hotspotPopulation / 10000).toFixed(1), unit: '万人', description: '显著热点范围人口快照', tone: 'info', icon: 'poi' },
  ]
}

/**
 * 把正式热点 DTO 映射为页面 ViewModel。Gi* 与 LISA 的原始字段在这里分流，
 * 页面切换模式时不会把上一模式统计字段残留到当前详情。
 */
export function createProcessedHotspotPage(
  dataset: ProcessedHotspotDataset,
  query: HotspotQueryVM,
): HotspotPageVM {
  if (dataset.mode !== query.analysisMode) throw new Error(`热点数据模式不一致：${dataset.mode}`)
  const { year, quarter } = parseQuarterId(query.quarterId)
  const region = getRegion(dataset, query.regionId)
  const allFeatures = dataset.gridContext.features
  const features = allFeatures.filter(
    (feature) => region.districtCode === null || feature.district_code === region.districtCode,
  )
  const validGridIds = new Set(features.map((feature) => feature.grid_id))
  const featureById = new Map(features.map((feature) => [feature.grid_id, feature]))
  const records = dataset.records.filter((record) => validGridIds.has(record.grid_id))
  const expectedSource: HotspotRiskSource = year === 2026 ? 'future_outlook' : 'historical_reconstruction'
  if (records.some((record) => record.risk_source !== expectedSource)) {
    throw new Error(`${year} Q${quarter} hotspot risk_source 与年份不一致`)
  }
  const exposureRows = dataset.exposure.filter(
    (row) => row.year === year && row.quarter === quarter &&
      (region.districtCode === null || row.district_code === region.districtCode),
  )
  const exposure = sumExposure(exposureRows)
  const migration = dataset.migration.find((item) => item.year === year && item.quarter === quarter)
  if (!migration) throw new Error(`${year} Q${quarter} 缺少热点变化汇总`)
  const gridVMs = records.map((record) => {
    const feature = featureById.get(record.grid_id)
    if (!feature) throw new Error(`热点记录缺少基础网格：${record.grid_id}`)
    return createGrid(feature, record, query.analysisMode)
  })
  const legend = query.analysisMode === 'lisa' ? lisaLegend : query.analysisMode === 'migration' ? migrationLegend : giLegend
  const legendByKey = new Map(legend.map((item) => [item.key, item]))
  const categoryKey = (record: ProcessedGistarRecord | ProcessedLisaRecord) => {
    if (query.analysisMode === 'lisa' && 'lisa_cluster' in record) return record.lisa_cluster
    if (query.analysisMode === 'migration' && 'hotspot_class' in record) {
      return FORMAL_HOTSPOT_CLASSES.has(record.hotspot_class) ? 'formal-hotspot' : 'other-grid'
    }
    return 'hotspot_class' in record ? record.hotspot_class : 'NS'
  }
  const mapGrids = records.map<MockGridCellVM>((record) => {
    const feature = featureById.get(record.grid_id)!
    const key = categoryKey(record)
    const item = legendByKey.get(key)
    const tooltip = [
      { id: 'grid-id', label: '网格编号', value: feature.grid_id },
      { id: 'district', label: '所属区县', value: feature.district },
      { id: 'risk-value', label: '风险值', value: formatNumber(record.risk_value) },
      { id: 'category', label: query.analysisMode === 'lisa' ? 'LISA 类型' : 'Gi* 类型', value: item?.label ?? String(key) },
    ]
    return {
      id: feature.grid_id,
      row: feature.grid_row,
      column: feature.grid_col,
      fillColor: item?.color ?? '#dfe7e4',
      title: `${feature.grid_id} · ${item?.label ?? key}`,
      value: { label: '风险值', value: formatNumber(record.risk_value) },
      geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
      tooltip,
    }
  })
  const distribution = legend.map((item) => ({
    ...item,
    value: records.filter((record) => categoryKey(record) === item.key).length,
  }))
  const currentYearMigration = dataset.migration
    .filter((item) => item.year === year)
    .sort((first, second) => first.quarter - second.quarter)
  const currentPeriodExposure = dataset.exposure.filter((item) => item.year === year)
  const trend = currentYearMigration.map((item) => {
    const relevantExposure = currentPeriodExposure.filter(
      (row) => row.quarter === item.quarter && (region.districtCode === null || row.district_code === region.districtCode),
    )
    return {
      quarterId: `${year}-Q${item.quarter}`,
      quarter: `Q${item.quarter}`,
      significant: sumExposure(relevantExposure).hotspotGridCount,
      persistent: item.persistent_hotspot_count,
      newHotspots: item.new_hotspot_count,
    }
  })
  const allPeriodExposure = dataset.exposure.filter((row) => row.year === year && row.quarter === quarter)
  const regionRanks = (region.districtCode === null ? allPeriodExposure : exposureRows)
    .map<HotspotRegionRankVM>((row) => ({
      regionId: `district-${row.district_code}`,
      district: row.district,
      hotspotGridCount: row.hotspot_grid_count,
      hotspotPopulation: row.hotspot_population,
      poiTotal: row.hotspot_poi_total,
      hotspotAreaKm2: row.hotspot_area_km2,
    }))
    .sort((first, second) =>
      second.hotspotPopulation - first.hotspotPopulation ||
      second.hotspotGridCount - first.hotspotGridCount ||
      second.poiTotal - first.poiTotal,
    )
    .slice(0, 5)
  const exposureItems = [
    { key: 'schools' as const, label: '学校', value: exposure.schools, unit: '处', color: '#2e9c8c' },
    { key: 'hospitals' as const, label: '医院', value: exposure.hospitals, unit: '处', color: '#e8645d' },
    { key: 'parks' as const, label: '公园', value: exposure.parks, unit: '处', color: '#6eaa65' },
    { key: 'markets' as const, label: '市场', value: exposure.markets, unit: '处', color: '#e5a342' },
    { key: 'squares' as const, label: '广场', value: exposure.squares, unit: '处', color: '#7e82b8' },
    { key: 'total' as const, label: 'POI 总数', value: exposure.poiTotal, unit: '处', color: '#527ca6' },
    { key: 'population' as const, label: '暴露人口', value: exposure.hotspotPopulation, unit: '人', color: '#5d83b8' },
  ]
  const currentSourceLabel = sourceLabel(expectedSource)
  const methodDescription = query.analysisMode === 'gi-star'
    ? 'Gi* 用于识别具有统计显著性的局部高值/低值空间聚集。'
    : query.analysisMode === 'lisa'
      ? 'LISA 用于识别局部聚集类型与空间离群，不与 Gi* 比较“准确性”。'
      : '展示相邻时间片的风险热点空间重心变化，不表示蚊虫实体迁移。'
  const centroidChange = region.districtCode === null
    ? centroidChangeFromRows(migration, dataset.migration, allFeatures)
    : null

  return {
    map: {
      grids: mapGrids,
      geometry: {
        type: 'FeatureCollection',
        features: dataset.gridContext.geometry.features.filter((feature) => validGridIds.has(feature.id)),
      },
      labels: createRegionLabels(features),
      layerGroups: [{
        id: 'processed-hotspot-layers',
        label: '热点分析图层',
        layers: [
          { id: 'hotspot:grid', label: '热点统计网格', kind: 'grid', visible: true },
          { id: 'hotspot:districts', label: '区县边界', kind: 'label', visible: true },
        ],
      }],
      legend: { title: query.analysisMode === 'gi-star' ? 'Getis-Ord Gi*' : query.analysisMode === 'lisa' ? 'LISA 聚类' : '当前正式热点', mode: 'discrete', items: legend.map((item) => ({ id: item.key, label: item.label, color: item.color })) },
      status: {
        status: mapGrids.length > 0 ? 'ready' : 'empty',
        title: mapGrids.length > 0 ? '正式热点空间统计网格' : '当前区域没有基础网格',
        description: `${year} Q${quarter} · ${mapGrids.length.toLocaleString('zh-CN')} 个网格 · ${currentSourceLabel}`,
        source: 'processed',
        retryable: false,
      },
      defaultSelectedGridId: [...gridVMs]
        .sort((first, second) => {
          const firstFormal = first.giClass && FORMAL_HOTSPOT_CLASSES.has(first.giClass) ? 1 : 0
          const secondFormal = second.giClass && FORMAL_HOTSPOT_CLASSES.has(second.giClass) ? 1 : 0
          return secondFormal - firstFormal || second.riskValue - first.riskValue
        })[0]?.id ?? null,
    },
    detailById: {},
    grids: gridVMs,
    metrics: createMetrics(query.analysisMode, records, exposure, migration),
    legend,
    distribution,
    trend,
    exposure: exposureItems,
    topTen: [...gridVMs].sort((first, second) => second.riskValue - first.riskValue).slice(0, 10),
    topRegions: regionRanks,
    dataContextLabel: currentSourceLabel,
    methodDescription,
    transitionLabel: transitionLabel(migration),
    centroidChange,
    migrationSummary: {
      persistentCount: migration.persistent_hotspot_count,
      newCount: migration.new_hotspot_count,
      disappearedCount: migration.disappeared_hotspot_count,
      hotspotGridCount: migration.hotspot_grid_count,
      hotspotAreaKm2: migration.hotspot_area_km2,
      hotspotPopulation: migration.hotspot_population,
      transitionLabel: transitionLabel(migration),
    },
    generatedAt: 'processed_hotspot_v1',
    disclaimer: '当前页面展示正式空间统计结果；2022—2025 基于历史重建风险，2026 基于风险展望，不表示蚊虫实体迁移。',
  }
}
