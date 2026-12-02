import {
  RISK_CLASSIFICATION_VERSION,
  classifyRiskScore,
} from '@/config/riskClassification'
import { riskLevelPresentation } from '@/config/mapPresentation'
import type {
  ProcessedGridFeature,
  ProcessedRiskDataset,
  ProcessedRiskReconstruction,
  ProcessedRiskObservation,
  ProcessedRiskOutlook,
} from '@/types/processedRisk'
import type { QuarterNumber } from '@/types/viewModels/common'
import type {
  GridDetailVM,
  MapLabelVM,
  MapLegendVM,
  MockGridCellVM,
  RiskLevelVM,
} from '@/types/viewModels/map'
import type {
  RiskForecastPageVM,
  RiskDataModeVM,
  RiskForecastQueryVM,
  RiskMetricVM,
  RiskTrendPointVM,
} from '@/types/viewModels/riskForecast'

export const NO_OBSERVATION_COLOR = '#d7e0dd'

function formatNumber(value: number | null | undefined, digits = 2) {
  return value === null || value === undefined || !Number.isFinite(value)
    ? '—'
    : value.toFixed(digits)
}

function average(values: number[]) {
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length
}

function parseQuarterId(quarterId: string): { year: number; quarter: QuarterNumber } {
  const match = /^(\d{4})-Q([1-4])$/.exec(quarterId)
  if (!match) throw new Error(`季度标识格式不正确：${quarterId}`)
  return { year: Number(match[1]), quarter: Number(match[2]) as QuarterNumber }
}

function getRegion(dataset: ProcessedRiskDataset, regionId: string) {
  const region = dataset.manifest.regions.find((item) => item.id === regionId)
  if (!region) throw new Error(`processed 数据中不存在区域：${regionId}`)
  return region
}

function verifyObservation(observation: ProcessedRiskObservation) {
  if (observation.classification_version !== RISK_CLASSIFICATION_VERSION) {
    throw new Error(
      `${observation.grid_id} 的 classification_version 不是 ${RISK_CLASSIFICATION_VERSION}`,
    )
  }
  const expectedLevel = classifyRiskScore(observation.risk_score_max)
  if (observation.risk_level_code !== expectedLevel) {
    throw new Error(`${observation.grid_id} 的风险等级与统一边界不一致`)
  }
  return expectedLevel
}

function verifyReconstruction(reconstruction: ProcessedRiskReconstruction) {
  if (reconstruction.classification_version !== RISK_CLASSIFICATION_VERSION) {
    throw new Error(
      `${reconstruction.grid_id} 的 classification_version 不是 ${RISK_CLASSIFICATION_VERSION}`,
    )
  }
  if (reconstruction.risk_source !== 'historical_reconstruction') {
    throw new Error(`${reconstruction.grid_id} 的历史重建 risk_source 不正确`)
  }
  if (reconstruction.reconstruction_version !== 'monitoring_constrained_reconstruction_v1') {
    throw new Error(`${reconstruction.grid_id} 的历史重建版本不正确`)
  }
  const expectedLevel = classifyRiskScore(reconstruction.risk_score_reconstructed)
  if (reconstruction.risk_level_code !== expectedLevel) {
    throw new Error(`${reconstruction.grid_id} 的风险等级与统一边界不一致`)
  }
  return expectedLevel
}

function verifyOutlook(outlook: ProcessedRiskOutlook) {
  if (outlook.classification_version !== RISK_CLASSIFICATION_VERSION) {
    throw new Error(
      `${outlook.grid_id} 的 classification_version 不是 ${RISK_CLASSIFICATION_VERSION}`,
    )
  }
  if (outlook.risk_source !== 'future_outlook') {
    throw new Error(`${outlook.grid_id} 的 2026 风险展望 risk_source 不正确`)
  }
  if (outlook.model_version !== 'future_historical_median_v1') {
    throw new Error(`${outlook.grid_id} 的 2026 风险展望 model_version 不正确`)
  }
  const expectedLevel = classifyRiskScore(outlook.risk_score_outlook)
  if (outlook.risk_level_code !== expectedLevel) {
    throw new Error(`${outlook.grid_id} 的风险等级与统一边界不一致`)
  }
  return expectedLevel
}

