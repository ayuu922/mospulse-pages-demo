import { describe, expect, it, vi } from 'vitest'
import type { MapGisDashboardRuntimeOptions } from './mapGisDashboardRuntime'
import type { MapGisCesiumDashboardRuntime } from './mapGisCesiumDashboardRuntime'
import type { MapToolAction } from '@/types/viewModels/map'
import { createMapGisHomepageRuntime } from './mapGisHomepageRuntime'

type RuntimeKind = 'cesium' | 'webclient-2d'

function createFakeRuntime(kind: RuntimeKind) {
  const handle = {
    runtimeKind: kind,
    options: null as MapGisDashboardRuntimeOptions | null,
    create: vi.fn(async (runtimeOptions: MapGisDashboardRuntimeOptions) => {
      handle.options = runtimeOptions
      runtimeOptions.onStateChange?.('ready')
    }),
    destroy: vi.fn(),
    updateGridCollection: vi.fn(async () => undefined),
    setMode: vi.fn(async () => undefined),
    setSelectedGrid: vi.fn(),
    setSelectedPoi: vi.fn(),
    zoom: 8,
    applyMapTool: vi.fn(async (action: MapToolAction) => {
      if (action === 'zoom-in') handle.zoom += 1
      if (action === 'zoom-out') handle.zoom = Math.max(1, handle.zoom - 1)
    }),
    resetView: vi.fn(async () => undefined),
    locateGrid: vi.fn(async () => {
      handle.zoom = 10
      return true
    }),
    capturePng: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
    resize: vi.fn(),
  }
  return handle
}

const options: MapGisDashboardRuntimeOptions = {
  viewId: 'homepage-map',
  basemap: { id: 'standard', label: '标准地图', layers: [] },
  tokenKey: 'tk', tokenValue: null, spatialReferenceWkid: 4326,
  resetExtent: { xmin: 112, ymin: 22, xmax: 114, ymax: 24 },
  collection: { type: 'FeatureCollection', features: [] },
  mode: 'risk-level' as const,
  selectedGridId: null,
  selectedPoi: null,
}

