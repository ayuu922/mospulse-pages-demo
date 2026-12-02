// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalSearchGridValidationState, GlobalSearchResult } from '@/types/globalSearch'
import GlobalSearch from './GlobalSearch.vue'
import AppHeader from './AppHeader.vue'

const mocks = vi.hoisted(() => {
  return {
    router: {
      currentRoute: null as { value: { path: string; query: Record<string, unknown> } } | null,
      push: vi.fn().mockResolvedValue(undefined),
      replace: vi.fn().mockResolvedValue(undefined),
    },
    store: {},
    validator: { validate: vi.fn() },
    navigation: {
      gridValidationState: null as { value: GlobalSearchGridValidationState } | null,
      validateGrid: vi.fn().mockResolvedValue(null),
      navigate: vi.fn().mockResolvedValue(undefined),
      resetGridValidation: vi.fn(),
      dispose: vi.fn(),
    },
    auth: {
      logout: vi.fn(() => Promise.resolve()),
    },
  }
})

mocks.router.currentRoute = ref({ path: '/', query: {} })
mocks.navigation.gridValidationState = ref({
  status: 'idle' as const,
  query: '',
  result: null,
  message: null,
})

function gridValidationState() {
  const state = mocks.navigation.gridValidationState
  if (!state) throw new Error('grid validation state mock is not initialized')
  return state
}

function currentRoute() {
  const route = mocks.router.currentRoute
  if (!route) throw new Error('current route mock is not initialized')
  return route
}

vi.mock('vue-router', () => ({
  useRouter: () => mocks.router,
}))

vi.mock('@/stores/spatialContext', () => ({
  useSpatialContextStore: () => mocks.store,
}))

vi.mock('@/auth/httpAuth', () => ({
  httpAuth: mocks.auth,
}))

vi.mock('@/repositories/processedRiskRepository', () => ({
  createProcessedRiskRepository: vi.fn(),
}))

vi.mock('@/composables/useGlobalSearchNavigation', () => ({
  createDefaultGlobalGridValidator: () => mocks.validator,
  useGlobalSearchNavigation: () => mocks.navigation,
}))

const featureResult: GlobalSearchResult = {
  id: 'feature-risk',
  kind: 'feature',
  title: 'Risk forecast',
  description: 'Quarterly risk forecast',
  aliases: ['risk'],
  stableOrder: 1,
  icon: 'risk',
  routePath: '/risk',
}

function mountHeader() {
  return mount(AppHeader, {
    global: {
      stubs: {
        'el-icon': { template: '<span><slot /></span>' },
      },
    },
  })
}

