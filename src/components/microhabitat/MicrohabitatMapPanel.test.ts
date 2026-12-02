// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MapViewModel } from '@/types/viewModels/map'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

import MicrohabitatMapPanel from './MicrohabitatMapPanel.vue'

const map: MapViewModel = {
  grids: [{
    id: 'G001',
    row: 1,
    column: 1,
    fillColor: '#4f9187',
    title: 'G001 · 天河区',
    tooltip: [{ id: 'district', label: '所属区县', value: '天河区' }],
  }],
  geometry: {
    type: 'FeatureCollection',
    features: [{
      id: 'G001',
      geometry: {
        type: 'Polygon',
        coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]],
      },
    }],
  },
  labels: [{ id: 'old-label', label: '天河区', xPercent: 50, yPercent: 50 }],
  layerGroups: [{
    id: 'microhabitat-layers',
    label: '环境归因图层',
    layers: [
      { id: 'microhabitat:grid', label: '环境贡献网格', kind: 'grid', visible: true },
      { id: 'microhabitat:label', label: '区县标注', kind: 'label', visible: true },
    ],
  }],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready' },
  defaultSelectedGridId: 'G001',
}

const districtBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [[[113, 23], [113.1, 23], [113.1, 23.1], [113, 23]]],
    },
    properties: { districtId: 'district-440106', districtName: '天河区' },
  }],
}

const runtimeStub = {
  props: ['gridCollection', 'districtBoundaries'],
  template: '<div data-mapgis-webclient-microhabitat-runtime></div>',
}

describe('MicrohabitatMapPanel', () => {
  it('根据页面口径显示季度主导贡献特征或全年主导驱动因素', () => {
    const wrapper = mount(MicrohabitatMapPanel, {
      props: {
        map,
        selectedGridId: 'G001',
        mapMode: 'quarter',
      },
      global: {
        stubs: {
          BaseMap: {
            props: {
              title: String,
              showReadyStatus: { type: Boolean, default: true },
            },
            template: '<section :data-map-title="title" :data-show-ready-status="showReadyStatus ? \'true\' : \'false\'"><slot /><slot name="header-actions" /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></section>',
          },
          MapLegend: true,
          MapStatus: true,
          MapToolbar: true,
          LayerPanel: true,
          MapGisWebClientMicrohabitatRuntime: runtimeStub,
        },
      },
    })

    expect(wrapper.find('[data-map-title]').attributes('data-map-title')).toBe('主导贡献特征空间分布')
    expect(wrapper.get('[data-show-ready-status]').attributes('data-show-ready-status')).toBe('false')
    expect(wrapper.text()).not.toContain('点击网格查看季度解释')
  })

  it('使用 MapGIS runtime 和正式区县边界，不再渲染旧的静态网格/标注 renderer', () => {
    const wrapper = mount(MicrohabitatMapPanel, {
      props: {
        map,
        selectedGridId: 'G001',
        districtBoundaries,
      },
      global: {
        stubs: {
          BaseMap: {
            template: '<section><slot /><slot name="header-actions" /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></section>',
          },
          MapLegend: true,
          MapStatus: true,
          MapToolbar: true,
          LayerPanel: true,
          MapGisWebClientMicrohabitatRuntime: runtimeStub,
        },
      },
    })

    const runtime = wrapper.findComponent(runtimeStub)
    expect(runtime.exists()).toBe(true)
    expect(runtime.props('gridCollection')).toMatchObject({
      type: 'FeatureCollection',
      features: [expect.objectContaining({ id: 'G001' })],
    })
    expect(runtime.props('districtBoundaries')).toMatchObject(districtBoundaries)
    expect(wrapper.find('[data-mapgis-webclient-microhabitat-runtime]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('颜色表示局部贡献强度，不表示风险等级')
  })
})
