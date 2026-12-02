import { describe, expect, it } from 'vitest'
import { regionOptionsVM } from '@/config/dataSource'
import type {
  GlobalSearchCatalogEntry,
  GlobalSearchDistrictEntry,
  GlobalSearchFeatureMetricEntry,
} from '@/types/globalSearch'
import { globalSearchCatalog } from './globalSearchCatalog'

describe('globalSearchCatalog', () => {
  it('uses a discriminated union for feature/metric and district entries', () => {
    const featureOrMetric = globalSearchCatalog.find((entry) => entry.kind !== 'district')
    const district = globalSearchCatalog.find((entry) => entry.kind === 'district')

    expect(featureOrMetric).toBeDefined()
    expect(district).toBeDefined()

    if (featureOrMetric) {
      const routePath: string = featureOrMetric.routePath
      expect(routePath.startsWith('/')).toBe(true)
    }
    if (district?.kind === 'district') {
      const regionId: GlobalSearchDistrictEntry['regionId'] = district.regionId
      expect(regionId).toMatch(/^district-/)
      expect('routePath' in district).toBe(false)
    }

    const typedEntries: GlobalSearchCatalogEntry[] = [...globalSearchCatalog]
    typedEntries.forEach((entry) => {
      if (entry.kind === 'district') {
        const districtEntry: GlobalSearchDistrictEntry = entry
        expect(districtEntry.regionId).toBeTruthy()
      } else {
        const featureMetricEntry: GlobalSearchFeatureMetricEntry = entry
        expect(featureMetricEntry.routePath).toBeTruthy()
      }
    })
  })

  it('contains only user-visible feature and metric destinations', () => {
    const routePaths = new Set(
      globalSearchCatalog
        .filter((entry): entry is GlobalSearchFeatureMetricEntry => entry.kind !== 'district')
        .map((entry) => entry.routePath),
    )

    expect([...routePaths].sort()).toEqual([
      '/',
      '/about',
      '/ai',
      '/data',
      '/hotspot',
      '/microhabitat',
      '/report',
      '/risk',
      '/scene',
    ].sort())
    expect(globalSearchCatalog.some((entry) => entry.id.includes('scene-webclient'))).toBe(false)
    expect(globalSearchCatalog.some((entry) => entry.id.includes('/dev/'))).toBe(false)
    expect(globalSearchCatalog.some((entry) => 'gridId' in entry)).toBe(false)
    expect(globalSearchCatalog.some((entry) => entry.id.toLowerCase().includes('poi'))).toBe(false)
  })

  it('describes the scene route as a risk-value visualization', () => {
    const sceneEntry = globalSearchCatalog.find((entry) => entry.id === 'feature-scene')

    expect(sceneEntry?.title).toBe('三维风险')
    expect(sceneEntry?.description).toBe('风险值立体展示')
    expect(sceneEntry?.aliases).toContain('三维风险')
    expect(sceneEntry?.aliases).not.toContain('三维场景')
  })

  it('derives exactly the formal district entries from regionOptionsVM', () => {
    const expectedDistrictIds = regionOptionsVM
      .filter((option) => option.id !== 'guangzhou')
      .map((option) => option.id)
    const districtIds = globalSearchCatalog
      .filter((entry): entry is GlobalSearchDistrictEntry => entry.kind === 'district')
      .map((entry) => entry.regionId)

    expect(districtIds).toEqual(expectedDistrictIds)
    expect(districtIds).toHaveLength(11)
    expect(new Set(districtIds).size).toBe(11)
    expect(globalSearchCatalog.filter((entry) => entry.kind === 'district')
      .every((entry) => !('districtCode' in entry) && !('geometry' in entry))).toBe(true)
  })

  it('keeps the approved aliases and explicit stable order', () => {
    const searchableText = globalSearchCatalog
      .flatMap((entry) => [entry.title, ...entry.aliases])
      .join('|')

    for (const token of ['风险', '风险预测', '风险等级', 'Rmax', 'Gi*', 'LISA', 'SHAP', 'PSPNet', 'AI 决策', 'MapGIS', '数据管理', '决策简报', '态势']) {
      expect(searchableText).toContain(token)
    }

    const stableOrders = globalSearchCatalog.map((entry) => entry.stableOrder)
    expect(new Set(stableOrders).size).toBe(stableOrders.length)
    expect(stableOrders.every((order) => Number.isInteger(order))).toBe(true)
  })
})