describe('mapGisHomepageRuntime', () => {
  it('uses Cesium as the primary runtime and keeps the public contract', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    const stateChange = vi.fn()
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create({ ...options, onStateChange: stateChange })

    expect(homepage.runtimeKind).toBe('cesium')
    expect(cesium.create).toHaveBeenCalledOnce()
    expect(fallback.create).not.toHaveBeenCalled()
    expect(stateChange).toHaveBeenCalledWith('ready', undefined)
    homepage.resize()
    expect(cesium.resize).toHaveBeenCalledOnce()
  })

  it('destroys Cesium before creating one fallback runtime and ignores stale callbacks', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    const stateChange = vi.fn()
    const onGridSelected = vi.fn()
    const order: string[] = []
    cesium.destroy.mockImplementation(() => { order.push('cesium-destroy') })
    fallback.create.mockImplementation(async (runtimeOptions) => {
      order.push('fallback-create')
      fallback.options = runtimeOptions
      runtimeOptions.onStateChange?.('ready')
    })
    cesium.create.mockImplementation(async (runtimeOptions) => {
      cesium.options = runtimeOptions
      runtimeOptions.onStateChange?.('creating')
      throw new Error('Cesium unavailable')
    })
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create({ ...options, onStateChange: stateChange, onGridSelected })

    expect(homepage.runtimeKind).toBe('webclient-2d')
    expect(cesium.destroy).toHaveBeenCalledOnce()
    expect(order).toEqual(['cesium-destroy', 'fallback-create'])
    expect(stateChange).toHaveBeenCalledWith('degraded', expect.stringContaining('Cesium'))

    cesium.options?.onGridSelected?.('stale-grid')
    fallback.options?.onGridSelected?.('fallback-grid')
    expect(onGridSelected).toHaveBeenCalledTimes(1)
    expect(onGridSelected).toHaveBeenCalledWith('fallback-grid')
  })

  it('falls back on an update failure and reports a second fallback failure as error', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    cesium.updateGridCollection.mockRejectedValueOnce(new Error('SceneView update failed'))
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })
    await homepage.create(options)

    await homepage.updateGridCollection(options.collection)
    expect(cesium.destroy).toHaveBeenCalledOnce()
    expect(fallback.create).toHaveBeenCalledOnce()
    expect(homepage.runtimeKind).toBe('webclient-2d')

    const operationPrimary = createFakeRuntime('cesium')
    const operationFallback = createFakeRuntime('webclient-2d')
    const operationStateChange = vi.fn()
    operationPrimary.updateGridCollection.mockRejectedValueOnce(new Error('primary update failed'))
    operationFallback.updateGridCollection.mockRejectedValueOnce(new Error('fallback update failed'))
    const operationHomepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => operationPrimary as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => operationFallback,
    })
    await operationHomepage.create({ ...options, onStateChange: operationStateChange })
    await expect(operationHomepage.updateGridCollection(options.collection)).rejects.toThrow('fallback update failed')
    expect(operationStateChange).toHaveBeenCalledWith('error', expect.stringContaining('二维降级运行时'))

    const failedPrimary = createFakeRuntime('cesium')
    const failedFallback = createFakeRuntime('webclient-2d')
    failedPrimary.create.mockRejectedValueOnce(new Error('primary failed'))
    failedFallback.create.mockRejectedValueOnce(new Error('fallback failed'))
    const stateChange = vi.fn()
    const failedHomepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => failedPrimary as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => failedFallback,
    })
    await expect(failedHomepage.create({ ...options, onStateChange: stateChange })).rejects.toThrow('fallback failed')
    expect(stateChange).toHaveBeenCalledWith('error', expect.stringContaining('二维'))
  })

  it('keeps the final zoom at 10 after a successful grid location', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create(options)
    expect(cesium.zoom).toBe(8)
    await expect(homepage.locateGrid('grid-1')).resolves.toBe(true)

    expect(cesium.locateGrid).toHaveBeenCalledWith('grid-1')
    expect(cesium.zoom).toBe(10)
  })

  it('does not zoom when locating a grid returns false', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    cesium.locateGrid.mockResolvedValueOnce(false)
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create(options)
    await expect(homepage.locateGrid('missing-grid')).resolves.toBe(false)

    expect(cesium.zoom).toBe(8)
    expect(cesium.applyMapTool).not.toHaveBeenCalled()
    expect(fallback.applyMapTool).not.toHaveBeenCalled()
  })

  it('keeps the final zoom at 10 after Cesium falls back to 2D', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    cesium.locateGrid.mockRejectedValueOnce(new Error('Cesium locate failed'))
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create(options)
    await expect(homepage.locateGrid('grid-2')).resolves.toBe(true)

    expect(fallback.locateGrid).toHaveBeenCalledWith('grid-2')
    expect(fallback.zoom).toBe(10)
  })

  it('keeps ordinary map tools and reset behavior unchanged', async () => {
    const cesium = createFakeRuntime('cesium')
    const fallback = createFakeRuntime('webclient-2d')
    const homepage = createMapGisHomepageRuntime({
      createCesiumRuntime: () => cesium as unknown as MapGisCesiumDashboardRuntime,
      createFallbackRuntime: () => fallback,
    })

    await homepage.create(options)
    await homepage.applyMapTool('zoom-in')
    await homepage.resetView()

    expect(cesium.applyMapTool).toHaveBeenCalledTimes(1)
    expect(cesium.applyMapTool).toHaveBeenCalledWith('zoom-in')
    expect(cesium.zoom).toBe(9)
    expect(cesium.resetView).toHaveBeenCalledOnce()
    expect(fallback.applyMapTool).not.toHaveBeenCalled()
  })
})
