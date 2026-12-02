import type {
  AnnualDominantDriverKey,
  MicrohabitatFeatureName,
  ProcessedMicrohabitatDataset,
} from '@/types/processedMicrohabitat'
import type {
  EnvironmentContributionVM,
  HotspotMicrohabitatComparisonItemVM,
  MicrohabitatGridVM,
  MicrohabitatPageVM,
  MicrohabitatProfileItemVM,
  MicrohabitatQueryVM,
} from '@/types/viewModels/microhabitat'
import type { MapLabelVM, MockGridCellVM } from '@/types/viewModels/map'
import type { ProcessedGridFeature } from '@/types/processedRisk'

export const microhabitatFeatureOrder: readonly MicrohabitatFeatureName[] = [
  'ground_impervious', 'ground_permeable', 'infrastructure_light', 'shelters',
  'structure_general', 'structure_high_risk', 'vegetation_high', 'vegetation_low',
  'waste_containers', 'water_accumulated', 'water_artificial', 'water_natural',
]

const featureLabels: Record<string, string> = {
  temperature: '温度', relative_humidity: '相对湿度', precipitation: '降水', fvc: '植被覆盖度',
  population_density_km2: '人口密度', ground_impervious: '不透水地面',
  ground_permeable: '透水地面', infrastructure_light: '轻型基础设施', shelters: '遮蔽物',
  structure_general: '一般建筑结构', structure_high_risk: '高风险建筑结构',
  vegetation_high: '高大植被', vegetation_low: '低矮植被', waste_containers: '垃圾容器',
  water_accumulated: '积水', water_artificial: '人工水体', water_natural: '自然水体',
  temperature_squared: '温度²', relative_humidity_squared: '相对湿度²',
  precipitation_squared: '降水²', fvc_squared: '植被覆盖度²',
  temperature_x_relative_humidity: '温度×相对湿度',
  temperature_x_precipitation: '温度×降水',
}

const groupLabels: Record<string, string> = {
  climate: '气象与植被', population: '人口', microhabitat: '街景微生境',
}

const profileColors = [
  '#4b7772', '#77a99d', '#b39a63', '#8b7d9c', '#668d83', '#c57866',
  '#438d6d', '#7aad72', '#a47a68', '#549bb0', '#668fb0', '#497b9e',
]

export const annualDominantDriverDefinitions: ReadonlyArray<{
  key: AnnualDominantDriverKey
  label: string
  color: string
}> = [
  { key: 'temperature_precipitation', label: '温度×降水量', color: '#ef4444' },
  { key: 'population_density', label: '人口密度', color: '#4d8cc4' },
  { key: 'infrastructure_light', label: '轻型基础设施', color: '#68b66b' },
  { key: 'structure_general', label: '一般建筑结构', color: '#9553a6' },
  { key: 'vegetation_cover', label: '植被覆盖度', color: '#ff8a24' },
  { key: 'permeable_ground', label: '透水地面', color: '#a85d2b' },
]

const annualDominantDriverByKey = new Map(
  annualDominantDriverDefinitions.map((definition) => [definition.key, definition]),
)

const quarterDominantFeatureDefinitions: ReadonlyArray<{
  key: string
  label: string
  color: string
}> = [
  { key: 'fvc', label: '植被覆盖度', color: '#3f7f6e' },
  { key: 'ground_impervious', label: '不透水地面', color: '#b65e4a' },
  { key: 'ground_permeable', label: '透水地面', color: '#b08a4c' },
  { key: 'infrastructure_light', label: '轻型基础设施', color: '#5c9c70' },
  { key: 'population_density_km2', label: '人口密度', color: '#4d8cc4' },
  { key: 'relative_humidity_squared', label: '相对湿度²', color: '#7a6fb3' },
  { key: 'shelters', label: '遮蔽物', color: '#8b7d9c' },
  { key: 'structure_general', label: '一般建筑结构', color: '#9553a6' },
  { key: 'structure_high_risk', label: '高风险建筑结构', color: '#c57866' },
  { key: 'temperature_squared', label: '温度²', color: '#d25b52' },
  { key: 'temperature_x_precipitation', label: '温度×降水', color: '#ef4444' },
  { key: 'vegetation_high', label: '高大植被', color: '#76ad6e' },
  { key: 'vegetation_low', label: '低矮植被', color: '#a0c876' },
  { key: 'waste_containers', label: '垃圾容器', color: '#549bb0' },
  { key: 'water_accumulated', label: '积水', color: '#668fb0' },
  { key: 'water_artificial', label: '人工水体', color: '#497b9e' },
  { key: 'water_natural', label: '自然水体', color: '#3f6e7d' },
]

