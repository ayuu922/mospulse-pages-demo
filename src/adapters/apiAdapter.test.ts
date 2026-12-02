import { describe, expect, it, vi } from 'vitest'
import type { DashboardPoiCatalogVM } from '@/types/viewModels/dashboard'
import { createReadyResult } from './dataAdapter'
import { createApiAdapter } from './apiAdapter'

const catalog: DashboardPoiCatalogVM = {
  totalCount: 0,
  typeCounts: { school: 0, hospital: 0, market: 0 },
  districtTypeCounts: { guangzhou: { school: 0, hospital: 0, market: 0 } },
  pois: [],
}

describe('createApiAdapter Dashboard POI loader', () => {
  it('使用注入loader返回ready Catalog', async () => {
    const loadDashboardPoiCatalog = vi.fn(async () => createReadyResult(catalog, 'api'))

    await expect(createApiAdapter({ loadDashboardPoiCatalog }).loadDashboardPoiCatalog()).resolves.toMatchObject({
      status: 'ready',
      data: catalog,
    })
    expect(loadDashboardPoiCatalog).toHaveBeenCalledTimes(1)
  })

  it('未配置loader时明确返回offline而不是伪造POI', async () => {
    await expect(createApiAdapter().loadDashboardPoiCatalog()).resolves.toMatchObject({
      status: 'offline',
      data: null,
    })
  })
})
