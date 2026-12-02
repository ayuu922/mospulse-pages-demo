import type {
  ProcessedDataCapabilityDto,
  ProcessedDataCatalogCategory,
  ProcessedDataCatalogDto,
  ProcessedDataCatalogResourceDto,
  ProcessedDataDictionaryEntryDto,
  ProcessedDataRole,
  ProcessedDataTimeRole,
} from '@/types/processedDataCatalog'
import type {
  DataCenterCapabilityVM,
  DataCenterFieldVM,
  DataCenterPageVM,
  DataCenterResourceVM,
} from '@/types/viewModels/dataCenter'

const categoryLabels: Record<ProcessedDataCatalogCategory, string> = {
  spatial_base: '空间基础',
  monitoring: '监测数据',
  environment: '环境与微生境',
  risk: '风险结果',
  hotspot: '热点分析',
  attribution: '环境归因',
  decision: '决策支持',
  scene: '三维场景',
}

const dataRoleLabels: Record<ProcessedDataRole, string> = {
  source: '源数据',
  derived: '派生数据',
  analysis_result: '分析结果',
  presentation_asset: '展示资产',
}

const timeRoleLabels: Record<ProcessedDataTimeRole, string> = {
  static: '静态空间背景',
  historical: '历史数据',
  quarterly_historical: '历史季度结果',
  future_outlook: '未来风险展望',
  multi_period: '多期结果',
}

const capabilityStatusLabels: Record<ProcessedDataCapabilityDto['status'], string> = {
  enabled: '已启用',
  not_configured: '未配置',
  not_enabled: '未启用',
}

function formatFileSize(fileSizeBytes?: number): string | null {
  if (!fileSizeBytes || fileSizeBytes <= 0) return null
  if (fileSizeBytes < 1024 * 1024) return `${Math.round(fileSizeBytes / 1024)} KB`
  return `${(fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
}

function mapDictionaryEntry(entry: ProcessedDataDictionaryEntryDto): DataCenterFieldVM {
  return {
    dataset: entry.dataset,
    field: entry.field,
    displayName: entry.displayName ?? entry.field,
    dataType: entry.dataType,
    nullable: entry.nullable,
    unit: entry.unit,
    temporalRole: entry.temporalRole,
    source: entry.source,
    description: entry.description,
    example: entry.example ?? '—',
  }
}

function mapResource(resource: ProcessedDataCatalogResourceDto): DataCenterResourceVM {
  return {
    id: resource.resourceId,
    name: resource.name,
    category: resource.category,
    categoryLabel: categoryLabels[resource.category],
    description: resource.description,
    dataRole: resource.dataRole,
    dataRoleLabel: dataRoleLabels[resource.dataRole],
    timeRole: resource.timeRole,
    timeRoleLabel: timeRoleLabels[resource.timeRole],
    timeRange: resource.timeRange,
    spatialScope: resource.spatialScope,
    recordCount: resource.recordCount,
    primaryKey: [...resource.primaryKey],
    primaryKeyLabel: resource.primaryKey.join(' + '),
    format: resource.format,
    source: resource.source,
    qualityStatus: resource.qualityStatus,
    usedBy: [...resource.usedBy],
    fields: resource.fields.map(mapDictionaryEntry),
    limitations: [...resource.limitations],
    fileSizeLabel: formatFileSize(resource.fileSizeBytes),
  }
}

function mapCapability(capability: ProcessedDataCapabilityDto): DataCenterCapabilityVM {
  return {
    ...capability,
    statusLabel: capabilityStatusLabels[capability.status],
  }
}

/** 仅进行 DTO → 页面语义转换，不重算风险、热点、质量或决策规则。 */
export function mapProcessedDataCatalog(dto: ProcessedDataCatalogDto): DataCenterPageVM {
  const resources = dto.resources.map(mapResource)
  const groups = Object.values(categoryLabels).map((label) => {
    const id = (Object.keys(categoryLabels) as ProcessedDataCatalogCategory[]).find(
      (category) => categoryLabels[category] === label,
    )!
    return { id, label, resources: resources.filter((resource) => resource.category === id) }
  }).filter((group) => group.resources.length > 0)

  return {
    title: '数据资源与质量中心',
    description: '查看 MosquitoAI 正式数据资产、字段定义、质量校验与空间能力边界。',
    summary: { ...dto.summary },
    categoryOptions: groups,
    resourceGroups: groups,
    resources,
    qualitySummary: dto.qualityChecks.map((check) => ({ ...check })),
    dataDictionary: dto.dictionary.map(mapDictionaryEntry),
    systemCapabilities: dto.capabilities.map(mapCapability),
    disclaimer: '本页面为只读数据目录。正式数据通过离线可重复流水线生成并经质量校验；在线上传与 IGServer 服务未启用。',
  }
}
