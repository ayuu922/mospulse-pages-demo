import type { ProcessedDashboardDataset } from '@/types/processedDashboard'
import type { DashboardQueryVM } from '@/types/viewModels/dashboard'
import type { createProcessedDecisionRepository } from './processedDecisionRepository'
import type { createProcessedHotspotRepository } from './processedHotspotRepository'
import type { createProcessedRiskRepository } from './processedRiskRepository'

type RiskRepository = ReturnType<typeof createProcessedRiskRepository>
type HotspotRepository = ReturnType<typeof createProcessedHotspotRepository>
type DecisionRepository = ReturnType<typeof createProcessedDecisionRepository>

/**
 * 首页 Repository 只协调当前时间片需要的 M2/M3/M5 分片。
 * M2 同年四季度由既有仓储一次加载，用于趋势；M3/M5 不扩展到其他时间片。
 */
export function createProcessedDashboardRepository(
  riskRepository: RiskRepository,
  hotspotRepository: HotspotRepository,
  decisionRepository: DecisionRepository,
) {
  async function loadDataset(query: DashboardQueryVM): Promise<ProcessedDashboardDataset> {
    const riskMode = query.year === 2026 ? 'future-outlook' : 'historical-reconstruction'
    const [risk, hotspot, decision] = await Promise.all([
      riskRepository.loadForecastDataset(query.year, query.quarter, riskMode),
      hotspotRepository.loadDataset(query.year, query.quarter, 'gi-star'),
      decisionRepository.loadDataset(query.year, query.quarter),
    ])
    if (risk.mode === 'monitoring' || hotspot.mode === 'lisa') {
      throw new Error('首页正式数据模式与 M6.1 契约不一致')
    }
    return { risk, hotspot, decision }
  }

  return { loadDataset }
}