const quarterDominantFeatureByKey = new Map(
  quarterDominantFeatureDefinitions.map((definition) => [definition.key, definition]),
)

export function getEnvironmentFeatureLabel(featureName: string) {
  return featureLabels[featureName] ?? featureName
}

function average(values: number[]) {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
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

function profileItems(profile: ProcessedMicrohabitatDataset['profiles'][number]): MicrohabitatProfileItemVM[] {
  return microhabitatFeatureOrder.map((key, index) => ({
    key,
    label: getEnvironmentFeatureLabel(key),
    value: profile[key],
    color: profileColors[index] ?? '#4b7772',
    unit: '%',
  }))
}

function contribution(
  item: ProcessedMicrohabitatDataset['localAttribution'][number],
): EnvironmentContributionVM {
  return {
    featureName: item.feature_name,
    label: getEnvironmentFeatureLabel(item.feature_name),
    group: item.feature_group,
    groupLabel: groupLabels[item.feature_group] ?? item.feature_group,
    featureValue: item.feature_value,
    shapValue: item.shap_value,
    strength: Math.abs(item.shap_value),
    direction: item.shap_value >= 0 ? 'positive' : 'negative',
  }
}

/**
 * 将正式环境归因 DTO 组合为页面 VM。默认地图使用当前季度 SHAP 的主导贡献特征，
 * 全年 Rmax 主导驱动因素作为独立地图口径；两者不能互相覆盖。
 */
export function createProcessedMicrohabitatPage(
  dataset: ProcessedMicrohabitatDataset,
  query: MicrohabitatQueryVM,
): MicrohabitatPageVM {
  const region = dataset.gridContext.manifest.regions.find((item) => item.id === query.regionId)
  if (!region) throw new Error(`processed 数据中不存在区域：${query.regionId}`)
  const features = dataset.gridContext.features.filter(
    (feature) => region.districtCode === null || feature.district_code === region.districtCode,
  )
  const validGridIds = new Set(features.map((feature) => feature.grid_id))
  const localByGrid = new Map<string, ProcessedMicrohabitatDataset['localAttribution']>()
  dataset.localAttribution.forEach((item) => {
    if (!validGridIds.has(item.grid_id)) return
    localByGrid.set(item.grid_id, [...(localByGrid.get(item.grid_id) ?? []), item])
  })
  const profileByGrid = new Map(dataset.profiles.map((item) => [item.grid_id, item]))
  const districtSummary = new Map(
    dataset.districtSummary.map((item) => [`${item.district}:${item.feature_name}`, item]),
  )

  const grids = features.map<MicrohabitatGridVM>((feature) => {
    const localRows = localByGrid.get(feature.grid_id) ?? []
    const profile = profileByGrid.get(feature.grid_id)
    if (!profile) throw new Error(`环境归因网格缺少 12 类微生境画像：${feature.grid_id}`)
    const localAttribution = localRows.map(contribution).sort(
      (first, second) => second.strength - first.strength,
    )
    const positive = localAttribution.find((item) => item.direction === 'positive')
    const negative = localAttribution.find((item) => item.direction === 'negative')
    return {
      id: feature.grid_id,
      district: feature.district,
      localAttribution,
      profile: profileItems(profile),
      districtComparison: microhabitatFeatureOrder.map((key) => {
        const summary = districtSummary.get(`${feature.district}:${key}`)
        if (!summary) throw new Error(`缺少 ${feature.district} ${key} 区县汇总`)
        return {
          key,
          label: getEnvironmentFeatureLabel(key),
          gridValue: profile[key],
          districtMean: summary.mean,
          difference: profile[key] - summary.mean,
          unit: '%',
        }
      }),
      isOutOfTrainingDomain: localRows.some((item) => item.is_out_of_training_domain),
      environmentModelPrediction: localRows[0]?.environment_model_prediction ?? null,
      explanationText: `当前网格贡献强度最高的正向项为${positive?.label ?? '无'}，负向项为${negative?.label ?? '无'}。正负仅表示相对于模型 baseline 在 log-link 尺度上的方向，不代表因果关系。`,
    }
  })
  const gridById = new Map(grids.map((grid) => [grid.id, grid]))
  const quarterDominantFeatureKeys = new Set(
    grids.map((grid) => grid.localAttribution[0]?.featureName).filter((key): key is string => Boolean(key)),
  )
  const quarterLegendDefinitions = [...quarterDominantFeatureKeys].map((key) => (
    quarterDominantFeatureByKey.get(key) ?? {
      key,
      label: getEnvironmentFeatureLabel(key),
      color: '#7d958d',
    }
  ))
  const quarterMapGrids = features.map<MockGridCellVM>((feature) => {
    const grid = gridById.get(feature.grid_id)!
    const strongest = grid.localAttribution[0]
    const definition = strongest ? quarterDominantFeatureByKey.get(strongest.featureName) : undefined
    return {
      id: feature.grid_id,
      row: feature.grid_row,
      column: feature.grid_col,
      fillColor: definition?.color ?? '#7d958d',
      title: `${feature.grid_id} · ${feature.district}`,
      value: { label: '主导贡献特征', value: strongest?.label ?? '暂无' },
      geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
      tooltip: [
        { id: 'grid-id', label: '网格编号', value: feature.grid_id },
        { id: 'district', label: '所属区县', value: feature.district },
        { id: 'dominant-feature', label: '主导贡献特征', value: strongest?.label ?? '暂无' },
      ],
    }
  })
  const annualDominantDrivers = dataset.annualDominantDrivers ?? []
  const annualDriverByGrid = new Map(
    annualDominantDrivers
      .filter((item) => validGridIds.has(item.grid_id))
      .map((item) => [item.grid_id, item]),
  )
  const annualMapFeatures = features.filter((feature) => annualDriverByGrid.has(feature.grid_id))
  const annualMapGrids = annualMapFeatures.map<MockGridCellVM>((feature) => {
    const annualDriver = annualDriverByGrid.get(feature.grid_id)!
    const definition = annualDominantDriverByKey.get(annualDriver.driver)
    const label = definition?.label ?? annualDriver.driver
    return {
      id: feature.grid_id,
      row: feature.grid_row,
      column: feature.grid_col,
      fillColor: definition?.color ?? '#c8ddd7',
      title: `${feature.grid_id} · ${feature.district}`,
      value: { label: '主导驱动因素', value: label },
      geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
      tooltip: [
        { id: 'grid-id', label: '网格编号', value: feature.grid_id },
        { id: 'district', label: '所属区县', value: feature.district },
        { id: 'dominant-driver', label: '主导驱动因素', value: label },
      ],
    }
  })
  const quarterDefaultSelectedGridId = [...grids].sort(
    (first, second) => (second.localAttribution[0]?.strength ?? 0) - (first.localAttribution[0]?.strength ?? 0),
  )[0]?.id ?? null
  const annualDefaultSelectedGridId = [...annualMapFeatures].sort(
    (first, second) => Math.abs(annualDriverByGrid.get(second.grid_id)?.shap_value ?? 0)
      - Math.abs(annualDriverByGrid.get(first.grid_id)?.shap_value ?? 0),
  )[0]?.grid_id ?? null
  const quarterMap = {
    grids: quarterMapGrids,
    geometry: {
      type: 'FeatureCollection' as const,
      features: dataset.gridContext.geometry.features.filter((item) => validGridIds.has(item.id)),
    },
    labels: createRegionLabels(features),
    layerGroups: [{
      id: 'processed-microhabitat-layers',
      label: '主导贡献特征图层',
      layers: [
        { id: 'microhabitat:grid', label: '主导贡献特征网格', kind: 'grid' as const, visible: true },
        { id: 'microhabitat:label', label: '区县标注', kind: 'label' as const, visible: true },
      ],
    }],
    legend: {
      title: '主导贡献特征', mode: 'discrete' as const,
      items: quarterLegendDefinitions.map((definition) => ({
        id: definition.key,
        label: definition.label,
        color: definition.color,
      })),
    },
    status: {
      status: quarterMapGrids.length > 0 ? 'ready' as const : 'empty' as const,
      title: quarterMapGrids.length > 0 ? '正式季度主导贡献特征网格' : '当前区域没有基础网格',
      description: `Q${query.attributionQuarter} · ${quarterMapGrids.length.toLocaleString('zh-CN')} 个季度归因网格`,
      source: 'processed' as const, retryable: false,
    },
    defaultSelectedGridId: quarterDefaultSelectedGridId,
  }
  const annualMap = {
    grids: annualMapGrids,
    geometry: {
      type: 'FeatureCollection' as const,
      features: dataset.gridContext.geometry.features.filter((item) => annualDriverByGrid.has(item.id)),
    },
    labels: createRegionLabels(features),
    layerGroups: [{
      id: 'processed-microhabitat-annual-layers',
      label: '全年主导驱动因素图层',
      layers: [
        { id: 'microhabitat:grid', label: '主导驱动因素网格', kind: 'grid' as const, visible: true },
        { id: 'microhabitat:label', label: '区县标注', kind: 'label' as const, visible: true },
      ],
    }],
    legend: {
      title: '主导驱动因素', mode: 'discrete' as const,
      items: annualDominantDriverDefinitions.map((definition) => ({
        id: definition.key,
        label: definition.label,
        color: definition.color,
      })),
    },
    status: {
      status: annualMapGrids.length > 0 ? 'ready' as const : 'empty' as const,
      title: annualMapGrids.length > 0 ? '正式全年主导驱动因素监测网格' : '当前区域没有全年监测分类网格',
      description: `Rmax（全年） · ${annualMapGrids.length.toLocaleString('zh-CN')} 个原始监测网格`,
      source: 'processed' as const, retryable: false,
    },
    defaultSelectedGridId: annualDefaultSelectedGridId,
  }
  const globalAttribution = dataset.globalAttribution
    .map<EnvironmentContributionVM>((item) => ({
      featureName: item.feature_name,
      label: getEnvironmentFeatureLabel(item.feature_name),
      group: item.feature_group,
      groupLabel: groupLabels[item.feature_group] ?? item.feature_group,
      shapValue: item.mean_shap,
      strength: item.mean_abs_shap,
      direction: item.mean_shap >= 0 ? 'positive' : 'negative',
      rank: item.rank,
      normalizedImportance: item.normalized_importance,
    }))
    .sort((first, second) => (first.rank ?? 999) - (second.rank ?? 999) || second.strength - first.strength)
    .slice(0, 10)
  const hotspotComparison = dataset.hotspotComparison.map<HotspotMicrohabitatComparisonItemVM>((item) => ({
    key: item.feature_name,
    label: getEnvironmentFeatureLabel(item.feature_name),
    hotspotMean: item.hotspot_mean,
    nonHotspotMean: item.non_hotspot_mean,
    difference: item.difference,
    unit: '百分点',
  }))
  const metadata = dataset.metadata.find((item) => item.quarter === query.attributionQuarter)
  const hasAttribution = Boolean(metadata && metadata.output_scale === 'log_link')
  if (!hasAttribution && query.year !== 2026) {
    throw new Error(`Q${query.attributionQuarter} 环境归因 metadata 缺失或尺度不正确`)
  }

  return {
    map: quarterMap,
    annualMap,
    grids,
    globalAttribution,
    hotspotComparison,
    hotspotComparisonPeriod: `${query.hotspotYear} Q${query.hotspotQuarter}`,
    hotspotYears: dataset.manifest.hotspotYears,
    attributionQuarter: query.attributionQuarter,
    attributionContext: hasAttribution
      ? `基于2022—2025年真实监测数据跨年份汇总建立的 Q${query.attributionQuarter} 环境归因模型`
      : '2026 风险展望仅展示静态微生境背景，不提供模型解释',
    methodBoundary: hasAttribution
      ? 'SHAP 绝对值表示贡献强度，正负号表示相对于 baseline 在 log-link 尺度上的贡献方向；结果描述环境模型关联，不代表因果关系。'
      : '2026 风险展望不包含环境模型解释，仅展示静态微生境背景。',
    generatedAt: metadata?.model_version ?? 'future_outlook_static_background',
    disclaimer: hasAttribution
      ? 'M4 仅提供 Q1—Q4 历史环境归因与 2022—2025 历史热点微生境比较，不包含 2026。'
      : '2026 风险展望不包含环境模型解释，仅展示静态微生境背景。',
  }
}