describe('AppHeader global search integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    gridValidationState().value = {
      status: 'idle',
      query: '',
      result: null,
      message: null,
    }
    currentRoute().value = { path: '/', query: {} }
  })

  it('renders the approved MosPulse brand lockup', () => {
    const wrapper = mountHeader()

    expect(wrapper.get('[data-brand-mark]').attributes('src')).toContain('mospulse-mark.png')
    expect(wrapper.get('[data-brand-name]').text()).toBe('蚊风而动 MosPulse')
    expect(wrapper.get('[data-brand-subtitle]').text()).toBe(
      '城市蚊媒风险空间智能研判与辅助决策平台',
    )
    expect(wrapper.text()).not.toContain('MosquitoAI')
  })

  it('keeps GlobalSearch and user controls while removing inert status and notification entries', () => {
    const wrapper = mountHeader()
    const actions = Array.from(wrapper.get('.header-actions').element.children)

    expect(actions).toHaveLength(1)
    const [userAction] = actions
    if (!userAction) {
      throw new Error('header actions are incomplete')
    }
    expect(userAction.classList.contains('user-summary')).toBe(true)
    expect(wrapper.find('.header-search [data-global-search]').exists()).toBe(true)
    expect(wrapper.find('.header-status').exists()).toBe(false)
    expect(wrapper.find('.notice-badge').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('数据更新：')
    expect(wrapper.text()).not.toContain('前端演示模式')
    expect(wrapper.find('[data-global-search-input]').exists()).toBe(true)
  })

  it('把用户区固定在顶栏最右侧，并让全局搜索占据中间列', () => {
    const wrapper = mountHeader()
    const headerChildren = Array.from(wrapper.get('.app-header').element.children)

    expect(headerChildren.map((child) => child.className)).toEqual([
      'brand',
      'header-search',
      'header-actions',
    ])
    expect(wrapper.get('.header-actions').element.lastElementChild?.classList.contains('user-summary')).toBe(true)
  })

  it('uses one GlobalSearch input for the mobile trigger and forwards selection once', async () => {
    const wrapper = mountHeader()
    const search = wrapper.findComponent(GlobalSearch)

    await wrapper.get('[data-global-search-mobile-trigger]').trigger('click')
    expect(wrapper.findAll('[data-global-search-input]')).toHaveLength(1)
    search.vm.$emit('select', featureResult)
    await flushPromises()
    expect(mocks.navigation.navigate).toHaveBeenCalledTimes(1)
    expect(mocks.navigation.navigate).toHaveBeenCalledWith(featureResult)
  })

  it('opens the user menu without logging out on the first trigger click', async () => {
    const wrapper = mountHeader()

    await wrapper.get('[data-user-menu-trigger]').trigger('click')

    expect(wrapper.find('[data-user-menu-panel]').exists()).toBe(true)
    expect(wrapper.get('[data-logout]').text()).toContain('退出登录')
    expect(mocks.auth.logout).not.toHaveBeenCalled()
  })

  it('logs out only from the explicit menu item and replaces to login', async () => {
    const wrapper = mountHeader()

    await wrapper.get('[data-user-menu-trigger]').trigger('click')
    await wrapper.get('[data-logout]').trigger('click')
    await flushPromises()

    expect(mocks.auth.logout).toHaveBeenCalledTimes(1)
    expect(mocks.router.replace).toHaveBeenCalledTimes(1)
    expect(mocks.router.replace).toHaveBeenCalledWith({ path: '/login' })
    expect(wrapper.find('[data-user-menu-panel]').exists()).toBe(false)
  })

  it('keeps an accessible user menu trigger available for mobile layout', () => {
    const wrapper = mountHeader()

    expect(wrapper.get('[data-user-menu-trigger]').attributes('aria-haspopup')).toBe('menu')
    expect(wrapper.get('[data-user-menu-trigger]').attributes('aria-label')).toContain('管理员')
  })

  it('catches validation and navigation rejections and disposes late state safely', async () => {
    mocks.navigation.validateGrid.mockRejectedValueOnce(new Error('validation failed'))
    mocks.navigation.navigate.mockRejectedValueOnce(new Error('navigation failed'))
    const wrapper = mountHeader()
    const search = wrapper.findComponent(GlobalSearch)

    search.vm.$emit('validate-grid', 'R087_C036')
    search.vm.$emit('select', featureResult)
    await flushPromises()
    expect(wrapper.find('[data-global-search-navigation-error]').exists()).toBe(true)

    wrapper.unmount()
    expect(mocks.navigation.dispose).toHaveBeenCalledTimes(1)
  })

  it('passes reactive grid validation state updates to GlobalSearch', async () => {
    const wrapper = mountHeader()
    await wrapper.get('[data-global-search-input]').setValue('R003_C099')
    gridValidationState().value = {
      status: 'loading',
      query: 'R003_C099',
      result: null,
      message: null,
    }
    await nextTick()

    expect(wrapper.find('[data-global-search-status="loading"]').exists()).toBe(true)
  })

  it('keeps Router/Pinia/repository imports out of the leaf component', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/layout/GlobalSearch.vue'), 'utf8')
    expect(source).not.toMatch(/useRouter|useSpatialContextStore|processedRiskRepository|loadGridContext/u)
  })

  it('lets the GlobalSearch root shrink to the mobile trigger width', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/layout/AppHeader.vue'), 'utf8')
    expect(source).toMatch(/@media\s*\(max-width:\s*767px\)[\s\S]*\.header-search\s*\{[\s\S]*width:\s*auto;/u)
  })
})