function getRiskTone(level: RiskLevelVM) {
  if (level === 1) return 'success' as const
  if (level === 2) return 'warning' as const
  if (level === 3) return 'primary' as const
  return 'danger' as const
}

function continuousRiskColor(value: number, minimum: number, maximum: number) {
  const ratio = maximum <= minimum ? 0.5 : (value - minimum) / (maximum - minimum)
  const hue = Math.round(164 - Math.min(1, Math.max(0, ratio)) * 158)
  return `hsl(${hue} 64% 60%)`
}

function createLegend(
  displayMode: RiskForecastQueryVM['displayMode'],
  values: number[],
  dataMode: RiskDataModeVM,
): MapLegendVM {
  const isMonitoring = dataMode === 'monitoring'
  if (displayMode === 'rmax') {
    return {
      title: isMonitoring
        ? '网格观测 Rmax'
        : dataMode === 'historical-reconstruction'
          ? '历史重建 Rmax'
          : '2026风险展望 Rmax',
      mode: 'continuous',
      items: isMonitoring
        ? [{ id: 'no-observation', label: '暂无监测结果', color: NO_OBSERVATION_COLOR }]
        : [],
      minimumLabel: formatNumber(values.length > 0 ? Math.min(...values) : null, 2),
      maximumLabel: formatNumber(values.length > 0 ? Math.max(...values) : null, 2),
      gradient: 'linear-gradient(90deg, #63b8a5, #e1c758, #e99b47, #ec625a)',
    }
  }

  return {
    title: `风险等级 · ${RISK_CLASSIFICATION_VERSION}`,
    mode: 'discrete',
    items: [
      ...([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
        id: `risk-${level}`,
        label: riskLevelPresentation[level].label,
        color: riskLevelPresentation[level].color,
        valueLabel: riskLevelPresentation[level].rmaxLegendLabel,
      })),
      ...(isMonitoring
        ? [{ id: 'no-observation', label: '暂无监测结果', color: NO_OBSERVATION_COLOR }]
        : []),
    ],
  }
}

function createRegionLabels(features: ProcessedGridFeature[]): MapLabelVM[] {
  const grouped = new Map<string, ProcessedGridFeature[]>()
  features.forEach((feature) => {
    const districtFeatures = grouped.get(feature.district) ?? []
    districtFeatures.push(feature)
    grouped.set(feature.district, districtFeatures)
  })
  const longitudes = features.map((feature) => feature.wgs84_lon)
  const latitudes = features.map((feature) => feature.wgs84_lat)
  const minimumLongitude = Math.min(...longitudes)
  const maximumLongitude = Math.max(...longitudes)
  const minimumLatitude = Math.min(...latitudes)
  const maximumLatitude = Math.max(...latitudes)
  const longitudeRange = Math.max(maximumLongitude - minimumLongitude, Number.EPSILON)
  const latitudeRange = Math.max(maximumLatitude - minimumLatitude, Number.EPSILON)

  return [...grouped.entries()].map(([district, districtFeatures]) => ({
    id: district,
    label: district,
    xPercent:
      ((average(districtFeatures.map((feature) => feature.wgs84_lon)) ?? minimumLongitude) -
        minimumLongitude) /
      longitudeRange * 100,
    yPercent:
      (maximumLatitude -
        (average(districtFeatures.map((feature) => feature.wgs84_lat)) ?? minimumLatitude)) /
      latitudeRange * 100,
  }))
}

function createMetrics(
  observations: ProcessedRiskObservation[],
  studyGridCount: number,
): RiskMetricVM[] {
  const values = observations.map((observation) => observation.risk_score_max)
  const highRiskCount = observations.filter(
    (observation) => verifyObservation(observation) === 4,
  ).length

  return [
    {
      id: 'average-rmax',
      label: '平均观测 Rmax',
      value: formatNumber(average(values)),
      description: '仅统计当前范围有效监测网格',
      tone: 'primary',
      icon: 'average',
    },
    {
      id: 'maximum-rmax',
      label: '最高观测 Rmax',
      value: formatNumber(values.length > 0 ? Math.max(...values) : null),
      description: '不使用无监测网格补零',
      tone: 'warning',
      icon: 'maximum',
    },
    {
      id: 'high-risk-grids',
      label: '高度风险网格',
      value: String(highRiskCount),
      unit: '个',
      description: 'Ⅳ 高度风险（Rmax > 3）',
      tone: 'danger',
      icon: 'high-risk',
    },
    {
      id: 'observed-grids',
      label: '有效监测网格',
      value: String(observations.length),
      unit: '个',
      description: `当前范围基础网格 ${studyGridCount.toLocaleString('zh-CN')} 个`,
      tone: 'primary',
      icon: 'monitoring',
    },
  ]
}

