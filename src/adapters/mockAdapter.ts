import {
  dataCategoryOptions,
  dataManagementMeta,
  dataOverviewItems,
  dataResources,
  mapServiceEntries,
  processingTasks,
} from '@/mock/dataManagement'
import {
  createHotspotSnapshot,
  hotspotDisclaimer,
  hotspotMapLabels,
} from '@/mock/hotspotAnalysis'
import {
  createForecastSnapshot,
  forecastMapLabels,
  forecastModelOptions,
  riskForecastDisclaimer,
} from '@/mock/riskForecast'
import {
  createRiskSceneSnapshot,
  riskSceneDisclaimer,
  sceneRiskLevelMeta,
} from '@/mock/riskScene'
import { riskClassificationText } from '@/config/riskClassification'
import { regionOptionsVM } from '@/config/dataSource'
import type { ForecastFilters } from '@/types/riskForecast'
import type { HotspotFilters, HotspotGrid } from '@/types/hotspotAnalysis'
import type { SceneGrid } from '@/types/riskScene'
import type {
  AiDecisionPageVM,
  DataCenterPageVM,
  DataManagementPageVM,
  HotspotGridVM,
  HotspotPageVM,
  MicrohabitatPageVM,
  RiskForecastPageVM,
  RiskScenePageVM,
} from '@/types/viewModels/pages'
import type {
  LegacyRiskScenePageVM,
  LegacyRiskSceneQueryVM,
  LegacySceneGridVM,
} from '@/types/viewModels/riskSceneLegacy'
import type {
  GridDetailVM,
  MapLayerGroupVM,
  MapLegendVM,
  MapViewModel,
  MockGridCellVM,
  RiskLevelVM,
} from '@/types/viewModels/map'
import {
  createEmptyResult,
  createReadyResult,
  type AdapterResult,
  type DataAdapter,
} from './dataAdapter'
import {
  getQuarterLabel,
  getRegionLabel,
  toForecastQuarter,
  toForecastRegion,
  toHotspotQuarter,
  toHotspotRegion,
  toSceneQuarter,
  toSceneRegion,
} from './filterMappings'

const riskColors: Record<RiskLevelVM, string> = {
  1: '#98cdbd',
  2: '#e6d580',
  3: '#ef9a60',
  4: '#e95d55',
}

const riskLabels: Record<RiskLevelVM, string> = {
  1: riskClassificationText[1].label,
  2: riskClassificationText[2].label,
  3: riskClassificationText[3].label,
  4: riskClassificationText[4].label,
}

const riskDetailCache = new Map<string, GridDetailVM>()

function riskDetailCacheKey(regionId: string, quarterId: string, gridId: string) {
  return `${regionId}|${quarterId}|${gridId}`
}

/**
 * mockAdapter 只把既有确定性演示数据转换为稳定 ViewModel，不执行预测、
 * Gi* / LISA、SHAP 或三维空间分析，也不代表任何真实监测结果。
 */
function stableGridId(row: number, column: number) {
  return `R${String(row + 1).padStart(3, '0')}_C${String(column + 1).padStart(3, '0')}`
}

function formatNumber(value: number, digits = 2) {
  return value.toFixed(digits)
}

function createLayerGroups(
  namespace: string,
  gridLabel: string,
  options: { pois?: boolean; labels?: boolean } = {},
): MapLayerGroupVM[] {
  const businessLayers: MapLayerGroupVM['layers'] = [
    {
      id: `${namespace}:grid`,
      label: gridLabel,
      kind: 'grid',
      visible: true,
    },
  ]
  if (options.pois) {
    businessLayers.push({
      id: `${namespace}:poi`,
      label: '重点 POI',
      kind: 'poi',
      visible: true,
    })
  }
  if (options.labels) {
    businessLayers.push({
      id: `${namespace}:label`,
      label: '行政区标注',
      kind: 'label',
      visible: true,
    })
  }

  return [
    {
      id: `${namespace}:basemap-group`,
      label: '底图',
      layers: [
        {
          id: `${namespace}:basemap`,
          label: '本地演示底图',
          kind: 'basemap',
          visible: true,
        },
      ],
    },
    {
      id: `${namespace}:business-group`,
      label: '业务图层',
      layers: businessLayers,
    },
  ]
}

