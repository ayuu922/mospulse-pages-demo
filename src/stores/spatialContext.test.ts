import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSpatialContextStore } from './spatialContext'

describe('spatialContext grid reconciliation', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('允许广州市分析范围与区内网格共同存在', () => {
    const store = useSpatialContextStore()
    store.setRegionId('guangzhou')
    store.selectGrid('R098_C041')
    store.reconcileSelectedGrid(['R098_C041', 'R001_C001'])
    expect(store.selectedRegionId).toBe('guangzhou')
    expect(store.selectedGridId).toBe('R098_C041')
  })

  it('区县范围不包含深链网格时沿用既有reconcile回退规则', () => {
    const store = useSpatialContextStore()
    store.setRegionId('district-440104')
    store.selectGrid('R098_C041')
    store.reconcileSelectedGrid(['R001_C001'], 'R001_C001')
    expect(store.selectedGridId).toBe('R001_C001')
  })

  it('region/quarter setters keep default clearing but support explicit grid preservation', () => {
    const store = useSpatialContextStore()
    store.selectGrid('R001_C001')
    store.setRegionId('district-440104')
    expect(store.selectedGridId).toBeNull()

    store.selectGrid('R001_C002')
    store.setQuarterId('2026-Q2', { preserveSelectedGrid: true })
    expect(store.selectedGridId).toBe('R001_C002')
  })

  it('reconciles a preserved grid only when the caller provides the new valid set', () => {
    const store = useSpatialContextStore()
    store.selectGrid('R001_C001')
    store.setRegionId('district-440104', { preserveSelectedGrid: true })
    store.reconcileSelectedGrid(['R001_C002'])
    expect(store.selectedGridId).toBe('R001_C002')
  })
})
