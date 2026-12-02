import { processedHotspotAssetManifestUrl } from '@/generated/processedHotspotManifest'
import { processedMicrohabitatAssetManifestUrl } from '@/generated/processedMicrohabitatManifest'
import { processedRiskAssetManifestUrl } from '@/generated/processedRiskManifest'
import { processedDecisionAssetManifestUrl } from '@/generated/processedDecisionManifest'
import { processedSceneAssetManifestUrl } from '@/generated/processedSceneManifest'
import { processedDataCatalogManifestUrl } from '@/generated/processedDataCatalogManifest'
import { createProcessedHotspotRepository } from '@/repositories/processedHotspotRepository'
import { createProcessedMicrohabitatRepository } from '@/repositories/processedMicrohabitatRepository'
import { createProcessedRiskRepository } from '@/repositories/processedRiskRepository'
import { createProcessedDecisionRepository } from '@/repositories/processedDecisionRepository'
import { createProcessedDashboardRepository } from '@/repositories/processedDashboardRepository'
import { createProcessedSceneRepository } from '@/repositories/processedSceneRepository'
import { createProcessedDataCatalogRepository } from '@/repositories/processedDataCatalogRepository'
import type { QuarterNumber } from '@/types/viewModels/common'
import type { GridDetailVM } from '@/types/viewModels/map'
import type { RiskForecastPageVM } from '@/types/viewModels/riskForecast'
import {
  createEmptyResult,
  createReadyResult,
  type AdapterResult,
  type DataAdapter,
} from './dataAdapter'
import {
  createProcessedGridDetail,
  createProcessedRiskForecastPage,
} from './processedRiskMapper'
import { createProcessedHotspotPage } from './processedHotspotMapper'
import { createProcessedMicrohabitatPage } from './processedMicrohabitatMapper'
import { createProcessedDecisionPage } from './processedDecisionMapper'
import { createProcessedDashboardPage } from './processedDashboardMapper'
import { createProcessedDashboardPoiCatalog } from './processedDashboardPoiMapper'
import { createProcessedRiskScenePage } from './processedSceneMapper'
import { mapProcessedDataCatalog } from './processedDataCatalogMapper'

const repository = createProcessedRiskRepository(processedRiskAssetManifestUrl)
const hotspotRepository = createProcessedHotspotRepository(
  processedHotspotAssetManifestUrl,
  undefined,
  (quarter) => repository.loadGridContext(quarter),
)
const microhabitatRepository = createProcessedMicrohabitatRepository(
  processedMicrohabitatAssetManifestUrl,
)
const decisionRepository = createProcessedDecisionRepository(processedDecisionAssetManifestUrl)
const dashboardRepository = createProcessedDashboardRepository(
  repository,
  hotspotRepository,
  decisionRepository,
)
const sceneRepository = createProcessedSceneRepository(processedSceneAssetManifestUrl)
const dataCatalogRepository = createProcessedDataCatalogRepository(processedDataCatalogManifestUrl)

function parsePeriod(quarterId: string) {
  const match = /^(\d{4})-Q([1-4])$/.exec(quarterId)
  if (!match) throw new Error(`季度标识格式不正确：${quarterId}`)
  return { year: Number(match[1]), quarter: Number(match[2]) as QuarterNumber }
}

async function loadDashboard(
  query: Parameters<DataAdapter['loadDashboard']>[0],
): ReturnType<DataAdapter['loadDashboard']> {
  const dataset = await dashboardRepository.loadDataset(query)
  const page = createProcessedDashboardPage(dataset, query)
  if (page.map.grids.length === 0) {
    return createEmptyResult('processed', '当前区域没有可用于首页聚合的正式网格')
  }
  return createReadyResult(
    page,
    'processed',
    query.year === 2026
      ? '已加载2026风险展望首页聚合数据'
      : '已加载历史风险重建首页聚合数据',
  )
}

async function loadDashboardPoiCatalog(): ReturnType<DataAdapter['loadDashboardPoiCatalog']> {
  const catalog = await sceneRepository.loadPoiCatalog()
  return createReadyResult(
    createProcessedDashboardPoiCatalog(catalog),
    'processed',
    '已加载正式首页 POI Catalog',
  )
}

async function loadRiskForecast(
  query: Parameters<DataAdapter['loadRiskForecast']>[0],
): Promise<AdapterResult<RiskForecastPageVM>> {
  const { year, quarter } = parsePeriod(query.quarterId)
  const dataMode = query.dataMode ?? 'monitoring'
  const dataset = await repository.loadForecastDataset(year, quarter, dataMode)
  const page = createProcessedRiskForecastPage(dataset, query)
  if (page.map.grids.length === 0) {
    return createEmptyResult('processed', '当前区域没有可展示的基础网格')
  }
  const message = dataMode === 'monitoring'
    ? '已加载正式 processed 监测网格数据'
    : dataMode === 'historical-reconstruction'
      ? '已加载正式历史风险重建网格数据'
      : '已加载正式 2026 风险展望网格数据'
  return createReadyResult(page, 'processed', message)
}

