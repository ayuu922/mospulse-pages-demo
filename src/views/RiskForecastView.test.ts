import { describe, expect, it } from 'vitest'
import riskViewSource from './RiskForecastView.vue?raw'
import navigationSource from '../config/navigation.ts?raw'
import searchCatalogSource from '../config/globalSearchCatalog.ts?raw'
import gridDetailSource from '../components/risk-forecast/GridDetailPanel.vue?raw'
import distributionChartSource from '../charts/RiskLevelDistributionChart.vue?raw'
import trendChartSource from '../charts/ForecastTrendChart.vue?raw'
import topRegionsSource from '../components/risk-forecast/ForecastTopRegions.vue?raw'

const template = riskViewSource.match(/<template>([\s\S]*?)<\/template>/)?.[1] ?? ''
const forecastMapPanelTemplate = template.match(/<ForecastMapPanel[\s\S]*?\/>/u)?.[0] ?? ''

describe('RiskForecastView 产品化展示契约', () => {
  it('作为风险分析工作台保留地图、详情、统计与完整数据模式', () => {
    expect(template).toContain('<h1>蚊媒风险分析</h1>')
    expect(template).toContain('监测风险')
    expect(template).toContain('历史重建')
    expect(template).toContain('2026风险展望')
    expect(template).toContain('<ForecastMapPanel')
    expect(template).toContain('<GridDetailPanel')
    expect(template).toContain('<RiskLevelDistributionChart')
    expect(template).toContain('<ForecastTrendChart')
    expect(template).toContain('<ForecastTopRegions')
  })

  it('用一条分析工具栏承载筛选和操作，不再渲染重复说明', () => {
    expect(template).toContain('class="risk-toolbar"')
    expect(template).toContain('class="risk-toolbar__actions"')
    expect(template).toContain('刷新数据')
    expect(template).toContain('导出结果')
    expect(template).not.toContain('scene-entry-button')
    expect(template).not.toContain('三维风险')
    expect(template).not.toContain('RISK FORECAST')
    expect(template).not.toContain('pageDescription')
    expect(template).not.toContain('forecast-notice')
    expect(template).not.toContain('page?.disclaimer')
    expect(template).not.toContain('v-model:display-mode="displayMode"')
    expect(forecastMapPanelTemplate).not.toContain(':context-label=')
  })

  it('按空间范围、数据模式、操作分组并使用四项工作台指标', () => {
    expect(template).toContain('data-risk-toolbar-group="scope"')
    expect(template).toContain('data-risk-toolbar-group="data-mode"')
    expect(template).toContain('data-risk-toolbar-group="actions"')
    expect(template).toContain('class="risk-toolbar__group risk-toolbar__group--separated" data-risk-toolbar-group="data-mode"')
    expect(template).toContain('class="risk-toolbar__group risk-toolbar__group--separated" data-risk-toolbar-group="actions"')
    expect(template).toContain('网格总数')
    expect(template).toContain('平均 Rmax')
    expect(template).toContain('最高 Rmax')
    expect(template).toContain('Ⅱ–Ⅳ级网格')
    expect(template).not.toContain('v-for="metric in page.metrics"')
    expect(template).not.toMatch(/↑|上升|下降|环比/u)
    expect(riskViewSource).toContain('grid-template-columns: minmax(0, 11fr) minmax(0, 9fr)')
  })

  it('桌面首屏把工具栏放到标题右侧，主区按55/45分配且指标属于右侧信息栏', () => {
    const headerTemplate = template.match(/<header class="page-header">([\s\S]*?)<\/header>/u)?.[1] ?? ''
    expect(headerTemplate).toContain('class="risk-toolbar"')
    expect(template).toContain('data-risk-workbench-ratio="55-45"')
    expect(template).toContain('class="risk-detail-column"')
    expect(template).toContain('class="forecast-metrics forecast-metrics--sidebar"')
    expect(template).toContain('class="risk-evidence"')
    expect(riskViewSource).toContain('background: transparent;')
    expect(riskViewSource).toContain('border: 0;')
  })

  it('风险证据图表不再渲染重复副标题，Top 5 行只保留核心结果', () => {
    expect(distributionChartSource).not.toContain('class="card-subtitle"')
    expect(trendChartSource).not.toContain('class="card-subtitle"')
    expect(topRegionsSource).not.toContain('<small>')
    expect(topRegionsSource).not.toContain('subtitle')
  })

  it('桌面工具栏控件保持接近 40px 的统一高度', () => {
    expect(riskViewSource).toContain('.risk-toolbar__actions .el-button {\n  min-height: 40px;')
    expect(riskViewSource).toContain('.result-mode button {\n  min-height: 34px;')
    expect(riskViewSource).toContain('.risk-toolbar__group :deep(.el-select__wrapper) {\n  min-height: 40px;')
  })

  it('地图固定使用风险等级展示但保留请求层 displayMode 字段', () => {
    expect(riskViewSource).toContain("displayMode: 'risk-level'")
    expect(riskViewSource).not.toContain('displayMode: displayMode.value')
    expect(riskViewSource).not.toContain('const displayMode = ref')
  })

  it('导航和全局搜索使用风险分析命名，同时保留风险预测检索词', () => {
    expect(navigationSource).toContain("label: '风险分析'")
    expect(navigationSource).toContain("label: '三维风险'")
    expect(navigationSource).toContain("description: '监测、重建与展望'")
    expect(searchCatalogSource).toContain("title: '风险分析'")
    expect(searchCatalogSource).toContain("aliases: ['风险', '风险预测', '风险分析', '风险等级']")
  })

  it('网格详情保留分析字段但删除重复的同步和背景解释', () => {
    const detailTemplate = gridDetailSource.match(/<template>([\s\S]*?)<\/template>/)?.[1] ?? ''
    expect(detailTemplate).toContain('网格数据详情')
    expect(detailTemplate).toContain('detail.groups')
    expect(detailTemplate).not.toContain('与当前年份、季度和地图选择同步')
    expect(detailTemplate).not.toContain('气候特征为季度气候背景')
  })

  it('风险页详情使用中文业务显示名，不改变原始字段接口', () => {
    const detailTemplate = gridDetailSource.match(/<template>([\s\S]*?)<\/template>/)?.[1] ?? ''
    expect(gridDetailSource).toContain("'temperature': '平均气温'")
    expect(gridDetailSource).toContain("'population-count': '网格人口（2023）'")
    expect(gridDetailSource).toContain("'access-distance': '距最近道路'")
    expect(gridDetailSource).toContain("'water-natural': '自然水体'")
    expect(gridDetailSource).toContain("'mm/month': '毫米/月'")
    expect(gridDetailSource).toContain("'person/grid': '人/网格'")
    expect(gridDetailSource).toContain("'km/km²': '公里/平方公里'")
    expect(detailTemplate).not.toContain('props.detail.subtitle')
  })

  it('人工复审收紧风险页尾部：移除三维入口与风险证据标题，不留下标题占位', () => {
    expect(template).not.toContain('scene-entry-button')
    expect(template).not.toContain('三维风险')
    expect(riskViewSource).not.toContain('.scene-entry-button')
    expect(template).not.toContain('风险证据')
    expect(riskViewSource).not.toContain('risk-evidence__title')
    expect(riskViewSource).toContain('.risk-evidence {\n  margin-top: var(--space-3);')
    expect(riskViewSource).toContain('.statistics-grid {')
    expect(riskViewSource).toContain('  margin-top: 0;')
  })
})
