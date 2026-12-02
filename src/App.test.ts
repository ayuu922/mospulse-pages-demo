import { mount } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'

const mocks = vi.hoisted(() => ({
  route: {
    meta: {} as Record<string, unknown>,
  },
}))

vi.mock('vue-router', () => ({
  RouterView: {
    template: '<div data-router-view />',
  },
  useRoute: () => mocks.route,
}))

const AppLayoutStub = {
  template: '<div data-app-layout><div data-app-header /><div data-app-sidebar /></div>',
}

const RouterViewStub = {
  template: '<div data-router-view />',
}

function mountApp(meta: Record<string, unknown>) {
  mocks.route = reactive({ meta })
  return mount(App, {
    global: {
      stubs: {
        AppLayout: AppLayoutStub,
        RouterView: RouterViewStub,
      },
    },
  })
}

describe('App shell layout switching', () => {
  beforeEach(() => {
    mocks.route.meta = {}
  })

  it('renders only the root RouterView for the auth layout', () => {
    const wrapper = mountApp({ layout: 'auth' })

    expect(wrapper.find('[data-router-view]').exists()).toBe(true)
    expect(wrapper.find('[data-app-layout]').exists()).toBe(false)
    expect(wrapper.find('[data-app-header]').exists()).toBe(false)
    expect(wrapper.find('[data-app-sidebar]').exists()).toBe(false)
  })

  it('uses AppLayout when route meta has no layout override', () => {
    const wrapper = mountApp({})

    expect(wrapper.find('[data-app-layout]').exists()).toBe(true)
    expect(wrapper.find('[data-router-view]').exists()).toBe(false)
  })

  it('switches back to AppLayout when the route meta changes to the default', async () => {
    const wrapper = mountApp({ layout: 'auth' })

    mocks.route.meta = {}
    await nextTick()

    expect(wrapper.find('[data-app-layout]').exists()).toBe(true)
    expect(wrapper.find('[data-router-view]').exists()).toBe(false)
  })
})