function riskLegend(title = '风险等级'): MapLegendVM {
  return {
    title,
    mode: 'discrete',
    items: ([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
      id: `risk-${level}`,
      label: riskLabels[level],
      color: riskColors[level],
    })),
  }
}

function readyMap(
  grids: MockGridCellVM[],
  labels: MapViewModel['labels'],
  layerGroups: MapLayerGroupVM[],
  legend: MapLegendVM,
  defaultSelectedGridId: string | null,
  description: string,
): MapViewModel {
  return {
    grids,
    labels,
    layerGroups,
    legend,
    status: {
      status: grids.length > 0 ? 'ready' : 'empty',
      title: grids.length > 0 ? '前端演示地图' : '当前筛选无网格',
      description,
      source: 'mock',
      retryable: false,
    },
    defaultSelectedGridId,
  }
}

function loadDataManagement(): Promise<AdapterResult<DataManagementPageVM>> {
  return Promise.resolve(
    createReadyResult(
      {
        title: '时空数据管理中心',
        description: '统一管理多源数据、处理任务与 MapGIS 服务目录。',
        overview: dataOverviewItems.map((item) => ({ ...item })),
        categoryOptions: [...dataCategoryOptions],
        resources: dataResources.map((resource) => ({
          ...resource,
          fields: resource.fields.map((field) => ({ ...field })),
        })),
        tasks: processingTasks.map((task) => ({ ...task })),
        services: mapServiceEntries.map((service) => ({ ...service })),
        disclaimer: dataManagementMeta.disclaimer,
      },
      'mock',
      '当前为确定性前端 mock 数据',
    ),
  )
}

/** 显式 mock 数据源的兼容目录；processed 模式不会调用此方法。 */
function loadDataCenter(): Promise<AdapterResult<DataCenterPageVM>> {
  const resources = dataResources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    category: 'spatial_base' as const,
    categoryLabel: '演示资源',
    description: resource.description,
    dataRole: 'source' as const,
    dataRoleLabel: '演示源数据',
    timeRole: 'static' as const,
    timeRoleLabel: '演示静态资源',
    timeRange: resource.timeScale,
    spatialScope: '前端演示范围',
    recordCount: 0,
    primaryKey: [],
    primaryKeyLabel: '未提供',
    format: resource.format,
    source: resource.source,
    qualityStatus: 'PASS' as const,
    usedBy: ['前端演示'],
    fields: resource.fields
      .filter((field) => !['FCV', 'fcv', 'precip_sum'].includes(field.sourceField))
      .map((field) => ({
        dataset: resource.id,
        field: field.sourceField,
        displayName: field.standardField,
        dataType: field.dataType,
        nullable: true,
        unit: null,
        temporalRole: 'mock',
        source: resource.source,
        description: '显式 mock 数据源字段',
        example: field.sampleValue,
      })),
    limitations: ['仅用于显式 mock 数据源演示，不代表正式数据资产。'],
    fileSizeLabel: null,
  }))
  const group = { id: 'spatial_base' as const, label: '演示资源', resources }
  const page: DataCenterPageVM = {
    title: '数据资源与质量中心（演示）',
    description: '当前为显式 mock 数据源，仅用于离线界面演示。',
    summary: { resourceCount: resources.length, totalRecords: 0, gridCount: 0, districtCount: 0, qualityPassCount: 0, qualityFailCount: 0 },
    categoryOptions: [group],
    resourceGroups: [group],
    resources,
    qualitySummary: [],
    dataDictionary: resources.flatMap((resource) => resource.fields),
    systemCapabilities: [
      { id: 'mapgis-client', label: 'MapGIS Client 可视化', status: 'not_configured', statusLabel: '未配置', detail: 'mock 数据源未连接正式 MapGIS 能力。' },
      { id: 'igserver', label: 'MapGIS IGServer', status: 'not_configured', statusLabel: '未配置', detail: 'mock 数据源未配置服务。' },
      { id: 'upload', label: '在线上传', status: 'not_enabled', statusLabel: '未启用', detail: '前端不执行上传。' },
    ],
    disclaimer: '当前为显式 mock 数据源；不代表正式监测、风险、热点或质量结果。',
  }
  return Promise.resolve(createReadyResult(page, 'mock', '当前为显式 mock 数据源'))
}

