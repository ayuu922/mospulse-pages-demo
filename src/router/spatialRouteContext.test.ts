// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h } from 'vue'
import { RouterView } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import { useSpatialContextStore } from '@/stores/spatialContext'
import {
  buildSpatialRoute,
  isSpatialRoutePath,
  installSpatialRouteSync,
  parseSpatialRouteQuery,
  serializeSpatialRouteContext,
} from './spatialRouteContext'

const fallback = {
  year: 2025,
  quarter: 3 as const,
  region: 'guangzhou' as const,
  grid: null,
}

describe('spatialRouteContext', () => {
  it('公开复用唯一的空间路由集合判定', () => {
    for (const path of ['/', '/risk', '/hotspot', '/microhabitat', '/ai', '/scene', '/scene-webclient', '/report']) {
      expect(isSpatialRoutePath(path)).toBe(true)
    }
    for (const path of ['/data', '/about', '/dev/mapgis-runtime']) {
      expect(isSpatialRoutePath(path)).toBe(false)
    }
  })

  it('解析合法query并规范化非法字段，且不接受地址原文', () => {
    expect(parseSpatialRouteQuery({
      year: '2026', quarter: '2', region: 'district-440115', grid: 'R087_C036', address: '测试地址',
    }, fallback)).toEqual({ year: 2026, quarter: 2, region: 'district-440115', grid: 'R087_C036' })

    expect(parseSpatialRouteQuery({
      year: '2035', quarter: '9', region: 'district-000000', grid: 'ABC',
    }, fallback)).toEqual(fallback)
  })

  it('只序列化四个正式空间字段，不输出undefined或搜索隐私文本', () => {
    expect(serializeSpatialRouteContext(fallback)).toEqual({
      year: '2025', quarter: '3', region: 'guangzhou',
    })
    expect(buildSpatialRoute('/risk', { ...fallback, grid: 'R098_C041' })).toEqual({
      path: '/risk',
      query: { year: '2025', quarter: '3', region: 'guangzhou', grid: 'R098_C041' },
    })
  })

  it('在页面解析前完成URL到Store hydration，并用去重replace同步Store变化', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { template: '<div />' } },
        { path: '/risk', name: 'risk', component: { template: '<div />' } },
      ],
    })
    installSpatialRouteSync(router, pinia)

    await router.push('/risk?year=2026&quarter=2&region=guangzhou&grid=R087_C036')
    await router.isReady()
    const store = useSpatialContextStore(pinia)
    expect(store.selectedQuarterId).toBe('2026-Q2')
    expect(store.selectedRegionId).toBe('guangzhou')
    expect(store.selectedGridId).toBe('R087_C036')

    store.setSpatialContext('district-440104', '2025-Q1')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.query).toEqual({ year: '2025', quarter: '1', region: 'district-440104' })
  })

  it('浏览器前进后退触发的route变化可以恢复Store且不会循环', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'home', component: { template: '<div />' } }],
    })
    installSpatialRouteSync(router, pinia)
    await router.push('/?year=2025&quarter=1&region=guangzhou')
    await router.push('/?year=2026&quarter=2&region=guangzhou')
    await router.back()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(useSpatialContextStore(pinia).selectedQuarterId).toBe('2025-Q1')
  })

  it('在目标页面setup执行前完成深链hydration，避免先加载默认时间片', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const setupQuarter = vi.fn<(quarterId: string) => void>()
    const Page = defineComponent({
      setup() {
        setupQuarter(useSpatialContextStore(pinia).selectedQuarterId)
        return () => h('div')
      },
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/risk', component: Page }],
    })
    installSpatialRouteSync(router, pinia)
    await router.push('/risk?year=2026&quarter=2&region=guangzhou')
    await router.isReady()
    const wrapper = mount(RouterView, { global: { plugins: [pinia, router] } })

    expect(useSpatialContextStore(pinia).selectedQuarterId).toBe('2026-Q2')
    expect(setupQuarter).toHaveBeenCalledOnce()
    expect(setupQuarter).toHaveBeenCalledWith('2026-Q2')
    wrapper.unmount()
  })

  it('scene与二维业务页共享同一套URL到Store hydration和Store到URL同步', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/scene', name: 'scene', component: { template: '<div />' } },
        { path: '/risk', name: 'risk', component: { template: '<div />' } },
      ],
    })
    installSpatialRouteSync(router, pinia)

    await router.push('/scene?year=2026&quarter=2&region=guangzhou&grid=R087_C036')
    await router.isReady()
    const store = useSpatialContextStore(pinia)
    expect(store.selectedQuarterId).toBe('2026-Q2')
    expect(store.selectedRegionId).toBe('guangzhou')
    expect(store.selectedGridId).toBe('R087_C036')

    store.selectGrid('R098_C041')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.query).toEqual({
      year: '2026',
      quarter: '2',
      region: 'guangzhou',
      grid: 'R098_C041',
    })
  })

  it('scene-webclient复用同一套URL hydration、规范化和Store到URL同步', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/scene-webclient', name: 'scene-webclient', component: { template: '<div />' } }],
    })
    installSpatialRouteSync(router, pinia)

    await router.push('/scene-webclient?year=2026&quarter=2&region=guangzhou&grid=R087_C036&address=ignored')
    await router.isReady()
    const store = useSpatialContextStore(pinia)
    expect(store.selectedQuarterId).toBe('2026-Q2')
    expect(store.selectedRegionId).toBe('guangzhou')
    expect(store.selectedGridId).toBe('R087_C036')
    expect(router.currentRoute.value.query).toEqual({
      year: '2026',
      quarter: '2',
      region: 'guangzhou',
      grid: 'R087_C036',
    })

    store.selectGrid('R098_C041')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.query).toEqual({
      year: '2026',
      quarter: '2',
      region: 'guangzhou',
      grid: 'R098_C041',
    })
  })
})
