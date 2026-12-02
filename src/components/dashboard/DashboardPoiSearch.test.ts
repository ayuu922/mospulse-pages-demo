// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import DashboardPoiSearch from './DashboardPoiSearch.vue'

const hospitalPoi: DashboardPoiVM = {
  poiId: 'hospital-1',
  name: '天河医院',
  poiType: 'hospital',
  longitude: 113.34,
  latitude: 23.15,
  districtId: 'district-440106',
  districtName: '天河区',
  gridId: 'R001_C002',
}
const catalog: DashboardPoiCatalogVM = {
  totalCount: 1,
  typeCounts: { school: 0, hospital: 1, market: 0 },
  districtTypeCounts: { guangzhou: { school: 0, hospital: 1, market: 0 }, 'district-440106': { school: 0, hospital: 1, market: 0 } },
  pois: [hospitalPoi],
}

function mountSearch(status: 'loading' | 'error' | 'offline' | 'empty' | 'ready' = 'ready') {
  return mount(DashboardPoiSearch, {
    props: { catalog: status === 'ready' ? catalog : null, status, message: status === 'error' || status === 'offline' ? 'POI服务暂不可用' : null, regionId: 'guangzhou' },
  })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('DashboardPoiSearch', () => {
  it('keeps the POI label but omits the persistent helper and empty no-result panel', async () => {
    vi.useFakeTimers()
    const wrapper = mountSearch()

    expect(wrapper.get('label').text()).toBe('POI \u641c\u7d22')
    const row = wrapper.get('.dashboard-poi-search__row')
    expect(row.get('label').text()).toBe('POI \u641c\u7d22')
    expect(row.find('.dashboard-poi-search__input-wrap').exists()).toBe(true)
    expect(wrapper.find('[data-poi-state="ready"]').exists()).toBe(false)

    await wrapper.get('[data-poi-search-input]').setValue('\u4e0d\u5b58\u5728')
    await vi.advanceTimersByTimeAsync(120)

    expect(wrapper.find('[data-poi-state="no-result"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('\u672a\u627e\u5230\u5339\u914d\u7684\u6b63\u5f0f POI')
    expect(wrapper.find('#dashboard-poi-results').exists()).toBe(false)
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)
  })
  it('区分loading、error、offline、empty和ready状态', () => {
    expect(mountSearch('loading').text()).toContain('正在加载场所目录')
    expect(mountSearch('error').text()).toContain('POI服务暂不可用')
    expect(mountSearch('error').find('[data-poi-retry]').exists()).toBe(true)
    expect(mountSearch('offline').text()).toContain('POI服务暂不可用')
    expect(mountSearch('empty').text()).toContain('暂无场所数据')
    expect(mountSearch('ready').find('[data-poi-search-input]').attributes('role')).toBe('combobox')
  })

  it('uses natural Chinese when the catalog error has no adapter message', () => {
    const wrapper = mount(DashboardPoiSearch, {
      props: { catalog: null, status: 'error', message: null, regionId: 'guangzhou' },
    })

    expect(wrapper.text()).toContain('场所目录加载失败')
  })

  it('120ms后执行搜索并支持鼠标选择', async () => {
    vi.useFakeTimers()
    const wrapper = mountSearch()

    await wrapper.get('[data-poi-search-input]').setValue('医院')
    await vi.advanceTimersByTimeAsync(119)
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(1)
    await wrapper.get('[data-poi-result]').trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([hospitalPoi])
  })

  it('支持上下键、Enter、Escape和清空事件', async () => {
    vi.useFakeTimers()
    const wrapper = mountSearch()
    const input = wrapper.get('[data-poi-search-input]')

    await input.setValue('医院')
    await vi.advanceTimersByTimeAsync(120)
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe('dashboard-poi-result-hospital-1')
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(input.attributes('aria-activedescendant')).toBeUndefined()
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')?.[0]).toEqual([hospitalPoi])

    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)
    await input.setValue('医院')
    await vi.advanceTimersByTimeAsync(120)
    await wrapper.get('[data-poi-clear]').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('无结果不显示空结果面板且retry只发出retry', async () => {
    vi.useFakeTimers()
    const wrapper = mountSearch()
    await wrapper.get('[data-poi-search-input]').setValue('不存在')
    await vi.advanceTimersByTimeAsync(120)
    expect(wrapper.find('[data-poi-state="no-result"]').exists()).toBe(false)
    expect(wrapper.find('#dashboard-poi-results').exists()).toBe(false)
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)

    const errorWrapper = mountSearch('error')
    await errorWrapper.get('[data-poi-retry]').trigger('click')
    expect(errorWrapper.emitted('retry')).toHaveLength(1)
    expect(errorWrapper.emitted('clear')).toBeUndefined()
  })

  it('catalog或区域变化只重建索引和搜索状态，不触发地图事件', async () => {
    vi.useFakeTimers()
    const wrapper = mountSearch()
    await wrapper.setProps({ regionId: 'district-440104' })
    await nextTick()
    await wrapper.get('[data-poi-search-input]').setValue('医院')
    await vi.advanceTimersByTimeAsync(120)
    expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)
    expect(wrapper.emitted('select')).toBeUndefined()
  })
})