function loadDashboard(): ReturnType<DataAdapter['loadDashboard']> {
  return Promise.resolve(
    createEmptyResult(
      'mock',
      '显式 mock 数据源暂未提供 M6.1 首页正式聚合契约。',
    ),
  )
}

function loadDashboardPoiCatalog(): ReturnType<DataAdapter['loadDashboardPoiCatalog']> {
  return Promise.resolve(
    createEmptyResult('mock', '显式 mock 数据源暂未提供正式首页 POI Catalog。'),
  )
}

function loadRiskForecast(
  query: Parameters<DataAdapter['loadRiskForecast']>[0],
): Promise<AdapterResult<RiskForecastPageVM>> {
  const modelIndexById: Record<string, number> = {
    'tweedie-optges-v3.2': 0,
    'tweedie-glm-v2.4': 1,
    'xgboost-v1.8': 2,
  }
  const modelIndex = modelIndexById[query.modelVersionId ?? ''] ?? 0
  const modelVersion =
    forecastModelOptions[modelIndex] ?? 'Tweedie-OptGES-SC v3.2'
  const filters: ForecastFilters = {
    region: toForecastRegion(query.regionId),
    quarter: toForecastQuarter(query.quarterId),
    modelVersion,
  }
  const snapshot = createForecastSnapshot(filters, query.revision ?? 0)
  const displayMode = query.displayMode ?? 'risk-level'
  const maximumRmax = Math.max(...snapshot.grids.map((grid) => grid.rmax), 1)
  const minimumRmax = Math.min(...snapshot.grids.map((grid) => grid.rmax), 0)
  const rmaxRange = Math.max(maximumRmax - minimumRmax, 0.01)
  const detailById: Record<string, GridDetailVM> = {}

  const grids = snapshot.grids.map<MockGridCellVM>((grid, index) => {
    const row = Math.floor(index / 10)
    const column = index % 10
    const id = stableGridId(row, column)
    const normalizedRmax = (grid.rmax - minimumRmax) / rmaxRange
    const hue = Math.round(164 - normalizedRmax * 158)
    const detail = {
      id,
      title: id,
      subtitle: `${grid.district} · ${filters.quarter}`,
      badges: [{ id: 'risk-level', label: riskLabels[grid.riskLevel], tone: grid.riskLevel >= 4 ? 'danger' : 'warning' }],
      groups: [
        {
          id: 'risk',
          title: '风险概况',
          items: [
            { id: 'rmax', label: 'Rmax', value: formatNumber(grid.rmax), emphasis: true },
            { id: 'probability', label: '风险概率', value: formatNumber(grid.riskProbability * 100, 1), unit: '%' },
            { id: 'model', label: '模型版本', value: grid.modelVersion },
            { id: 'updated', label: '更新时间', value: grid.updatedAt },
          ],
        },
        {
          id: 'drivers',
          title: '主要驱动因素',
          items: grid.drivers.map((driver, driverIndex) => ({
            id: `driver-${driverIndex}`,
            label: `因素 ${driverIndex + 1}`,
            value: driver,
          })),
        },
      ],
    } satisfies GridDetailVM
    detailById[id] = detail
    riskDetailCache.set(riskDetailCacheKey(query.regionId, query.quarterId, id), detail)

    return {
      id,
      row: row + 1,
      column: column + 1,
      fillColor:
        displayMode === 'risk-level'
          ? riskColors[grid.riskLevel]
          : `hsl(${hue} 64% 60%)`,
      riskLevel: grid.riskLevel,
      title: `${id} · Rmax ${formatNumber(grid.rmax)}`,
      value: { label: 'Rmax', value: formatNumber(grid.rmax) },
      tooltip: [
        { id: 'grid', label: '网格编号', value: id },
        { id: 'district', label: '行政区', value: grid.district },
        { id: 'rmax', label: 'Rmax', value: formatNumber(grid.rmax) },
        { id: 'level', label: '风险等级', value: riskLabels[grid.riskLevel] },
      ],
    }
  })
  const defaultSelectedGridId =
    [...grids].sort(
      (first, second) =>
        Number(second.value?.value ?? 0) - Number(first.value?.value ?? 0),
    )[0]?.id ?? null
  const legend: MapLegendVM =
    displayMode === 'risk-level'
      ? riskLegend()
      : {
          title: 'Rmax',
          mode: 'continuous',
          items: [],
          minimumLabel: formatNumber(minimumRmax),
          maximumLabel: formatNumber(maximumRmax),
          gradient: 'linear-gradient(90deg, #73c7b6, #e6d580, #ef9a60, #e95d55)',
        }

  return Promise.resolve(
    createReadyResult(
      {
        map: readyMap(
          grids,
          forecastMapLabels.map((label) => ({
            id: label.name,
            label: label.name,
            xPercent: label.x,
            yPercent: label.y,
          })),
          createLayerGroups('risk', displayMode === 'risk-level' ? '风险等级' : 'Rmax', {
            labels: true,
          }),
          legend,
          defaultSelectedGridId,
          '本地生成的网格仅用于验证筛选与点选交互，未接入 MapGIS。',
        ),
        regionOptions: regionOptionsVM.map((option) => ({ ...option })),
        metrics: snapshot.metrics.map((metric) => ({
          ...metric,
          icon: metric.icon === 'monitoring' ? 'change' : metric.icon,
        })),
        distribution: snapshot.distribution.map((item) => ({ ...item })),
        trend: snapshot.trend.map((point) => ({
          ...point,
          quarterId: point.quarter.replace(' ', '-').replace('-预测', ''),
          label: point.quarter,
        })),
        topRegions: snapshot.topRegions.map((region) => ({ ...region })),
        topListTitle: '高风险区域 Top 5',
        topListSubtitle: '按当前演示范围平均 Rmax 排序',
        dataContextLabel: '前端 mock 演示结果',
        generatedAt: snapshot.generatedAt,
        disclaimer: riskForecastDisclaimer,
      },
      'mock',
      '风险预测结果为前端演示 ViewModel',
    ),
  )
}