function createReconstructionMetrics(
  reconstructions: ProcessedRiskReconstruction[],
  studyGridCount: number,
): RiskMetricVM[] {
  const values = reconstructions.map((item) => item.risk_score_reconstructed)
  const attentionCount = values.filter((value) => value > 1).length
  return [
    {
      id: 'reconstructed-grids',
      label: '当前区域网格总数',
      value: String(reconstructions.length),
      unit: '个',
      description: `基础网格 ${studyGridCount.toLocaleString('zh-CN')} 个，均有重建结果`,
      tone: 'primary',
      icon: 'monitoring',
    },
    {
      id: 'average-rmax',
      label: '平均重建 Rmax',
      value: formatNumber(average(values)),
      description: '统计当前范围全部历史重建网格',
      tone: 'primary',
      icon: 'average',
    },
    {
      id: 'maximum-rmax',
      label: '最高重建 Rmax',
      value: formatNumber(values.length > 0 ? Math.max(...values) : null),
      description: '监测值优先，未监测网格由空间推演补齐',
      tone: 'warning',
      icon: 'maximum',
    },
    {
      id: 'attention-grids',
      label: '需关注网格',
      value: String(attentionCount),
      unit: '个',
      description: 'Rmax > 1',
      tone: 'danger',
      icon: 'high-risk',
    },
  ]
}

function createOutlookMetrics(
  outlooks: ProcessedRiskOutlook[],
  studyGridCount: number,
): RiskMetricVM[] {
  const values = outlooks.map((item) => item.risk_score_outlook)
  const attentionCount = values.filter((value) => value > 1).length
  return [
    {
      id: 'outlook-grids',
      label: '当前区域展望网格数',
      value: String(outlooks.length),
      unit: '个',
      description: `基础网格 ${studyGridCount.toLocaleString('zh-CN')} 个，均有展望结果`,
      tone: 'primary',
      icon: 'monitoring',
    },
    {
      id: 'average-rmax',
      label: '平均展望 Rmax',
      value: formatNumber(average(values)),
      description: '统计当前范围全部 2026风险展望网格',
      tone: 'primary',
      icon: 'average',
    },
    {
      id: 'maximum-rmax',
      label: '最高展望 Rmax',
      value: formatNumber(values.length > 0 ? Math.max(...values) : null),
      description: '同网格同季度 2022—2025 历史重建中位数',
      tone: 'warning',
      icon: 'maximum',
    },
    {
      id: 'attention-grids',
      label: '需关注网格',
      value: String(attentionCount),
      unit: '个',
      description: 'Rmax > 1',
      tone: 'danger',
      icon: 'high-risk',
    },
  ]
}

function createTrend(
  dataset: Extract<ProcessedRiskDataset, { mode: 'monitoring' }>,
  validGridIds: ReadonlySet<string>,
): RiskTrendPointVM[] {
  return ([1, 2, 3, 4] as QuarterNumber[]).map((quarter) => {
    const observations = dataset.yearObservations[quarter].filter((observation) =>
      validGridIds.has(observation.grid_id),
    )
    const value = average(observations.map((observation) => observation.risk_score_max))
    return {
      quarterId: `Q${quarter}`,
      quarter: `Q${quarter}`,
      label: `Q${quarter}`,
      value: value === null ? null : Number(value.toFixed(3)),
      forecast: false,
    }
  })
}

function createReconstructionTrend(
  dataset: Extract<ProcessedRiskDataset, { mode: 'historical-reconstruction' }>,
  validGridIds: ReadonlySet<string>,
): RiskTrendPointVM[] {
  return ([1, 2, 3, 4] as QuarterNumber[]).map((quarter) => {
    const reconstructions = dataset.yearReconstructions[quarter].filter((item) =>
      validGridIds.has(item.grid_id),
    )
    const value = average(reconstructions.map((item) => item.risk_score_reconstructed))
    return {
      quarterId: `Q${quarter}`,
      quarter: `Q${quarter}`,
      label: `Q${quarter}`,
      value: value === null ? null : Number(value.toFixed(3)),
      forecast: false,
    }
  })
}

