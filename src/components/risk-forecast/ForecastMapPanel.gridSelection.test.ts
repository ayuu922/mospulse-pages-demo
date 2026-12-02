// @vitest-environment jsdom
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MapViewModel } from '@/types/viewModels/map'
import ForecastMapPanel from './ForecastMapPanel.vue'

const RuntimeStub = defineComponent({
  name: 'MapGisWebClientRiskRuntime',
  props: [
    'resetExtent',
    'ariaLabel',
    'districtBoundaries',
    'districtVisible',
    'gridCollection',
    'gridVisible',
    'hotspotCollection',
    'hotspotVisible',
    'poiCollection',
    'poiVisible',
    'selectedGridId',
  ],
  emits: ['select-grid'],
  setup(_, { emit }) {
    return () => h('button', {
      'data-testid': 'runtime-grid-selection',
      type: 'button',
      onClick: () => emit('select-grid', 'R001_C001'),
    })
  },
})

const map: MapViewModel = {
  grids: [],
  geometry: { type: 'FeatureCollection', features: [] },
  labels: [],
  layerGroups: [],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready' },
  defaultSelectedGridId: null,
}

describe('ForecastMapPanel grid selection forwarding', () => {
  it('forwards the Runtime select-grid event without using MapGIS APIs', async () => {
    const wrapper = mount(ForecastMapPanel, {
      props: {
        map,
        dataMode: 'monitoring',
        displayMode: 'risk-level',
        selectedGridId: null,
      },
      global: {
        stubs: {
          BaseMap: {
            template: '<section><slot name="header-actions" /><slot /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></section>',
          },
          MapGisWebClientRiskRuntime: RuntimeStub,
          MapLegend: true,
          MapToolbar: true,
          LayerPanel: true,
        },
      },
    })

    await wrapper.get('[data-testid="runtime-grid-selection"]').trigger('click')

    expect(wrapper.emitted('select-grid')).toEqual([['R001_C001']])
  })
})
