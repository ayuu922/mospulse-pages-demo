import { describe, expect, it } from 'vitest'
import type { MapViewModel } from '@/types/viewModels/map'
import { getDataSourceLabel, resolveMapViewModel } from './mapViewModel'

describe('getDataSourceLabel', () => {
  it('区分 mock、processed 与 API，避免正式静态资产被误标为 API', () => {
    expect(getDataSourceLabel('mock')).toBe('前端演示数据')
    expect(getDataSourceLabel('processed')).toBe('正式业务数据')
    expect(getDataSourceLabel('api')).toBe('API 数据源')
  })
})

describe('resolveMapViewModel', () => {
  const map: MapViewModel = {
    grids: [{
      id: 'R001_C001', row: 1, column: 1, fillColor: '#63b8a5',
      title: '测试网格', tooltip: [], riskLevel: 1,
    }],
    labels: [{ id: 'district', label: '测试区', xPercent: 50, yPercent: 50 }],
    layerGroups: [{
      id: 'risk', label: '风险图层', layers: [
        { id: 'risk:grid', label: '风险网格', kind: 'grid', visible: true },
        { id: 'risk:label', label: '区县标注', kind: 'label', visible: true },
      ],
    }],
    legend: { mode: 'discrete', items: [] },
    status: { status: 'ready' },
    defaultSelectedGridId: 'R001_C001',
  }

  it('Runtime模式隐藏图层时保留source数据，只更新图层visible状态', () => {
    const resolved = resolveMapViewModel(
      map,
      'ready',
      null,
      'processed',
      { 'risk:grid': false, 'risk:label': false },
      { preserveLayerData: true },
    )

    expect(resolved.grids).toEqual(map.grids)
    expect(resolved.labels).toEqual(map.labels)
    expect(resolved.layerGroups[0]?.layers.map((layer) => layer.visible)).toEqual([false, false])
  })
})
