// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'

const { loadRiskScene } = vi.hoisted(() => ({ loadRiskScene: vi.fn<(query: unknown) => Promise<unknown>>() }))
vi.mock('@/adapters', () => ({ dataAdapter: { loadRiskScene } }))
import RiskSceneView from './RiskSceneView.vue'

function page(year = 2025): RiskScenePageVM {
  return {
    semantics: {
      periodType: year === 2026 ? 'future_outlook' : 'historical_reconstruction',
      periodLabel: year === 2026 ? '2026风险展望' : '历史风险重建',
      sourceNote: year === 2026 ? '预防性部署参考' : '保留实际监测值并空间补齐',
    },
    regionOptions: [],
    gridGeometry: { type: 'FeatureCollection', features: [{ id: 'R001_C001', geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] } }] },
    grids: [{
      gridId: 'R001_C001', row: 1, column: 1, longitude: 113.005, latitude: 23.005,
      districtId: 'district-440115', districtName: '南沙区', riskValue: 3.2, riskLevel: 4,
      gistarClass: 'not_significant', formalHotspot: false, lisaCluster: 'NS',
      candidatePriority: { key: 'high_priority_inspection', label: '高优先级核查', officialDisposition: false },
    }],
    hotspotSummary: { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 },
    selectedGrid: null,
    pois: [],
    districtBoundaries: { type: 'FeatureCollection', features: [] },
  }
}

function mountView() {
  return mount(RiskSceneView, {
    global: {
      plugins: [createPinia()],
      stubs: {
        'el-icon': true,
        'el-button': { template: '<button><slot /></button>' },
        'el-button-group': { template: '<div><slot /></div>' },
        'el-select': { template: '<div><slot /></div>' },
        'el-option': true,
        RouterLink: { props: ['to'], template: '<a class="scene-route-link" :data-to="JSON.stringify(to)"><slot /></a>' },
        MapStatus: { props: ['status'], template: '<div class="status-stub">{{ status?.message }}</div>' },
        MapGisRiskSceneRuntime: { props: ['gridCollection', 'selectedGridId', 'presentationMode'], emits: ['select-grid'], template: '<button class="runtime-stub" @click="$emit(\'select-grid\', \'R001_C001\')">{{ gridCollection.features.length }} {{ presentationMode }}</button>', methods: { resetView() {} } },
        SceneControlPanel: true,
        SceneSummaryStrip: true,
        SceneGridDetail: { props: ['grid'], template: '<div class="detail-stub">{{ grid?.candidatePriority.label ?? \'none\' }}</div>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  loadRiskScene.mockReset()
  loadRiskScene.mockResolvedValue(createReadyResult(page(), 'processed'))
})

describe('RiskSceneView formal MapGIS scene', () => {
  it('正式processed页面使用MapGIS Runtime且不再挂载legacy SVG', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.find('.runtime-stub').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('前端演示场景')
    expect(wrapper.findComponent({ name: 'IsometricRiskScene' }).exists()).toBe(false)
  })

  it('地图点击复用selectedGridId并展示候选核查非官方语义', async () => {
    const wrapper = mountView()
    await flushPromises()
    await wrapper.get('.runtime-stub').trigger('click')
    expect(useSpatialContextStore().selectedGridId).toBe('R001_C001')
    expect(wrapper.get('.detail-stub').text()).toContain('高优先级核查')
  })

  it('2026只展示风险展望语义且不出现SHAP、环境归因或drivers', async () => {
    loadRiskScene.mockResolvedValue(createReadyResult(page(2026), 'processed'))
    const store = useSpatialContextStore()
    store.setQuarterId('2026-Q2')
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('2026风险展望')
    expect(wrapper.text()).not.toMatch(/SHAP|环境归因|drivers|主要驱动因素/)
  })

  it('加载期间仍保留单一Runtime但清空旧正式属性', async () => {
    let resolveSecond: ((value: unknown) => void) | undefined
    loadRiskScene
      .mockResolvedValueOnce(createReadyResult(page(), 'processed'))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve }))
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.get('.runtime-stub').text()).toContain('1')
    useSpatialContextStore().setQuarterId('2025-Q4')
    await flushPromises()
    expect(wrapper.findAll('.runtime-stub')).toHaveLength(1)
    expect(wrapper.get('.runtime-stub').text()).toContain('0')
    resolveSecond?.(createReadyResult(page(), 'processed'))
  })

  it('返回二维风险与热点页面时保留最新四个空间上下文字段', async () => {
    const wrapper = mountView()
    await flushPromises()
    const store = useSpatialContextStore()
    store.selectGrid('R001_C001')
    await flushPromises()

    const links = wrapper.findAll('.scene-route-link')
    expect(links).toHaveLength(2)
    links.forEach((link) => {
      const target = link.attributes('data-to') ?? ''
      expect(target).toContain('"year":"2025"')
      expect(target).toContain('"quarter":"3"')
      expect(target).toContain('"region":"guangzhou"')
      expect(target).toContain('"grid":"R001_C001"')
      expect(target).not.toContain('address')
    })
  })
})
