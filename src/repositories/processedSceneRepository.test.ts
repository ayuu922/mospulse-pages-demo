import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createProcessedSceneRepository } from './processedSceneRepository'

const manifest = {
  schemaVersion: 'mosquitoai_processed_scene_v1',
  gridCount: 1,
  periodCount: 20,
  districtCount: 1,
  poiCount: 1,
  poiTypeCounts: { school: 1, hospital: 0, market: 0 },
  availableYears: [2022, 2023, 2024, 2025, 2026],
  availableQuarters: [1, 2, 3, 4],
  regions: [{ id: 'guangzhou', label: '广州市', districtCode: null }],
  geometryFile: '/processed-data/risk/grid-base.geojson',
  periodFiles: { '2025-Q3': 'period/2025-q3.json', '2026-Q2': 'period/2026-q2.json' },
  poiFile: 'poi.json',
  districtBoundaryFile: 'district-boundaries.geojson',
  generatedFrom: {},
}

const period = {
  columns: ['year', 'quarter', 'grid_id', 'district_code', 'risk_value'],
  rows: [[2025, 3, 'R001_C001', '440115', 1.2]],
}
const geometry = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { grid_id: 'R001_C001' }, geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] } }],
}
const poi = {
  columns: ['poi_id', 'poi_type', 'name', 'wgs84_lon', 'wgs84_lat', 'district_code', 'grid_id'],
  rows: [['school:1', 'school', '正式学校', 113.005, 23.005, '440115', 'R001_C001']],
}
const boundaries = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { districtId: 'district-440115', districtName: '南沙区' }, geometry: geometry.features[0]!.geometry }],
}

describe('createProcessedSceneRepository', () => {
  it('只加载当前时间片并缓存geometry、POI和区县边界', async () => {
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url.endsWith('manifest.json')) return manifest
      if (url.endsWith('grid-base.geojson')) return geometry
      if (url.endsWith('poi.json')) return poi
      if (url.endsWith('district-boundaries.geojson')) return boundaries
      if (url.includes('/period/')) return period
      throw new Error(`unexpected ${url}`)
    })
    const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', loader)

    await repository.loadDataset(2025, 3)
    await repository.loadDataset(2025, 3)

    expect(loader.mock.calls.filter(([url]) => String(url).includes('/period/'))).toHaveLength(1)
    expect(loader.mock.calls.some(([url]) => String(url).includes('/decision/grid/'))).toBe(false)
  })

  it('正式分片缺失时抛出错误而不是构造空事实', async () => {
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url.endsWith('manifest.json')) return manifest
      throw new Error(`unexpected ${url}`)
    })
    const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', loader)

    await expect(repository.loadDataset(2024, 4)).rejects.toThrow('Scene清单缺少 2024-Q4 分片')
  })

  it('loadPoiCatalog只请求manifest和poi并缓存成功Promise', async () => {
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url.endsWith('manifest.json')) return manifest
      if (url.endsWith('poi.json')) return poi
      throw new Error(`unexpected ${url}`)
    })
    const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', loader)

    const first = await repository.loadPoiCatalog()
    const second = await repository.loadPoiCatalog()

    expect(first.pois).toHaveLength(1)
    expect(second).toBe(first)
    expect(loader.mock.calls.map(([url]) => String(url))).toEqual([
      '/processed-data/scene/manifest.json',
      '/processed-data/scene/poi.json',
    ])
  })

  it('loadPoiCatalog失败后移除poi缓存并允许主动重试', async () => {
    let poiAttempt = 0
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url.endsWith('manifest.json')) return manifest
      if (url.endsWith('poi.json')) {
        poiAttempt += 1
        if (poiAttempt === 1) throw new Error('temporary POI failure')
        return poi
      }
      throw new Error(`unexpected ${url}`)
    })
    const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', loader)

    await expect(repository.loadPoiCatalog()).rejects.toThrow('temporary POI failure')
    const retried = await repository.loadPoiCatalog()

    expect(retried.pois).toHaveLength(1)
    expect(loader.mock.calls.map(([url]) => String(url))).toEqual([
      '/processed-data/scene/manifest.json',
      '/processed-data/scene/poi.json',
      '/processed-data/scene/poi.json',
    ])
  })

  it('正式POI资产满足数量、类型、区县、坐标和grid_id契约', async () => {
    const publicRoot = resolve(process.cwd(), 'public')
    const assetLoader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      const file = url.replace(/^\//, '')
      return JSON.parse(readFileSync(resolve(publicRoot, file), 'utf8')) as unknown
    })
    const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', assetLoader)

    const catalog = await repository.loadPoiCatalog()
    const ids = new Set(catalog.pois.map((item) => item.poi_id))
    const districtCodes = new Set(catalog.pois.map((item) => item.district_code))

    expect(catalog.pois).toHaveLength(11_820)
    expect(catalog.manifest.poiCount).toBe(11_820)
    expect(catalog.manifest.poiTypeCounts).toEqual({ school: 7_983, hospital: 1_807, market: 2_030 })
    expect(ids.size).toBe(11_820)
    expect(districtCodes.size).toBe(11)
    expect(catalog.pois.every((item) => Number.isFinite(item.wgs84_lon) && Number.isFinite(item.wgs84_lat))).toBe(true)
    expect(catalog.pois.every((item) => item.grid_id.trim().length > 0)).toBe(true)
    expect(assetLoader.mock.calls.map(([url]) => String(url))).toEqual([
      '/processed-data/scene/manifest.json',
      '/processed-data/scene/poi.json',
    ])
  })
})