async function loadRiskGridDetail(
  query: Parameters<DataAdapter['loadRiskGridDetail']>[0],
): Promise<AdapterResult<GridDetailVM>> {
  const { year, quarter } = parsePeriod(query.quarterId)
  const dataMode = query.dataMode ?? 'monitoring'
  const dataset = await repository.loadForecastDataset(year, quarter, dataMode)
  const feature = dataset.features.find((item) => item.grid_id === query.gridId)
  if (!feature) return createEmptyResult('processed', `未找到网格 ${query.gridId}`)
  const record = dataset.mode === 'monitoring'
    ? dataset.observations.find((item) => item.grid_id === query.gridId) ?? null
    : dataset.mode === 'historical-reconstruction'
      ? dataset.reconstructions.find((item) => item.grid_id === query.gridId) ?? null
      : dataset.outlooks.find((item) => item.grid_id === query.gridId) ?? null
  return createReadyResult(
    createProcessedGridDetail(feature, record, year, quarter, dataMode),
    'processed',
  )
}

async function loadHotspotAnalysis(
  query: Parameters<DataAdapter['loadHotspotAnalysis']>[0],
): ReturnType<DataAdapter['loadHotspotAnalysis']> {
  const { year, quarter } = parsePeriod(query.quarterId)
  const dataset = await hotspotRepository.loadDataset(year, quarter, query.analysisMode)
  const page = createProcessedHotspotPage(dataset, query)
  if (page.map.grids.length === 0) {
    return createEmptyResult('processed', '当前区域没有可展示的热点分析网格')
  }
  return createReadyResult(
    page,
    'processed',
    query.analysisMode === 'gi-star'
      ? '已加载正式 Getis-Ord Gi* 结果'
      : query.analysisMode === 'lisa'
        ? '已加载正式 LISA 聚类结果'
        : '已加载正式热点空间变化结果',
  )
}

async function loadMicrohabitat(
  query: Parameters<DataAdapter['loadMicrohabitat']>[0],
): ReturnType<DataAdapter['loadMicrohabitat']> {
  const dataset = await microhabitatRepository.loadDataset(
    query.attributionQuarter,
    query.hotspotYear,
    query.hotspotQuarter,
    query.year !== 2026,
  )
  const page = createProcessedMicrohabitatPage(dataset, query)
  if (page.map.grids.length === 0) {
    return createEmptyResult('processed', '当前区域没有可展示的微生境网格')
  }
  return createReadyResult(
    page,
    'processed',
    `已加载 Q${query.attributionQuarter} 正式环境归因与 ${query.hotspotYear} Q${query.hotspotQuarter} 历史热点比较`,
  )
}

async function loadAiDecision(
  query: Parameters<DataAdapter['loadAiDecision']>[0],
): ReturnType<DataAdapter['loadAiDecision']> {
  const { year, quarter } = parsePeriod(query.quarterId)
  const dataset = await decisionRepository.loadDataset(year, quarter)
  const page = createProcessedDecisionPage(dataset, query)
  if (page.summary.gridCount === 0) {
    return createEmptyResult('processed', '当前范围暂无可用决策数据')
  }
  return createReadyResult(
    page,
    'processed',
    year === 2026 ? '已加载2026风险展望数据' : '已加载历史风险数据',
  )
}

async function loadRiskScene(
  query: Parameters<DataAdapter['loadRiskScene']>[0],
): ReturnType<DataAdapter['loadRiskScene']> {
  const dataset = await sceneRepository.loadDataset(query.year, query.quarter)
  const page = createProcessedRiskScenePage(dataset, query)
  if (page.grids.length === 0) {
    return createEmptyResult('processed', '当前区域没有可用于三维风险场景的正式网格')
  }
  return createReadyResult(
    page,
    'processed',
    query.year === 2026
      ? '已加载2026风险展望三维场景数据'
      : '已加载历史风险重建三维场景数据',
  )
}

/** M2—M5 使用正式 processed 资产；AI决策失败时不回退mock，避免事实与建议串源。 */
async function loadDataCenter(): ReturnType<DataAdapter['loadDataCenter']> {
  const catalog = await dataCatalogRepository.load()
  return createReadyResult(
    mapProcessedDataCatalog(catalog),
    'processed',
    '已加载正式数据资源目录、字段字典与质量校验摘要',
  )
}

/** 旧页面入口仅保留迁移兼容，不再从 mockAdapter 继承数据。 */
function loadDataManagement(): ReturnType<DataAdapter['loadDataManagement']> {
  return Promise.resolve(createEmptyResult('processed', '请使用正式数据资源与质量中心入口'))
}

export const processedAdapter: DataAdapter = {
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
