// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { ProcessedReportDataset } from '@/types/processedReport'

const { loadReport } = vi.hoisted(() => ({ loadReport: vi.fn() }))

vi.mock('@/generated/processedReportManifest', () => ({ processedReportAssetManifestUrl: '/report/manifest.json' }))
vi.mock('@/repositories/processedReportRepository', () => ({
  createProcessedReportRepository: () => ({ load: loadReport }),
}))

import DecisionBriefView from './DecisionBriefView.vue'

const decisionBriefSource = readFileSync(join(process.cwd(), 'src', 'views', 'DecisionBriefView.vue'), 'utf8')

function reportDataset(year: 2025 | 2026, selectedGrid = true, persistenceStatus: 'persistent' | 'new' = 'persistent'): ProcessedReportDataset {
  const future = year === 2026
  const region = Object.assign(
    { district_code: '440115', district: '南沙区', grid_count: 7866, risk_mean: 1.2, risk_max: 4.1, risk_level_4_count: 5, formal_hotspot_count: 35, hotspot_population: 177707.273, hotspot_poi_total: 121, top_priority_grids: [] },
    { hotspot_school_count: 68, hotspot_hospital_count: 23, hotspot_market_count: 30 },
  )
  return {
    regions: [region],
    selectedGrid: selectedGrid ? {
      year, quarter: 2, grid_id: future ? 'R087_C036' : 'R098_C041', district_code: '440115', district: '南沙区',
      risk_value: 4.1, risk_level: 'Ⅳ', risk_source: future ? 'future_outlook' : 'historical_reconstruction',
      value_source: future ? null : 'observed', hotspot_class: 'hotspot_99', is_formal_hotspot: true,
      lisa_cluster: 'HH', persistence_status: persistenceStatus, population_count: 1234, poi_school_count: 1,
      poi_hospital_count: 1, poi_market_count: 1, poi_total_count: 4,
      decision_priority: { key: 'high_priority_inspection', label: '高优先级核查', meaning: '候选核查排序参考' },
      actions: Array.from({ length: 6 }, (_, index) => ({ action_id: `ACTION_VERIFY_FIELD_RISK_${index}`, title: `现场风险核实${index + 1}`, description: '核实当前风险事实' })),
      limitations: future ? ['LIMIT_NO_2026_ATTRIBUTION'] : [], provenance: ['risk:test'],
      microhabitat: { water_accumulated: 2 }, attribution: future ? null : [{ label: 'water_artificial', strength: 0.8, direction: 'higher' }],
    } : null,
  }
}

