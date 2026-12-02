import type { DataSourceKind } from '@/types/viewModels/common'
import type {
  AiDecisionPageVM,
  AiDecisionQueryVM,
  DashboardPageVM,
  DashboardQueryVM,
  DataCenterPageVM,
  DataManagementPageVM,
  HotspotPageVM,
  HotspotQueryVM,
  MicrohabitatPageVM,
  MicrohabitatQueryVM,
  RiskForecastPageVM,
  RiskForecastQueryVM,
  RiskGridDetailQueryVM,
  RiskScenePageVM,
  RiskSceneQueryVM,
} from '@/types/viewModels/pages'
import type { DashboardPoiCatalogVM } from '@/types/viewModels/dashboard'
import type { GridDetailVM } from '@/types/viewModels/map'

interface AdapterResultBase {
  source: DataSourceKind
  message?: string
  receivedAt: string
}

export interface AdapterReadyResult<TData> extends AdapterResultBase {
  status: 'ready'
  data: TData
}

export interface AdapterEmptyResult extends AdapterResultBase {
  status: 'empty'
  data: null
}

export interface AdapterOfflineResult extends AdapterResultBase {
  status: 'offline'
  data: null
}

export type AdapterResult<TData> =
  | AdapterReadyResult<TData>
  | AdapterEmptyResult
  | AdapterOfflineResult

/**
 * 页面只依赖这一组异步方法和 ViewModel。
 * API DTO、CSV 列名或 mock 生成规则都必须在具体 Adapter 内部完成转换。
 */
export interface DataAdapter {
  loadDashboard(query: DashboardQueryVM): Promise<AdapterResult<DashboardPageVM>>
  loadDashboardPoiCatalog(): Promise<AdapterResult<DashboardPoiCatalogVM>>
  loadDataCenter(): Promise<AdapterResult<DataCenterPageVM>>
  /** @deprecated M8.1 后页面使用 loadDataCenter，保留旧入口供兼容层迁移。 */
  loadDataManagement(): Promise<AdapterResult<DataManagementPageVM>>
  loadRiskForecast(query: RiskForecastQueryVM): Promise<AdapterResult<RiskForecastPageVM>>
  loadRiskGridDetail(query: RiskGridDetailQueryVM): Promise<AdapterResult<GridDetailVM>>
  loadHotspotAnalysis(query: HotspotQueryVM): Promise<AdapterResult<HotspotPageVM>>
  loadMicrohabitat(query: MicrohabitatQueryVM): Promise<AdapterResult<MicrohabitatPageVM>>
  loadAiDecision(query: AiDecisionQueryVM): Promise<AdapterResult<AiDecisionPageVM>>
  loadRiskScene(query: RiskSceneQueryVM): Promise<AdapterResult<RiskScenePageVM>>
}

export function createReadyResult<TData>(
  data: TData,
  source: DataSourceKind,
  message?: string,
): AdapterReadyResult<TData> {
  return {
    status: 'ready',
    data,
    source,
    message,
    receivedAt: new Date().toISOString(),
  }
}

export function createEmptyResult(
  source: DataSourceKind,
  message: string,
): AdapterEmptyResult {
  return {
    status: 'empty',
    data: null,
    source,
    message,
    receivedAt: new Date().toISOString(),
  }
}

export function createOfflineResult(message: string): AdapterOfflineResult {
  return {
    status: 'offline',
    data: null,
    source: 'api',
    message,
    receivedAt: new Date().toISOString(),
  }
}