function createOutlookTrend(
  dataset: Extract<ProcessedRiskDataset, { mode: 'future-outlook' }>,
  validGridIds: ReadonlySet<string>,
): RiskTrendPointVM[] {
  return ([1, 2, 3, 4] as QuarterNumber[]).map((quarter) => {
    const outlooks = dataset.yearOutlooks[quarter].filter((item) =>
      validGridIds.has(item.grid_id),
    )
    const value = average(outlooks.map((item) => item.risk_score_outlook))
    return {
      quarterId: `Q${quarter}`,
      quarter: `Q${quarter}`,
      label: `Q${quarter}`,
      value: value === null ? null : Number(value.toFixed(3)),
      forecast: true,
    }
  })
}

/** 把正式 processed DTO 转成风险页 ViewModel；页面不接触 CSV 字段。 */
export function createProcessedRiskForecastPage(
  dataset: ProcessedRiskDataset,
  query: RiskForecastQueryVM,
): RiskForecastPageVM {
  const requestedMode = query.dataMode ?? 'monitoring'
  if (dataset.mode !== requestedMode) {
    throw new Error(`风险数据模式不一致：请求 ${requestedMode}，实际 ${dataset.mode}`)
  }
  const { year, quarter } = parseQuarterId(query.quarterId)
  const region = getRegion(dataset, query.regionId)
  const features = dataset.features.filter(
    (feature) => region.districtCode === null || feature.district_code === region.districtCode,
  )
  const validGridIds = new Set(features.map((feature) => feature.grid_id))
  const displayMode = query.displayMode ?? 'risk-level'

  if (dataset.mode === 'historical-reconstruction') {
    const reconstructions = dataset.reconstructions.filter((item) =>
      validGridIds.has(item.grid_id),
    )
    const reconstructionByGridId = new Map(
      reconstructions.map((item) => [item.grid_id, item]),
    )
    const reconstructedValues = reconstructions.map((item) => item.risk_score_reconstructed)
    const minimumRmax = reconstructedValues.length > 0 ? Math.min(...reconstructedValues) : 0
    const maximumRmax = reconstructedValues.length > 0 ? Math.max(...reconstructedValues) : 0
    const grids = features.map<MockGridCellVM>((feature) => {
      const reconstruction = reconstructionByGridId.get(feature.grid_id)
      if (!reconstruction) {
        throw new Error(`${year} Q${quarter} 历史重建缺少基础网格 ${feature.grid_id}`)
      }
      const riskLevel = verifyReconstruction(reconstruction)
      return {
        id: feature.grid_id,
        row: feature.grid_row,
        column: feature.grid_col,
        fillColor: displayMode === 'risk-level'
          ? riskLevelPresentation[riskLevel].color
          : continuousRiskColor(reconstruction.risk_score_reconstructed, minimumRmax, maximumRmax),
        riskLevel,
        title: `${feature.grid_id} · 历史重建 Rmax ${formatNumber(reconstruction.risk_score_reconstructed)}`,
        value: { label: '历史重建 Rmax', value: formatNumber(reconstruction.risk_score_reconstructed) },
        geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
        tooltip: [
          { id: 'grid-id', label: '网格编号', value: feature.grid_id },
          { id: 'district', label: '所属区县', value: feature.district },
          {
            id: 'rmax',
            label: '历史重建 Rmax',
            value: formatNumber(reconstruction.risk_score_reconstructed),
          },
          { id: 'risk-level', label: '风险等级', value: riskLevelPresentation[riskLevel].label },
        ],
      }
    })
    const distribution = ([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
      level,
      label: riskLevelPresentation[level].label,
      color: riskLevelPresentation[level].color,
      value: reconstructions.filter((item) => verifyReconstruction(item) === level).length,
    }))
    const topRegions = [...reconstructions]
      .sort((first, second) => second.risk_score_reconstructed - first.risk_score_reconstructed)
      .slice(0, 5)
      .map((item, index) => ({
        rank: index + 1,
        name: item.grid_id,
        averageRmax: item.risk_score_reconstructed,
        highRiskGrids: 0,
        metaLabel: item.value_source === 'observed' ? '实际监测' : '模型补齐',
      }))

    return {
      map: {
        grids,
        geometry: {
          type: 'FeatureCollection',
          features: dataset.geometry.features.filter((feature) => validGridIds.has(feature.id)),
        },
        labels: createRegionLabels(features),
        layerGroups: [
          {
            id: 'processed-risk-layers',
            label: '历史重建图层',
            layers: [
              { id: 'risk:grid', label: '基础网格与历史重建风险', kind: 'grid', visible: true },
              { id: 'risk:label', label: '区县标注', kind: 'label', visible: true },
            ],
          },
        ],
        legend: createLegend(displayMode, reconstructedValues, dataset.mode),
        status: {
          status: features.length > 0 ? 'ready' : 'empty',
          title: features.length > 0 ? '历史风险重建网格' : '当前区域没有基础网格',
          description: `${year} Q${quarter} · ${reconstructions.length} 个历史重建网格`,
          source: 'processed',
          retryable: false,
        },
        defaultSelectedGridId: [...reconstructions]
          .sort((first, second) => second.risk_score_reconstructed - first.risk_score_reconstructed)[0]?.grid_id ??
          features[0]?.grid_id ??
          null,
      },
      regionOptions: dataset.manifest.regions.map(({ id, label }) => ({ id, label })),
      metrics: createReconstructionMetrics(reconstructions, features.length),
      distribution,
      trend: createReconstructionTrend(dataset, validGridIds),
      topRegions,
      topListTitle: '高风险重建网格 Top 5',
      topListSubtitle: '按当前筛选范围历史重建 Rmax 排序',
      dataContextLabel: '历史风险重建结果',
      generatedAt: dataset.manifest.reconstructionVersion,
      disclaimer:
        '历史重建优先采用真实监测 Rmax，未监测网格由 GLM + GES-SC 空间推演结果补齐。',
    }
  }

  if (dataset.mode === 'future-outlook') {
    const outlooks = dataset.outlooks.filter((item) =>
      validGridIds.has(item.grid_id),
    )
    const outlookByGridId = new Map(
      outlooks.map((item) => [item.grid_id, item]),
    )
    const outlookValues = outlooks.map((item) => item.risk_score_outlook)
    const minimumRmax = outlookValues.length > 0 ? Math.min(...outlookValues) : 0
    const maximumRmax = outlookValues.length > 0 ? Math.max(...outlookValues) : 0
    const grids = features.map<MockGridCellVM>((feature) => {
      const outlook = outlookByGridId.get(feature.grid_id)
      if (!outlook) throw new Error(`2026 Q${quarter} 风险展望缺少基础网格 ${feature.grid_id}`)
      const riskLevel = verifyOutlook(outlook)
      return {
        id: feature.grid_id,
        row: feature.grid_row,
        column: feature.grid_col,
        fillColor: displayMode === 'risk-level'
          ? riskLevelPresentation[riskLevel].color
          : continuousRiskColor(outlook.risk_score_outlook, minimumRmax, maximumRmax),
        riskLevel,
        title: `${feature.grid_id} · 展望 Rmax ${formatNumber(outlook.risk_score_outlook)}`,
        value: { label: '展望 Rmax', value: formatNumber(outlook.risk_score_outlook) },
        geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
        tooltip: [
          { id: 'grid-id', label: '网格编号', value: feature.grid_id },
          { id: 'district', label: '所属区县', value: feature.district },
          { id: 'rmax', label: '2026风险展望 Rmax', value: formatNumber(outlook.risk_score_outlook) },
          { id: 'risk-level', label: '风险等级', value: riskLevelPresentation[riskLevel].label },
        ],
      }
    })
    const distribution = ([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
      level,
      label: riskLevelPresentation[level].label,
      color: riskLevelPresentation[level].color,
      value: outlooks.filter((item) => verifyOutlook(item) === level).length,
    }))
    const topRegions = [...outlooks]
      .sort((first, second) => second.risk_score_outlook - first.risk_score_outlook)
      .slice(0, 5)
      .map((item, index) => ({
        rank: index + 1,
        name: item.grid_id,
        averageRmax: item.risk_score_outlook,
        highRiskGrids: 0,
        metaLabel: '2026风险展望',
      }))

    return {
      map: {
        grids,
        geometry: {
          type: 'FeatureCollection',
          features: dataset.geometry.features.filter((feature) => validGridIds.has(feature.id)),
        },
        labels: createRegionLabels(features),
        layerGroups: [
          {
            id: 'processed-risk-layers',
            label: '2026风险展望图层',
            layers: [
              { id: 'risk:grid', label: '基础网格与 2026风险展望', kind: 'grid', visible: true },
              { id: 'risk:label', label: '区县标注', kind: 'label', visible: true },
            ],
          },
        ],
        legend: createLegend(displayMode, outlookValues, dataset.mode),
        status: {
          status: features.length > 0 ? 'ready' : 'empty',
          title: features.length > 0 ? '2026风险展望网格' : '当前区域没有基础网格',
          description: `2026 Q${quarter} · ${outlooks.length} 个风险展望网格`,
          source: 'processed',
          retryable: false,
        },
        defaultSelectedGridId: [...outlooks]
          .sort((first, second) => second.risk_score_outlook - first.risk_score_outlook)[0]?.grid_id ??
          features[0]?.grid_id ??
          null,
      },
      regionOptions: dataset.manifest.regions.map(({ id, label }) => ({ id, label })),
      metrics: createOutlookMetrics(outlooks, features.length),
      distribution,
      trend: createOutlookTrend(dataset, validGridIds),
      topRegions,
      topListTitle: '2026 高风险展望网格 Top 5',
      topListSubtitle: '按当前筛选范围展望 Rmax 排序',
      dataContextLabel: '2026风险展望',
      generatedAt: dataset.manifest.outlookModelVersion,
      disclaimer:
        '2026风险展望采用同网格同季度 2022—2025 历史重建中位数，表达季节性空间基线，不代表精准动态预测或 2026 实时观测。',
    }
  }

  const observations = dataset.observations.filter((observation) =>
    validGridIds.has(observation.grid_id),
  )
  const observationByGridId = new Map(
    observations.map((observation) => [observation.grid_id, observation]),
  )
  const observedValues = observations.map((observation) => observation.risk_score_max)
  const minimumRmax = observedValues.length > 0 ? Math.min(...observedValues) : 0
  const maximumRmax = observedValues.length > 0 ? Math.max(...observedValues) : 0

  const grids = features.map<MockGridCellVM>((feature) => {
    const observation = observationByGridId.get(feature.grid_id)
    const riskLevel = observation ? verifyObservation(observation) : undefined
    const fillColor = observation
      ? displayMode === 'risk-level'
        ? riskLevelPresentation[riskLevel!].color
        : continuousRiskColor(observation.risk_score_max, minimumRmax, maximumRmax)
      : NO_OBSERVATION_COLOR

    return {
      id: feature.grid_id,
      row: feature.grid_row,
      column: feature.grid_col,
      fillColor,
      riskLevel,
      title: observation
        ? `${feature.grid_id} · Rmax ${formatNumber(observation.risk_score_max)}`
        : `${feature.grid_id} · 暂无监测结果`,
      value: observation
        ? { label: '观测 Rmax', value: formatNumber(observation.risk_score_max) }
        : undefined,
      geoCenter: { longitude: feature.wgs84_lon, latitude: feature.wgs84_lat },
      tooltip: [
        { id: 'grid-id', label: '网格编号', value: feature.grid_id },
        { id: 'district', label: '所属区县', value: feature.district },
        {
          id: 'rmax',
          label: '网格观测 Rmax',
          value: observation ? formatNumber(observation.risk_score_max) : '暂无监测结果',
        },
        {
          id: 'risk-level',
          label: '风险等级',
          value: riskLevel ? riskLevelPresentation[riskLevel].label : '—',
        },
      ],
    }
  })
  const defaultSelectedGridId = [...observations]
    .sort((first, second) => second.risk_score_max - first.risk_score_max)[0]?.grid_id ??
    features[0]?.grid_id ??
    null

  const distribution = ([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
    level,
    label: riskLevelPresentation[level].label,
    color: riskLevelPresentation[level].color,
    value: observations.filter((observation) => verifyObservation(observation) === level).length,
  }))
  const topRegions = [...observations]
    .sort((first, second) => second.risk_score_max - first.risk_score_max)
    .slice(0, 5)
    .map((observation, index) => ({
      rank: index + 1,
      name: observation.grid_id,
      averageRmax: observation.risk_score_max,
      highRiskGrids: observation.point_count,
      metaLabel: `${observation.point_count} 点`,
    }))

  return {
    map: {
      grids,
      geometry: {
        type: 'FeatureCollection',
        features: dataset.geometry.features.filter((feature) => validGridIds.has(feature.id)),
      },
      labels: createRegionLabels(features),
      layerGroups: [
        {
          id: 'processed-risk-layers',
          label: '监测风险图层',
          layers: [
            { id: 'risk:grid', label: '基础网格与监测风险', kind: 'grid', visible: true },
            { id: 'risk:label', label: '区县标注', kind: 'label', visible: true },
          ],
        },
      ],
      legend: createLegend(displayMode, observedValues, dataset.mode),
      status: {
        status: features.length > 0 ? 'ready' : 'empty',
        title: features.length > 0 ? '实际监测风险网格' : '当前区域没有基础网格',
        description: `${year} Q${quarter} · ${observations.length} 个有效监测网格 / ${features.length} 个基础网格`,
        source: 'processed',
        retryable: false,
      },
      defaultSelectedGridId,
    },
    regionOptions: dataset.manifest.regions.map(({ id, label }) => ({ id, label })),
    metrics: createMetrics(observations, features.length),
    distribution,
    trend: createTrend(dataset, validGridIds),
    topRegions,
    topListTitle: '高风险监测网格 Top 5',
    topListSubtitle: '按当前筛选范围网格观测 Rmax 排序',
    dataContextLabel: '监测风险观测结果',
    generatedAt: 'processed_mvp',
    disclaimer:
      '当前展示 2022—2025 年网格季度监测风险观测结果；无监测网格不补零，模型预测结果待重新训练后接入。',
  }
}

