import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DataManagementView from './DataManagementView.vue'
import dataViewSource from './DataManagementView.vue?raw'
import type { DataCenterPageVM } from '@/types/viewModels/dataCenter'

const { loadDataCenter } = vi.hoisted(() => ({ loadDataCenter: vi.fn<() => Promise<unknown>>() }))

vi.mock('@/adapters', () => ({
  dataAdapter: { loadDataCenter },
}))

const page: DataCenterPageVM = {
  title: '数据资源与质量中心',
  description: '正式资源目录',
  summary: { resourceCount: 1, totalRecords: 7866, gridCount: 7866, districtCount: 11, qualityPassCount: 1, qualityFailCount: 0 },
  categoryOptions: [{ id: 'spatial_base', label: '空间基础', resources: [] }],
  resourceGroups: [{ id: 'spatial_base', label: '空间基础', resources: [] }],
  resources: [{
    id: 'grid_base', name: '统一分析网格', category: 'spatial_base', categoryLabel: '空间基础',
    description: 'mask 有效网格', dataRole: 'source', dataRoleLabel: '源数据', timeRole: 'static',
    timeRoleLabel: '静态空间背景', timeRange: '静态空间基准', spatialScope: '广州全市', recordCount: 7866,
    primaryKey: ['grid_id'], primaryKeyLabel: 'grid_id', format: 'CSV', source: 'data/processed/grid_base.csv',
    qualityStatus: 'PASS', usedBy: ['首页'], fields: [], limitations: [], fileSizeLabel: null,
  }],
  qualitySummary: [{ id: 'grid', label: '网格数量', status: 'PASS', detail: '7866', source: 'quality report' }],
  dataDictionary: [],
  systemCapabilities: [
    { id: 'igserver', label: 'MapGIS IGServer', status: 'not_configured', statusLabel: '未配置', detail: '未配置' },
  ],
  disclaimer: '只读正式目录',
}

describe('DataManagementView formal data center', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    loadDataCenter.mockReset().mockResolvedValue({
      status: 'ready', source: 'processed', data: page, receivedAt: '2026-08-15T00:00:00.000Z',
    })
  })

  it('loads the formal data center and does not render fake upload/task controls', async () => {
    const passthrough = { template: '<div><slot /></div>' }
    const wrapper = shallowMount(DataManagementView, {
      global: {
        stubs: {
          ElIcon: passthrough,
          ElButton: passthrough,
          ElEmpty: passthrough,
          ElAlert: passthrough,
          ElInput: passthrough,
          ElOption: passthrough,
          ElSelect: passthrough,
          ElTag: passthrough,
          ElTable: passthrough,
          ElTableColumn: { template: '<div />' },
          ElTabs: passthrough,
          ElTabPane: { template: '<div><slot name="label" /><slot /></div>' },
          ElDescriptions: passthrough,
          ElDescriptionsItem: passthrough,
          ElDrawer: passthrough,
        },
      },
    })
    await flushPromises()

    expect(loadDataCenter).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('数据资源与质量中心')
    expect(wrapper.text()).toContain('资源目录')
    expect(wrapper.text()).toContain('字段字典')
    expect(wrapper.text()).toContain('质量校验')
    expect(wrapper.text()).toContain('刷新目录')
    expect(wrapper.text()).toContain('1 通过 · 0 未通过')
    expect(wrapper.text()).not.toContain('确认模拟上传')
    expect(wrapper.text()).not.toContain('处理任务')
    expect(wrapper.text()).not.toContain('健康检查')
  })

  it('removes decorative copy and translates user-visible quality states', () => {
    const template = dataViewSource.slice(
      dataViewSource.indexOf('<template>'),
      dataViewSource.lastIndexOf('</template>'),
    )

    expect(template).not.toContain('DATA RESOURCE & QUALITY CENTER')
    expect(template).not.toContain('page-header__subtitle')
    expect(template).not.toContain('context-notice')
    expect(template).not.toContain('{{ row.qualityStatus }}')
    expect(template).not.toContain('{{ row.status }}')
    expect(template).not.toContain('{{ selectedResource.qualityStatus }}')
    expect(template.match(/qualityStatusLabel\(/g)).toHaveLength(3)
  })
})