function mountView(configureStore: (store: ReturnType<typeof useSpatialContextStore>) => void = () => undefined) {
  const pinia = createPinia()
  setActivePinia(pinia)
  configureStore(useSpatialContextStore(pinia))
  return mount(DecisionBriefView, {
    global: {
      plugins: [pinia],
      stubs: {
        RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
        'el-icon': true,
        'el-button': { props: ['disabled'], emits: ['click'], template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>' },
        'el-result': { props: ['title', 'subTitle'], template: '<section class="result-stub"><h2>{{ title }}</h2><p>{{ subTitle }}</p><slot name="extra" /></section>' },
      },
    },
  })
}

describe('DecisionBriefView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    loadReport.mockReset()
  })

  it('以 MosPulse 一页简报顺序呈现 2025 网格结论、证据、归因和核查建议', async () => {
    loadReport.mockResolvedValue(reportDataset(2025))
    const wrapper = mountView((store) => store.selectGrid('R098_C041'))
    await flushPromises()

    const sectionIds = wrapper.findAll('[data-brief-section]').map((section) => section.attributes('data-brief-section'))
    expect(sectionIds).toEqual(['conclusion', 'evidence', 'environment', 'decision', 'data-boundary'])
    expect(wrapper.get('[data-brief-brand]').text()).toContain('蚊风而动 MosPulse')
    expect(wrapper.text()).toContain('城市蚊媒风险空间智能研判与辅助决策平台')
    expect(wrapper.text()).toContain('网格 R098_C041 蚊媒风险研判简报')
    expect(wrapper.text()).toContain('2025年第3季度')
    expect(wrapper.text()).toContain('Ⅳ 高度风险')
    expect(wrapper.text()).not.toContain('Ⅳ级')
    expect(wrapper.text()).toContain('Rmax 4.10')
    expect(wrapper.text()).toContain('学校 1 处、医院 1 处、市场 1 处')
    expect(wrapper.text()).toContain('人工水体')
    expect(wrapper.text()).toContain('高值—高值聚集（HH）')
    expect(wrapper.text()).toContain('持续热点')
    expect(wrapper.text()).toContain('核查建议')
    expect(wrapper.text()).toContain('更多建议可在 MosPulse 决策助手中查看')
    expect(wrapper.findAll('[data-brief-place-count]')).toHaveLength(3)
    expect(wrapper.findAll('[data-brief-section="decision"] .brief-action-list li')).toHaveLength(5)
    expect(wrapper.text()).not.toContain('MOSQUITOAI DECISION BRIEF')
    expect(wrapper.text()).not.toContain('候选核查建议')
    expect(wrapper.text()).not.toContain('risk:test')
    expect(wrapper.text()).not.toContain('hotspot_99')
    expect(wrapper.text()).not.toContain('比赛版')
    expect(wrapper.text()).not.toContain('ACTION_VERIFY_FIELD_RISK')
    expect(wrapper.text()).not.toContain('spatial_estimation')
    expect(wrapper.text()).not.toContain('not_available')
  })

  it('明确标注 LISA 下方的热点变化字段', async () => {
    loadReport.mockResolvedValue(reportDataset(2025, true, 'new'))
    const wrapper = mountView((store) => store.selectGrid('R098_C041'))
    await flushPromises()

    expect(wrapper.get('[data-brief-section="evidence"]').text()).toContain('热点变化：新增热点')
  })

  it('2026 网格报告保留风险展望和静态微生境背景但不显示环境归因', async () => {
    loadReport.mockResolvedValue(reportDataset(2026))
    const wrapper = mountView((store) => store.setQuarterId('2026-Q2'))
    await flushPromises()

    expect(wrapper.text()).toContain('2026风险展望')
    expect(wrapper.text()).toContain('静态微生境背景')
    expect(wrapper.get('[data-brief-section="environment"] h2').text()).toBe('静态微生境背景')
    expect(wrapper.text()).not.toContain('贡献强度')
    expect(wrapper.text()).not.toContain('LIMIT_NO_2026_ATTRIBUTION')
  })

  it('区域汇总报告显示自然中文标题和区域暴露摘要', async () => {
    loadReport.mockResolvedValue(reportDataset(2025, false))
    const wrapper = mountView((store) => store.setRegionId('district-440115'))
    await flushPromises()

    expect(wrapper.text()).toContain('南沙区蚊媒风险研判简报')
    expect(wrapper.text()).toContain('区域平均 Rmax')
    const evidence = wrapper.get('[data-brief-section="evidence"]')
    expect(evidence.text()).toContain('平均风险')
    expect(evidence.text()).toContain('Rmax 1.20')
    expect(evidence.text()).toContain('35 格')
    expect(evidence.text()).toContain('177,707 人')
    expect(evidence.text()).toContain('学校 68 处、医院 23 处、市场 30 处')
    expect(evidence.text()).toContain('Gi* 统计')
    expect(evidence.text()).not.toContain('Gi*：区域汇总')
    expect(evidence.text()).not.toContain('LISA：区域汇总')
    expect(evidence.text()).not.toContain('区域汇总')
    expect(evidence.text()).not.toContain('POI总数')
    expect(wrapper.find('[data-brief-section="environment"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-brief-section="decision"] .brief-action-list li')).toHaveLength(3)
    expect(wrapper.text()).toContain('优先复核正式热点及周边高风险网格')
    expect(wrapper.text()).toContain('对热点范围内学校、医院、市场等重点场所安排现场核查')
    expect(wrapper.text()).toContain('结合蚊媒监测补充检查积水、排水与潜在孳生环境')
    expect(wrapper.text()).not.toContain('当前范围暂无网格级结构化行动')
    expect(wrapper.text()).toContain('不构成官方区县风险排名')
    expect(wrapper.text()).not.toContain('区域汇总级')
    expect(wrapper.text()).not.toContain('网格 undefined')
    expect(wrapper.find('[data-brief-section="data-boundary"] .brief-footer').exists()).toBe(true)
    expect(wrapper.findAll('.brief-footer')).toHaveLength(1)
  })

  it('保留加载、错误重试和打印入口且错误不泄露内部异常', async () => {
    let resolveReport: ((value: ProcessedReportDataset) => void) | undefined
    loadReport.mockImplementationOnce(() => new Promise<ProcessedReportDataset>((resolve) => { resolveReport = resolve }))
    const loadingWrapper = mountView()
    expect(loadingWrapper.get('[data-report-loading]').text()).toContain('正在生成')
    resolveReport?.(reportDataset(2025))
    await flushPromises()
    expect(loadingWrapper.find('.brief-sheet').exists()).toBe(true)

    loadReport.mockRejectedValueOnce(new Error('D:\\private\\raw-report-path.json'))
    const errorWrapper = mountView()
    await flushPromises()
    expect(errorWrapper.get('[data-report-error]').text()).toContain('当前正式成果暂时无法生成')
    expect(errorWrapper.text()).not.toContain('private')

    loadReport.mockResolvedValueOnce(reportDataset(2025))
    await errorWrapper.get('[data-report-retry]').trigger('click')
    await flushPromises()
    expect(errorWrapper.find('.brief-sheet').exists()).toBe(true)
  })

  it('打印按钮调用浏览器打印链并保持屏幕提示不进入报告正文', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    loadReport.mockResolvedValue(reportDataset(2025))
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-report-print]').trigger('click')
    expect(print).toHaveBeenCalledOnce()
    expect(wrapper.get('.brief-toolbar').text()).toContain('导出时请选择 A4 纵向，并关闭浏览器页眉和页脚。')
    expect(wrapper.get('.brief-sheet').text()).not.toContain('关闭浏览器页眉和页脚')
    print.mockRestore()
  })

  it('打印正文使用正常文档流并避免孤立页脚和强制分页', () => {
    expect(decisionBriefSource).not.toContain('min-height:297mm')
    expect(decisionBriefSource).not.toMatch(/\.brief-(?:page|sheet)\{[^}]*min-height/)
    expect(decisionBriefSource).not.toContain('padding:15mm 16mm 13mm')
    expect(decisionBriefSource).not.toMatch(/\.brief-sheet\{[^}]*justify-content/)
    expect(decisionBriefSource).not.toContain('break-inside:avoid')
    expect(decisionBriefSource).toMatch(/\.brief-section\{[^}]*padding:1[0-4]px 0/)
  })
})
