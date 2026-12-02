import { describe, expect, it } from 'vitest'
import type { ProcessedDataCatalogDto } from '@/types/processedDataCatalog'
import { mapProcessedDataCatalog } from './processedDataCatalogMapper'

const catalog: ProcessedDataCatalogDto = {
  schemaVersion: 'mosquitoai_processed_data_catalog_v1',
  generatedAt: '2026-08-15T00:00:00.000Z',
  summary: {
    resourceCount: 3,
    totalRecords: 167_196,
    gridCount: 7866,
    districtCount: 11,
    qualityPassCount: 3,
    qualityFailCount: 0,
  },
  resources: [
    {
      resourceId: 'grid_base',
      name: '统一分析网格',
      category: 'spatial_base',
      description: 'Mask 有效网格及区县归属',
      dataRole: 'source',
      timeRole: 'static',
      timeRange: '静态空间基准',
      spatialScope: '广州全市 11 个区县',
      recordCount: 7866,
      primaryKey: ['grid_id'],
      format: 'CSV / GeoJSON',
      source: 'data/processed/grid_base.csv',
      qualityStatus: 'PASS',
      usedBy: ['首页', '风险分析', 'MapGIS 场景'],
      fields: [
        {
          dataset: 'grid_base',
          field: 'grid_id',
          displayName: '网格编号',
          dataType: 'string',
          nullable: false,
          unit: null,
          temporalRole: 'static',
          source: '统一 mask 网格',
          description: '统一网格主键',
          example: 'R001_C001',
        },
      ],
      limitations: ['名义约 1 km 网格，不重新建立严格规则网格'],
    },
    {
      resourceId: 'risk_reconstruction_grid_quarter',
      name: '历史风险重建',
      category: 'risk',
      description: '实际监测值与空间模型补齐组成的历史风险面',
      dataRole: 'analysis_result',
      timeRole: 'quarterly_historical',
      timeRange: '2022—2025，Q1—Q4',
      spatialScope: '广州全市有效网格',
      recordCount: 125_856,
      primaryKey: ['year', 'quarter', 'grid_id'],
      format: 'CSV',
      source: 'data/processed/reconstruction/risk_reconstruction_grid_quarter.csv',
      qualityStatus: 'PASS',
      usedBy: ['风险预测中心', '热点分析'],
      fields: [],
      limitations: ['2022—2025 历史风险重建，不是未来预测'],
    },
    {
      resourceId: 'risk_outlook_2026_quarter',
      name: '2026 风险展望',
      category: 'risk',
      description: '基于历史风险状态的 2026 风险展望',
      dataRole: 'analysis_result',
      timeRole: 'future_outlook',
      timeRange: '2026，Q1—Q4',
      spatialScope: '广州全市有效网格',
      recordCount: 31_464,
      primaryKey: ['year', 'quarter', 'grid_id'],
      format: 'CSV',
      source: 'data/processed/outlook/risk_outlook_2026_quarter.csv',
      qualityStatus: 'PASS',
      usedBy: ['风险预测中心', 'MapGIS 场景'],
      fields: [],
      limitations: ['风险展望，不表示 2026 实时监测或精准动态预测'],
    },
  ],
  qualityChecks: [
    { id: 'grid-count', label: '有效网格数', status: 'PASS', detail: '7,866 个', source: 'data_quality_report.md' },
    { id: 'dictionary', label: '字段字典', status: 'PASS', detail: '使用正式数据字典', source: 'data_dictionary.csv' },
  ],
  dictionary: [
    {
      dataset: 'grid_features',
      field: 'fvc',
      displayName: '植被覆盖度',
      dataType: 'number',
      nullable: false,
      unit: '%',
      temporalRole: 'climatology',
      source: '中国区域 250 m FVC 数据集',
      description: '季度多年平均 FVC',
      example: '42.5',
    },
  ],
  capabilities: [
    { id: 'mapgis-client', label: 'MapGIS Client 可视化', status: 'enabled', detail: '本地 GeoJSON 与 MapGIS Runtime 可用' },
    { id: 'igserver', label: 'MapGIS IGServer', status: 'not_configured', detail: '比赛版未配置服务地址' },
    { id: 'upload', label: '在线上传', status: 'not_enabled', detail: '采用离线生成的标准化数据资产' },
  ],
}

describe('processedDataCatalogMapper', () => {
  it('maps formal resource roles and temporal semantics without changing source facts', () => {
    const page = mapProcessedDataCatalog(catalog)
    const outlook = page.resources.find((item) => item.id === 'risk_outlook_2026_quarter')

    expect(outlook?.timeRoleLabel).toBe('未来风险展望')
    expect(outlook?.timeRange).toBe('2026，Q1—Q4')
    expect(outlook?.dataRoleLabel).toBe('分析结果')
    expect(outlook?.limitations.join('')).toContain('不表示 2026 实时监测')
  })

  it('uses official field names and exposes fvc rather than legacy aliases', () => {
    const page = mapProcessedDataCatalog(catalog)

    expect(page.dataDictionary[0]).toMatchObject({ field: 'fvc', displayName: '植被覆盖度' })
    expect(page.dataDictionary.some((item) => item.field === 'FCV')).toBe(false)
    expect(page.dataDictionary.some((item) => item.field === 'precip_sum')).toBe(false)
  })

  it('maps quality and service capabilities to truthful statuses', () => {
    const page = mapProcessedDataCatalog(catalog)

    expect(page.qualitySummary.every((item) => ['PASS', 'FAIL'].includes(item.status))).toBe(true)
    expect(page.systemCapabilities.find((item) => item.id === 'igserver')?.status).toBe('not_configured')
    expect(page.systemCapabilities.find((item) => item.id === 'upload')?.status).toBe('not_enabled')
  })

  it('derives summary values from the catalog DTO', () => {
    const page = mapProcessedDataCatalog(catalog)

    expect(page.summary.resourceCount).toBe(3)
    expect(page.summary.gridCount).toBe(7866)
    expect(page.summary.totalRecords).toBe(167_196)
  })
})