async function loadRiskGridDetail(
  query: Parameters<DataAdapter['loadRiskGridDetail']>[0],
): ReturnType<DataAdapter['loadRiskGridDetail']> {
  const cacheKey = riskDetailCacheKey(query.regionId, query.quarterId, query.gridId)
  let detail = riskDetailCache.get(cacheKey)
  if (!detail) {
    await loadRiskForecast({
      regionId: query.regionId,
      quarterId: query.quarterId,
      displayMode: 'risk-level',
    })
    detail = riskDetailCache.get(cacheKey)
  }
  return detail
    ? createReadyResult(detail, 'mock')
    : createEmptyResult('mock', `未找到演示网格 ${query.gridId}`)
}

function getHotspotCategory(grid: HotspotGrid, mode: HotspotFilters['mode']) {
  if (mode === 'lisa') return grid.lisaCategory
  if (mode === 'migration') return grid.migrationCategory
  return grid.giCategory
}

function loadHotspotAnalysis(
  query: Parameters<DataAdapter['loadHotspotAnalysis']>[0],
): Promise<AdapterResult<HotspotPageVM>> {
  const filters: HotspotFilters = {
    region: toHotspotRegion(query.regionId),
    currentQuarter: toHotspotQuarter(query.quarterId),
    comparisonQuarter: toHotspotQuarter(query.comparisonQuarterId ?? query.quarterId),
    mode: query.analysisMode,
  }
  const snapshot = createHotspotSnapshot(filters, query.revision ?? 0)
  const detailById: Record<string, GridDetailVM> = {}
  const gridByOriginalId = new Map<string, HotspotGridVM>()

  const grids = snapshot.grids.map<HotspotGridVM>((grid, index) => {
    const id = stableGridId(Math.floor(index / 12), index % 12)
    const viewModel = { ...grid, id }
    gridByOriginalId.set(grid.id, viewModel)
    const category = getHotspotCategory(grid, filters.mode)
    const categoryLabel =
      snapshot.legend.find((legendItem) => legendItem.key === category)?.label ?? '不显著'
    detailById[id] = {
      id,
      title: id,
      subtitle: `${grid.district} · ${grid.streetName}`,
      badges: [{ id: 'hotspot', label: categoryLabel, tone: grid.giCategory === 'hotspot' ? 'danger' : 'info' }],
      groups: [
        {
          id: 'analysis',
          title: '演示分析摘要',
          items: [
            { id: 'risk', label: '风险值', value: formatNumber(grid.riskValue), emphasis: true },
            { id: 'z-score', label: 'Gi* Z-score', value: formatNumber(grid.zScore) },
            { id: 'p-value', label: 'p-value', value: formatNumber(grid.pValue, 3) },
            { id: 'population', label: '暴露人口', value: grid.exposedPopulation.toLocaleString('zh-CN'), unit: '人' },
          ],
        },
        {
          id: 'poi',
          title: '重点 POI',
          items: [
            { id: 'school', label: '学校', value: String(grid.poi.schools) },
            { id: 'hospital', label: '医院', value: String(grid.poi.hospitals) },
            { id: 'park', label: '公园', value: String(grid.poi.parks) },
            { id: 'market', label: '市场', value: String(grid.poi.markets) },
          ],
        },
      ],
    }
    return viewModel
  })
  const mapGrids = snapshot.grids.map<MockGridCellVM>((grid, index) => {
    const row = Math.floor(index / 12)
    const column = index % 12
    const id = stableGridId(row, column)
    const category = getHotspotCategory(grid, filters.mode)
    const legendItem = snapshot.legend.find((item) => item.key === category)
    return {
      id,
      row: row + 1,
      column: column + 1,
      fillColor: legendItem?.color ?? '#dce8e4',
      title: `${id} · ${legendItem?.label ?? '不显著'}`,
      value: { label: '风险值', value: formatNumber(grid.riskValue) },
      tooltip: [
        { id: 'grid', label: '网格编号', value: id },
        { id: 'category', label: '热点类型', value: legendItem?.label ?? '不显著' },
        { id: 'risk', label: '风险值', value: formatNumber(grid.riskValue) },
      ],
    }
  })
  const topTen = snapshot.topTen
    .map((grid) => gridByOriginalId.get(grid.id))
    .filter((grid): grid is HotspotGridVM => Boolean(grid))

  return Promise.resolve(
    createReadyResult(
      {
        map: readyMap(
          mapGrids,
          hotspotMapLabels.map((label) => ({
            id: label.name,
            label: label.name,
            xPercent: label.x,
            yPercent: label.y,
          })),
          createLayerGroups('hotspot', '热点网格', { labels: true }),
          {
            title: filters.mode === 'gi-star' ? 'Getis-Ord Gi*' : filters.mode === 'lisa' ? 'LISA 聚类' : '热点迁移',
            mode: 'discrete',
            items: snapshot.legend.map((item) => ({
              id: item.key,
              label: item.label,
              color: item.color,
            })),
          },
          topTen[0]?.id ?? mapGrids[0]?.id ?? null,
          '当前仅展示确定性 mock 分类，不执行真实 Gi* 或 LISA 计算。',
        ),
        detailById,
        grids,
        metrics: snapshot.metrics.map((metric) => ({ ...metric })),
        legend: snapshot.legend.map((item) => ({ ...item })),
        distribution: snapshot.distribution.map((item) => ({ ...item })),
        trend: snapshot.trend.map((point) => ({
          ...point,
          quarterId: point.quarter.replace(' ', '-'),
        })),
        exposure: snapshot.exposure.map((item) => ({ ...item })),
        topTen,
        generatedAt: snapshot.generatedAt,
        disclaimer: hotspotDisclaimer,
      },
      'mock',
      '热点分类为前端演示 ViewModel',
    ),
  )
}

