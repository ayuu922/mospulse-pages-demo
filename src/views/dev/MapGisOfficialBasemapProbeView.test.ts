// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const runtime = vi.hoisted(() => ({
  create: vi.fn(),
  destroy: vi.fn(),
  resize: vi.fn(),
  flyTo: vi.fn(),
  resetView: vi.fn(),
  switchBasemap: vi.fn(),
}))

const createRuntime = vi.hoisted(() => vi.fn(() => runtime))

vi.mock('@/map/mapGisWebClientRuntime', () => ({
  createMapGisWebClientRuntime: createRuntime,
}))

vi.mock('@/config/mapGisWebClient', () => ({
  resolveMapGisWebClientConfig: () => ({
    baseUrl: '/',
    defaultBasemapId: 'standard',
    tokenKey: 'tk',
    tokenValue: 'fixture-value',
    spatialReferenceWkid: 4326,
    configured: true,
    basemaps: {
      standard: { id: 'standard', label: '标准地图', layers: [{ id: 'vec', url: 'https://example.test/vec_c/wmts' }, { id: 'cva', url: 'https://example.test/cva_c/wmts' }] },
      imagery: { id: 'imagery', label: '影像地图', layers: [{ id: 'img', url: 'https://example.test/img_c/wmts' }, { id: 'cia', url: 'https://example.test/cia_c/wmts' }] },
    },
  }),
}))

class FakeResizeObserver {
  observe = vi.fn()
  disconnect = vi.fn()
  constructor(_callback: ResizeObserverCallback) {}
}

vi.stubGlobal('ResizeObserver', FakeResizeObserver)

import MapGisOfficialBasemapProbeView from './MapGisOfficialBasemapProbeView.vue'

describe('MapGisOfficialBasemapProbeView', () => {
  beforeEach(() => {
    createRuntime.mockClear()
    Object.values(runtime).forEach((method) => method.mockClear())
  })

  it('默认用标准底图创建一次Runtime并展示双底图配置', () => {
    const wrapper = mount(MapGisOfficialBasemapProbeView)

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(runtime.create.mock.calls[0]?.[0]).toMatchObject({
      defaultBasemapId: 'standard',
      tokenValue: 'fixture-value',
    })
    expect(wrapper.get('[data-basemap-id]').attributes('data-basemap-id')).toBe('standard')
    expect(wrapper.text()).toContain('vec_c + cva_c')
    expect(wrapper.text()).toContain('img_c + cia_c')
  })

  it('点击影像地图只切换basemap且不创建第二个Runtime或复位视图', async () => {
    const wrapper = mount(MapGisOfficialBasemapProbeView)

    await wrapper.get('[data-basemap-switch="imagery"]').trigger('click')

    expect(runtime.switchBasemap).toHaveBeenCalledOnce()
    expect(runtime.switchBasemap).toHaveBeenCalledWith('imagery')
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.resetView).not.toHaveBeenCalled()
    expect(runtime.flyTo).not.toHaveBeenCalled()
    expect(wrapper.get('[data-basemap-id]').attributes('data-basemap-id')).toBe('imagery')

    wrapper.unmount()
    expect(runtime.destroy).toHaveBeenCalledOnce()
  })
})
