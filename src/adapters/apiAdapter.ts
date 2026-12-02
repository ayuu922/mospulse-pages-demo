import {
  createOfflineResult,
  type AdapterResult,
  type DataAdapter,
} from './dataAdapter'

/**
 * API Adapter 当前不固定 URL、DTO 或鉴权方式。
 * 后续 FastAPI 接入时注入已经完成“DTO -> ViewModel”转换的 loader，
 * 未注入的方法会明确返回 offline，不会伪造远程服务已连接。
 */
export type ApiAdapterLoaders = Partial<DataAdapter>

function loadOrOffline<TData>(
  loader: (() => Promise<AdapterResult<TData>>) | undefined,
  moduleLabel: string,
): Promise<AdapterResult<TData>> {
  return loader?.() ?? Promise.resolve(createOfflineResult(`${moduleLabel} API 尚未配置`))
}

export function createApiAdapter(loaders: ApiAdapterLoaders = {}): DataAdapter {
  return {
    loadDashboard: (query) =>
      loadOrOffline(
        loaders.loadDashboard
          ? () => loaders.loadDashboard?.(query) ?? Promise.resolve(createOfflineResult('首页 API 尚未配置'))
          : undefined,
        '首页总览',
      ),
    loadDashboardPoiCatalog: () =>
      loadOrOffline(loaders.loadDashboardPoiCatalog, '首页正式POI'),
    loadDataCenter: () =>
      loadOrOffline(undefined, '数据资源与质量中心'),
    loadDataManagement: () =>
      loadOrOffline(loaders.loadDataManagement, '数据管理'),
    loadRiskForecast: (query) =>
      loadOrOffline(
        loaders.loadRiskForecast
          ? () => loaders.loadRiskForecast?.(query) ?? Promise.resolve(createOfflineResult('风险预测 API 尚未配置'))
          : undefined,
        '风险预测',
      ),
    loadRiskGridDetail: (query) =>
      loadOrOffline(
        loaders.loadRiskGridDetail
          ? () =>
              loaders.loadRiskGridDetail?.(query) ??
              Promise.resolve(createOfflineResult('风险网格详情 API 尚未配置'))
          : undefined,
        '风险网格详情',
      ),
    loadHotspotAnalysis: (query) =>
      loadOrOffline(
        loaders.loadHotspotAnalysis
          ? () => loaders.loadHotspotAnalysis?.(query) ?? Promise.resolve(createOfflineResult('热点分析 API 尚未配置'))
          : undefined,
        '热点分析',
      ),
    loadMicrohabitat: (query) =>
      loadOrOffline(
        loaders.loadMicrohabitat
          ? () => loaders.loadMicrohabitat?.(query) ?? Promise.resolve(createOfflineResult('微生境解释 API 尚未配置'))
          : undefined,
        '微生境解释',
      ),
    loadAiDecision: (query) =>
      loadOrOffline(
        loaders.loadAiDecision
          ? () => loaders.loadAiDecision?.(query) ?? Promise.resolve(createOfflineResult('AI 决策 API 尚未配置'))
          : undefined,
        'AI 决策',
      ),
    loadRiskScene: (query) =>
      loadOrOffline(
        loaders.loadRiskScene
          ? () => loaders.loadRiskScene?.(query) ?? Promise.resolve(createOfflineResult('三维场景 API 尚未配置'))
          : undefined,
        '三维场景',
      ),
  }
}

export const apiAdapter = createApiAdapter()