function loadMicrohabitat(
  _query: Parameters<DataAdapter['loadMicrohabitat']>[0],
): Promise<AdapterResult<MicrohabitatPageVM>> {
  return Promise.resolve(
    createEmptyResult(
      'mock',
      'M4 正式页面仅在 processed 数据源下提供；mock 源保留，但不再伪造 SHAP 或街景分析结果。',
    ),
  )
}

function loadAiDecision(
  query: Parameters<DataAdapter['loadAiDecision']>[0],
): Promise<AdapterResult<AiDecisionPageVM>> {
  return Promise.resolve(
    createReadyResult(
      {
        context: {
          regionLabel: getRegionLabel(query.regionId),
          quarterLabel: getQuarterLabel(query.quarterId),
          scope: query.scope,
          scopeLabel: query.scope === 'grid' ? '网格核查' : '区县研判',
          riskSourceLabel: '演示数据',
          statement: '当前使用演示数据，仅用于界面预览。',
        },
        summary: {
          gridCount: 0, riskMean: 0, riskMax: 0, riskLevelCounts: [0, 0, 0, 0],
          formalHotspotCount: 0, hotspotArea: 0, hotspotPopulation: 0,
          poi: { school: 0, hospital: 0, park: 0, market: 0, square: 0, total: 0 },
        },
        selectedGrid: null,
        topGrids: [],
        quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'],
        welcomeMessage: {
          id: 'MOCK-DECISION-WELCOME', role: 'assistant', createdAt: '当前',
          content: '当前使用演示数据，当前范围暂无可用决策事实。',
        },
        disclaimer: '当前为演示数据，切换范围后可查看可用数据。',
      },
      'mock',
      '当前为演示数据',
    ),
  )
}

