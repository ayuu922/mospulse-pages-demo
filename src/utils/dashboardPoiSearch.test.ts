import { describe, expect, it } from 'vitest'
import type { DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import {
  createDashboardPoiSearchIndex,
  dashboardPoiDisplayName,
  normalizeDashboardPoiQuery,
  searchDashboardPoi,
} from './dashboardPoiSearch'

const pois: DashboardPoiVM[] = [
  { poiId: 'school-tianhe', name: '天河实验学校', poiType: 'school', longitude: 113.33, latitude: 23.14, districtId: 'district-440106', districtName: '天河区', gridId: 'R001_C001' },
  { poiId: 'hospital-tianhe', name: '天河医院', poiType: 'hospital', longitude: 113.34, latitude: 23.15, districtId: 'district-440106', districtName: '天河区', gridId: 'R001_C002' },
  { poiId: 'market-yuexiu', name: '越秀市场', poiType: 'market', longitude: 113.27, latitude: 23.13, districtId: 'district-440104', districtName: '越秀区', gridId: 'R001_C003' },
  { poiId: 'hospital-null', name: null, poiType: 'hospital', longitude: 113.35, latitude: 23.16, districtId: 'district-440106', districtName: '天河区', gridId: 'R001_C004' },
]

const catalog: DashboardPoiCatalogVM = {
  totalCount: pois.length,
  typeCounts: { school: 1, hospital: 2, market: 1 },
  districtTypeCounts: {
    guangzhou: { school: 1, hospital: 2, market: 1 },
    'district-440106': { school: 1, hospital: 2, market: 0 },
    'district-440104': { school: 0, hospital: 0, market: 1 },
  },
  pois,
}

describe('dashboardPoiSearch', () => {
  it('使用NFKC、裁剪、折叠空白和中文locale小写规范化查询', () => {
    expect(normalizeDashboardPoiQuery('  ＡＢＣ\u3000学校  ')).toBe('abc 学校')
  })

  it('为null名称提供类型fallback', () => {
    expect(dashboardPoiDisplayName(pois[3]!)).toBe('未命名医院')
  })

  it('按名称完全、前缀、包含、区县和类型匹配排序', () => {
    const index = createDashboardPoiSearchIndex(catalog)

    expect(searchDashboardPoi(index, '天河医院', 'guangzhou')).toEqual([pois[1]])
    expect(searchDashboardPoi(index, '天河', 'guangzhou').map((poi) => poi.poiId)).toEqual([
      'school-tianhe',
      'hospital-tianhe',
      'hospital-null',
    ])
    expect(searchDashboardPoi(index, '医院', 'guangzhou').map((poi) => poi.poiId)).toEqual([
      'hospital-tianhe',
      'hospital-null',
    ])
    expect(searchDashboardPoi(index, '天河 医院', 'guangzhou')).toEqual([pois[1], pois[3]])
    expect(searchDashboardPoi(index, '学校', 'guangzhou')).toEqual([pois[0]])
    expect(searchDashboardPoi(index, '医院', 'district-440106')).toEqual([pois[1], pois[3]])
    expect(searchDashboardPoi(index, '医院', 'district-440104')).toEqual([])
  })

  it('同级结果按sourceIndex稳定排序并最多返回20条', () => {
    const manyPois = Array.from({ length: 25 }, (_, index) => ({
      ...pois[0]!,
      poiId: `school-${index}`,
      name: `学校${index}`,
    }))
    const manyCatalog: DashboardPoiCatalogVM = { ...catalog, totalCount: manyPois.length, pois: manyPois }
    const index = createDashboardPoiSearchIndex(manyCatalog)

    expect(searchDashboardPoi(index, '学校', 'guangzhou')).toHaveLength(20)
    expect(searchDashboardPoi(index, '学校', 'guangzhou').map((poi) => poi.poiId)).toEqual(
      manyPois.slice(0, 20).map((poi) => poi.poiId),
    )
  })

  it('空查询不扫描并返回空结果且不改变索引', () => {
    const index = createDashboardPoiSearchIndex(catalog)
    const before = index.entries.slice()

    expect(searchDashboardPoi(index, '   ', 'guangzhou')).toEqual([])
    expect(index.entries).toEqual(before)
  })
})
