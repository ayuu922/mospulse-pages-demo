// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import type {
  GlobalSearchCatalogEntry,
  GlobalSearchGridValidationState,
} from '@/types/globalSearch'
import GlobalSearch from './GlobalSearch.vue'

const componentSource = readFileSync(join(process.cwd(), 'src/components/layout/GlobalSearch.vue'), 'utf8')

const feature: GlobalSearchCatalogEntry = {
  id: 'feature-risk',
  kind: 'feature',
  title: '风险预测',
  description: '季度风险预测和网格详情',
  aliases: ['风险', '风险预测'],
  stableOrder: 1,
  icon: 'risk',
  routePath: '/risk',
}

const gridState = (overrides: Partial<GlobalSearchGridValidationState> = {}): GlobalSearchGridValidationState => ({
  status: 'idle',
  query: '',
  result: null,
  message: null,
  ...overrides,
})

function mountSearch(props: Partial<InstanceType<typeof GlobalSearch>['$props']> = {}) {
  return mount(GlobalSearch, {
    props: {
      catalog: [feature],
      gridState: gridState(),
      ...props,
    },
  })
}

describe('GlobalSearch', () => {
  it('keeps an empty query closed and renders matched options in a listbox', async () => {
    const wrapper = mountSearch()
    const input = wrapper.get('[data-global-search-input]')

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await input.setValue('风险')

    expect(wrapper.get('[role="combobox"]').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('[role="listbox"]').findAll('[role="option"]')).toHaveLength(1)
    expect(wrapper.get('[role="option"]').text()).toContain('风险预测')
  })

  it('在桌面控制行并列输出全局搜索标签和输入框', () => {
    const wrapper = mountSearch()
    const controlRow = wrapper.get('[data-global-search-control-row]')

    expect(controlRow.get('label').text()).toBe('全局搜索')
    expect(controlRow.find('[data-global-search-input-column]').exists()).toBe(true)
    expect(controlRow.element.children[0]?.tagName).toBe('LABEL')
    expect(controlRow.element.children[1]?.getAttribute('data-global-search-input-column')).toBe('')
  })

  it('shows no visible empty panel or permanent no-match row', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[data-global-search-input]').setValue('完全不存在')

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(wrapper.find('.global-search__results').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('未找到匹配的正式 POI')
    expect(wrapper.get('[aria-live="polite"]').classes()).toContain('visually-hidden')
  })

  it('supports keyboard selection, wrapping, clear, Escape and outside close', async () => {
    const wrapper = mountSearch()
    const input = wrapper.get('[data-global-search-input]')
    await input.setValue('风险')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBeTruthy()
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(input.attributes('aria-activedescendant')).toBeTruthy()
    await input.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('select')).toHaveLength(1)
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

    await input.setValue('风险')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await input.setValue('风险')
    document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await nextTick()
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
  })

  it('emits grid validation once and renders a matching successful grid result', async () => {
    const wrapper = mountSearch()
    const input = wrapper.get('[data-global-search-input]')
    await input.setValue('r087_c036')
    await input.setValue('R087_C036')

    expect(wrapper.emitted('validate-grid')).toEqual([['R087_C036']])
    const result = {
      id: 'grid:R087_C036',
      kind: 'grid' as const,
      title: 'R087_C036',
      description: '荔湾区 · 2025 Q3',
      gridId: 'R087_C036',
      regionId: 'district-440103' as const,
      regionName: '荔湾区',
      year: 2025,
      quarter: 3 as const,
      stableOrder: -1,
    }
    await wrapper.setProps({ gridState: gridState({ status: 'success', query: 'R087_C036', result }) })
    expect(wrapper.get('[role="option"]').text()).toContain('R087_C036')
  })

  it('renders compact loading/error retry status without an empty result list', async () => {
    const wrapper = mountSearch({
      gridState: gridState({ status: 'loading', query: 'R087_C036' }),
    })
    await wrapper.get('[data-global-search-input]').setValue('R087_C036')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(wrapper.find('[data-global-search-status="loading"]').exists()).toBe(true)

    await wrapper.setProps({ gridState: gridState({
      status: 'error', query: 'R087_C036', message: '无法验证该网格',
    }) })
    expect(wrapper.get('[data-global-search-status="error"]').text()).toContain('无法验证该网格')
    await wrapper.get('[data-global-search-retry]').trigger('click')
    expect(wrapper.emitted('validate-grid')).toContainEqual(['R087_C036'])
  })

  it('ignores Enter and arrows during IME composition and resumes after compositionend', async () => {
    const wrapper = mountSearch()
    const input = wrapper.get('[data-global-search-input]')
    await input.setValue('风险')
    await input.trigger('compositionstart')
    await input.trigger('keydown', { key: 'ArrowDown', isComposing: true })
    await input.trigger('keydown', { key: 'Enter', isComposing: true })
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(input.attributes('aria-activedescendant')).toBe('')

    await input.trigger('compositionend')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('exposes combobox/listbox/option ARIA and a single mobile trigger', () => {
    const wrapper = mountSearch()
    const input = wrapper.get('[role="combobox"]')

    expect(input.attributes('aria-controls')).toBeTruthy()
    expect(input.attributes('aria-activedescendant')).toBe('')
    expect(wrapper.find('[data-global-search-mobile-trigger]').exists()).toBe(true)
    expect(wrapper.findAll('[data-global-search-mobile-trigger]')).toHaveLength(1)
  })

  it('exposes a responsive, root-relative result-layer contract', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[data-global-search-input]').setValue(feature.aliases[0])

    expect(wrapper.get('[data-global-search]')).toBeTruthy()
    expect(wrapper.get('[data-global-search-input-column]')).toBeTruthy()
    expect(wrapper.get('.global-search__results')).toBeTruthy()
    expect(componentSource).toMatch(/\.global-search\s*\{[\s\S]*position:\s*relative;[\s\S]*min-width:\s*0;/u)
    expect(componentSource).toMatch(/\.global-search__results\s*\{[\s\S]*width:\s*clamp\(420px,\s*32vw,\s*480px\)/u)
    expect(componentSource).toMatch(/\.global-search__results\s*\{[\s\S]*max-height:[^;]+;[\s\S]*overflow(?:-y)?:\s*auto;[\s\S]*z-index:\s*\d+/u)
    expect(componentSource).toMatch(/\.global-search__input\s*\{[\s\S]*width:\s*100%;[\s\S]*min-width:\s*0;/u)
    expect(componentSource).toMatch(/@media\s*\(max-width:\s*767px\)[\s\S]*\.global-search__results\s*\{[\s\S]*width:/u)
    expect(componentSource).toMatch(/@media\s*\(max-width:\s*767px\)[\s\S]*\.global-search__panel\s*\{[\s\S]*right:\s*calc\(/u)
    expect(componentSource).not.toMatch(/position:\s*fixed|position:\s*absolute;\s*top:\s*\d+px/iu)
  })

  it('expands the same input on mobile without creating another listbox', async () => {
    const wrapper = mountSearch()
    await wrapper.get('[data-global-search-mobile-trigger]').trigger('click')
    expect(wrapper.findAll('[data-global-search-input]')).toHaveLength(1)
    await wrapper.get('[data-global-search-input]').setValue(feature.aliases[0])
    expect(wrapper.findAll('[role="listbox"]')).toHaveLength(1)
  })
})