function adaptSceneGrid(grid: SceneGrid): LegacySceneGridVM {
  return {
    ...grid,
    id: stableGridId(grid.row, grid.column),
  }
}

export function loadLegacyRiskScene(
  query: LegacyRiskSceneQueryVM,
): Promise<AdapterResult<LegacyRiskScenePageVM>> {
  const snapshot = createRiskSceneSnapshot(
    {
      region: toSceneRegion(query.regionId),
      quarter: toSceneQuarter(query.quarterId),
    },
    query.revision ?? 0,
  )
  const visibleSourceGrids =
    query.riskFilter === 'all'
      ? snapshot.grids
      : snapshot.grids.filter((grid) => grid.riskLevel === query.riskFilter)
  const grids = visibleSourceGrids.map(adaptSceneGrid)
  const detailById: Record<string, GridDetailVM> = {}
  grids.forEach((grid) => {
    detailById[grid.id] = {
      id: grid.id,
      title: grid.id,
      subtitle: `${grid.district} · ${grid.street}`,
      badges: [{ id: 'risk', label: sceneRiskLevelMeta[grid.riskLevel].label, tone: grid.riskLevel === 4 ? 'danger' : 'warning' }],
      groups: [
        {
          id: 'scene-risk',
          title: '风险柱属性',
          items: [
            { id: 'rmax', label: 'Rmax', value: formatNumber(grid.rmax), emphasis: true },
            { id: 'hotspot', label: '热点状态', value: grid.hotspotStatus },
            { id: 'population', label: '暴露人口', value: grid.exposedPopulation.toLocaleString('zh-CN'), unit: '人' },
            {
              id: 'poi',
              label: '重点 POI',
              value: String(
                grid.poiCount.school +
                  grid.poiCount.hospital +
                  grid.poiCount.park +
                  grid.poiCount.market,
              ),
              unit: '个',
            },
          ],
        },
        {
          id: 'drivers',
          title: '主要驱动因素',
          items: grid.drivers.map((driver, index) => ({
            id: `driver-${index}`,
            label: `因素 ${index + 1}`,
            value: driver,
          })),
        },
      ],
    }
  })
  const mapGrids = grids.map<MockGridCellVM>((grid) => ({
    id: grid.id,
    row: grid.row + 1,
    column: grid.column + 1,
    fillColor: riskColors[grid.riskLevel],
    riskLevel: grid.riskLevel,
    title: `${grid.id} · Rmax ${formatNumber(grid.rmax)}`,
    value: { label: 'Rmax', value: formatNumber(grid.rmax) },
    tooltip: [
      { id: 'grid', label: '网格编号', value: grid.id },
      { id: 'district', label: '行政区', value: grid.district },
      { id: 'rmax', label: 'Rmax', value: formatNumber(grid.rmax) },
    ],
  }))
  const defaultGrid =
    [...grids].sort((first, second) => second.rmax - first.rmax)[0] ?? null
  const priorityPoiCount = grids.reduce(
    (total, grid) =>
      total +
      grid.poiCount.school +
      grid.poiCount.hospital +
      grid.poiCount.park +
      grid.poiCount.market,
    0,
  )

  return Promise.resolve(
    createReadyResult(
      {
        map: readyMap(
          mapGrids,
          snapshot.labels.map((label) => ({
            id: label.id,
            label: label.name,
            xPercent: 15 + (label.column / 9) * 70,
            yPercent: 18 + (label.row / 6) * 64,
          })),
          createLayerGroups('scene', '风险柱', { pois: true, labels: true }),
          riskLegend(query.theme === 'risk-level' ? '风险等级' : 'Rmax 分级'),
          defaultGrid?.id ?? null,
          '当前为 SVG/CSS 演示场景，未连接 MapGIS 三维服务。',
        ),
        detailById,
        grids,
        pois: snapshot.pois.map((poi) => ({ ...poi })),
        labels: snapshot.labels.map((label) => ({ ...label })),
        summary: {
          highRiskGridCount: grids.filter((grid) => grid.riskLevel === 4).length,
          maximumRmax: grids.length > 0 ? Math.max(...grids.map((grid) => grid.rmax)) : 0,
          exposedPopulation: grids.reduce(
            (total, grid) => total + grid.exposedPopulation,
            0,
          ),
          priorityPoiCount,
          selectedGridId: defaultGrid?.id ?? null,
        },
        generatedAt: snapshot.generatedAt,
        disclaimer: riskSceneDisclaimer,
      },
      'mock',
      '三维风险柱为前端演示 ViewModel',
    ),
  )
}

/** 显式 mock 数据源暂不伪造正式 M7.2 Scene 事实；旧 SVG 演示由 loadLegacyRiskScene 单独承接。 */
function loadRiskScene(): Promise<AdapterResult<RiskScenePageVM>> {
  return Promise.resolve(
    createEmptyResult('mock', '显式 Mock 数据源暂不提供正式 Risk Scene 数据'),
  )
}

export const mockAdapter: DataAdapter = {
  loadDashboard,
  loadDashboardPoiCatalog,
  loadDataCenter,
  loadDataManagement,
  loadRiskForecast,
  loadRiskGridDetail,
  loadHotspotAnalysis,
  loadMicrohabitat,
  loadAiDecision,
  loadRiskScene,
}
