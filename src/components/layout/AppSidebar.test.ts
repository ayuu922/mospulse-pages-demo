// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import AppSidebar from './AppSidebar.vue'

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'home' }),
}))

describe('AppSidebar', () => {
  it('uses the approved Guangzhou illustration without developer status copy', () => {
    const wrapper = mount(AppSidebar, {
      global: {
        plugins: [createPinia()],
        stubs: {
          RouterLink: { template: '<a><slot /></a>' },
          'el-icon': { template: '<span><slot /></span>' },
        },
      },
    })

    expect(wrapper.get('[data-sidebar-city]').attributes('src')).toContain(
      'mospulse-guangzhou.png',
    )
    expect(wrapper.get('[data-sidebar-city]').attributes('width')).toBe('664')
    expect(wrapper.get('[data-sidebar-city]').attributes('height')).toBe('1030')
    expect(wrapper.text()).not.toContain('前端演示模式')
    expect(wrapper.text()).not.toContain('尚未接入真实服务')
  })
})
