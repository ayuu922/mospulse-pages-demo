import type {
  DataSourceKind,
  QuarterOptionVM,
} from '@/types/viewModels/common'
import { processedRiskRegionOptions } from '@/generated/processedRiskManifest'

const isPagesDemo = import.meta.env.MODE === 'pages-demo'

/** 区县选项由 processed grid_base 生成，避免继续维护不完整的旧硬编码列表。 */
export const regionOptionsVM = isPagesDemo
  ? processedRiskRegionOptions.filter((region) => region.id === 'district-440106')
  : processedRiskRegionOptions

const competitionYears = isPagesDemo ? [2025] as const : [2022, 2023, 2024, 2025, 2026] as const
const competitionQuarters = [1, 2, 3, 4] as const

/** 共享时间索引包含历史期与正式 2026 风险展望期；各业务模式再限制自己的有效年份。 */
export const quarterOptionsVM: readonly QuarterOptionVM[] = competitionYears.flatMap((year) =>
  competitionQuarters.map((quarter) => ({
    id: `${year}-Q${quarter}`,
    label: `${year} Q${quarter}`,
    year,
    quarter,
    forecast: year === 2026,
  })),
)

export const defaultRegionId = isPagesDemo ? 'district-440106' as const : 'guangzhou' as const
export const defaultQuarterId = '2025-Q3' as const

export function resolveConfiguredDataSource(value: string | undefined): DataSourceKind {
  return value === 'mock' || value === 'api' || value === 'processed' ? value : 'processed'
}

/** 默认读取正式 processed 派生资产；mock 与 api 仅通过环境变量显式切换。 */
export const configuredDataSource = resolveConfiguredDataSource(import.meta.env.VITE_DATA_SOURCE)