function detailItem(id: string, label: string, value: number | null | undefined, unit?: string) {
  return { id, label, value: formatNumber(value), unit }
}

/** 按需创建一个网格详情，避免筛选切换时为 7,866 个网格预建长对象。 */
export function createProcessedGridDetail(
  feature: ProcessedGridFeature,
  record: ProcessedRiskObservation | ProcessedRiskReconstruction | ProcessedRiskOutlook | null,
  year: number,
  quarter: QuarterNumber,
  dataMode: RiskDataModeVM = 'monitoring',
): GridDetailVM {
  const observation = dataMode === 'monitoring' && record && 'risk_score_max' in record
    ? record
    : null
  const reconstruction = dataMode === 'historical-reconstruction' && record && 'risk_score_reconstructed' in record
    ? record
    : null
  const outlook = dataMode === 'future-outlook' && record && 'risk_score_outlook' in record
    ? record
    : null
  const level = observation
    ? verifyObservation(observation)
    : reconstruction
      ? verifyReconstruction(reconstruction)
      : outlook
        ? verifyOutlook(outlook)
        : null
  const riskBadgeLabel = dataMode === 'monitoring'
    ? '暂无监测结果'
    : dataMode === 'historical-reconstruction'
      ? '暂无历史重建结果'
      : '暂无 2026风险展望结果'
  const riskGroup = dataMode === 'monitoring'
    ? {
        id: 'observation',
        title: '监测风险观测',
        items: [
          { id: 'rmax', label: '网格观测 Rmax', value: formatNumber(observation?.risk_score_max), emphasis: true },
          { id: 'risk-level', label: '风险等级', value: level ? riskLevelPresentation[level].label : '—' },
          { id: 'point-count', label: 'point_count', value: observation ? String(observation.point_count) : '—', unit: observation ? '个' : undefined },
          detailItem('bi', 'BI', observation?.bi),
          detailItem('moi', 'MOI', observation?.moi),
          detailItem('ssi', 'SSI', observation?.ssi),
          detailItem('adi', 'ADI', observation?.adi),
        ],
      }
    : dataMode === 'historical-reconstruction'
      ? {
        id: 'reconstruction',
        title: '历史风险重建',
        items: [
          { id: 'rmax', label: '历史重建 Rmax', value: formatNumber(reconstruction?.risk_score_reconstructed), emphasis: true },
          { id: 'risk-level', label: '风险等级', value: level ? riskLevelPresentation[level].label : '—' },
          {
            id: 'value-source',
            label: '数据来源',
            value: reconstruction
              ? reconstruction.value_source === 'observed' ? '实际监测' : '模型补齐'
              : '—',
          },
          {
            id: 'reconstruction-version',
            label: '重建方法',
            value: reconstruction ? '监测约束历史风险重建' : '—',
          },
        ],
      }
      : {
          id: 'outlook',
          title: '2026风险展望',
          items: [
            { id: 'rmax', label: '展望 Rmax', value: formatNumber(outlook?.risk_score_outlook), emphasis: true },
            { id: 'risk-level', label: '风险等级', value: level ? riskLevelPresentation[level].label : '—' },
            { id: 'method-name', label: '方法', value: outlook ? '历史重建同季度中位数' : '—' },
            { id: 'model-version', label: '方法版本', value: outlook?.model_version ?? '—' },
          ],
        }
  return {
    id: feature.grid_id,
    title: feature.grid_id,
    subtitle: `${feature.district} · ${year} Q${quarter}`,
    badges: [
      level
        ? { id: 'risk-level', label: riskLevelPresentation[level].label, tone: getRiskTone(level) }
        : { id: 'no-risk-result', label: riskBadgeLabel, tone: 'neutral' },
    ],
    groups: [
      {
        id: 'identity',
        title: '网格与时间',
        items: [
          { id: 'grid-id', label: 'grid_id', value: feature.grid_id },
          { id: 'district', label: '所属区县', value: feature.district },
          { id: 'year', label: '年份', value: String(year) },
          { id: 'quarter', label: '季度', value: `Q${quarter}` },
        ],
      },
      riskGroup,
      {
        id: 'climate',
        title: '季度气候特征（2022—2024 气候平均）',
        items: [
          detailItem('temperature', 'temperature', feature.temperature, '°C'),
          detailItem('relative-humidity', 'relative_humidity', feature.relative_humidity, '%'),
          detailItem('precipitation', 'precipitation', feature.precipitation, 'mm/month'),
          detailItem('fvc', 'fvc', feature.fvc, '%'),
        ],
      },
      {
        id: 'static',
        title: '静态/快照特征',
        items: [
          detailItem('population-count', 'population_count（2023 快照）', feature.population_count, 'person/grid'),
          detailItem('population-density', 'population_density_km2（派生）', feature.population_density_km2, 'person/km²'),
          detailItem('access-distance', 'access_distance_m', feature.access_distance_m, 'm'),
          detailItem('access-cost', 'access_cost', feature.access_cost, 'h'),
          detailItem('road-length', 'road_length_km', feature.road_length_km, 'km'),
          detailItem('road-density', 'road_density_km2', feature.road_density_km2, 'km/km²'),
        ],
      },
      {
        id: 'streetview',
        title: '12 类街景微生境（静态 RBF 成果）',
        items: [
          detailItem('ground-impervious', 'ground_impervious', feature.ground_impervious, '%'),
          detailItem('ground-permeable', 'ground_permeable', feature.ground_permeable, '%'),
          detailItem('infrastructure-light', 'infrastructure_light', feature.infrastructure_light, '%'),
          detailItem('shelters', 'shelters', feature.shelters, '%'),
          detailItem('structure-general', 'structure_general', feature.structure_general, '%'),
          detailItem('structure-high-risk', 'structure_high_risk', feature.structure_high_risk, '%'),
          detailItem('vegetation-high', 'vegetation_high', feature.vegetation_high, '%'),
          detailItem('vegetation-low', 'vegetation_low', feature.vegetation_low, '%'),
          detailItem('waste-containers', 'waste_containers', feature.waste_containers, '%'),
          detailItem('water-accumulated', 'water_accumulated', feature.water_accumulated, '%'),
          detailItem('water-artificial', 'water_artificial', feature.water_artificial, '%'),
          detailItem('water-natural', 'water_natural', feature.water_natural, '%'),
        ],
      },
      {
        id: 'poi',
        title: '重点 POI（静态网格计数）',
        items: [
          detailItem('poi-school', '学校', feature.poi_school_count, '个'),
          detailItem('poi-hospital', '医院', feature.poi_hospital_count, '个'),
          detailItem('poi-park', '公园', feature.poi_park_count, '个'),
          detailItem('poi-market', '市场', feature.poi_market_count, '个'),
          detailItem('poi-square', '广场', feature.poi_square_count, '个'),
          detailItem('poi-total', 'POI 合计', feature.poi_total_count, '个'),
        ],
      },
    ],
  }
}
