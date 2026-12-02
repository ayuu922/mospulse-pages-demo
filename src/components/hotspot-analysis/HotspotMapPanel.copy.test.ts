// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MapViewModel } from '@/types/viewModels/map'
import HotspotMapPanel from './HotspotMapPanel.vue'

const map: MapViewModel = {
  grids: [{
    id: 'G001',
    row: 1,
    column: 1,
    fillColor: '#e8645d',
    title: 'G001',
    tooltip: [{ id: 'district', label: '所属区县', value: '天河区' }],
  }],
  geometry: {
    type: 'FeatureCollection',
    features: [{
      id: 'G001',
      geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]] },
    }],
  },
  labels: [],
  layerGroups: [{
    id: 'hotspot-layers',
    label: '热点分析图层',
    layers: [
      { id: 'hotspot:grid', label: '热点统计网格', kind: 'grid', visible: true },
      { id: 'hotspot:label', label: '区县边界', kind: 'label', visible: true },
    ],
  }],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready', title: '就绪' },
  defaultSelectedGridId: 'G001',
}

describe('HotspotMapPanel copy contract', () => {
  it('保留地图标题和热点变化重心数值，不接受静态假比例尺', () => {
    const wrapper = mount(HotspotMapPanel, {
      props: {
        map,
        mode: 'migration',
        selectedGridId: 'G001',
        centroidChange: {
          fromLabel: '越秀区',
          toLabel: '南沙区',
          fromXPercent: 20,
          fromYPercent: 30,
          toXPercent: 70,
          toYPercent: 80,
          distanceKm: 12.3,
          semantics: '风险热点空间重心变化',
        },
      },
      global: {
        stubs: {
          BaseMap: {
            props: {
              title: String,
              subtitle: String,
              showReadyStatus: { type: Boolean, default: true },
            },
            template: '<section :data-show-ready-status="showReadyStatus ? \'true\' : \'false\'"><header><h2 v-if="title">{{ title }}</h2><p v-if="subtitle" class="base-map-subtitle">{{ subtitle }}</p><slot name="header-actions" /></header><div><slot /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></div></section>',
          },
          MapGisWebClientHotspotRuntime: { template: '<div data-map-runtime-stub />' },
          MapLegend: true,
          MapToolbar: true,
          LayerPanel: true,
          MapStatus: true,
        },
      },
    })

    expect(wrapper.get('h2').text()).toBe('热点空间变化地图')
    expect(wrapper.get('[data-show-ready-status]').attributes('data-show-ready-status')).toBe('false')
    expect(wrapper.find('.base-map-subtitle').exists()).toBe(false)
    expect(wrapper.find('.map-hint').exists()).toBe(false)
    expect(wrapper.find('.map-scale').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('0　5　10 km')
    expect(wrapper.text()).toContain('12.3 km')
  })

  it('把区县边界图层的显隐状态传给运行时，不再读取区县标注入口', () => {
    const boundaryMap: MapViewModel = {
      ...map,
      layerGroups: [{
        ...map.layerGroups[0]!,
        layers: [
          map.layerGroups[0]!.layers[0]!,
          { id: 'hotspot:districts', label: '区县边界', kind: 'label', visible: false },
        ],
      }],
    }
    const wrapper = mount(HotspotMapPanel, {
      props: {
        map: boundaryMap,
        mode: 'gi-star',
        selectedGridId: null,
      },
      global: {
        stubs: {
          BaseMap: {
            template: '<section><slot /><slot name="layers" /></section>',
          },
          MapGisWebClientHotspotRuntime: {
            props: ['districtVisible'],
            template: '<div data-map-runtime-stub :data-district-visible="districtVisible ? \'true\' : \'false\'" />',
          },
          LayerPanel: {
            props: ['groups'],
            template: '<div data-layer-panel :data-district-id="groups[0].layers[1].id" />',
          },
          MapLegend: true,
          MapToolbar: true,
        },
      },
    })

    expect(wrapper.find('[data-map-runtime-stub]').attributes('data-district-visible')).toBe('false')
    expect(wrapper.find('[data-layer-panel]').attributes('data-district-id')).toBe('hotspot:districts')
  })
})
