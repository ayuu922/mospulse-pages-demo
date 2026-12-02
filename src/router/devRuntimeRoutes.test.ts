import { describe, expect, it } from 'vitest'
import { navigationItems } from '@/config/navigation'
import router, { baseAppRoutes } from './index'

describe('MapGIS DEV Runtime route', () => {
  it('uses the same formal Scene loader for /scene and /scene-webclient', () => {
    const sceneRoute = baseAppRoutes.find((route) => route.path === '/scene')
    const sceneWebClientRoute = baseAppRoutes.find((route) => route.path === '/scene-webclient')

    expect(sceneRoute).toBeDefined()
    expect(sceneWebClientRoute).toBeDefined()
    expect(sceneRoute?.component).toBe(sceneWebClientRoute?.component)
  })
  it('只在DEV路由表中暴露runtime入口', () => {
    expect(router.getRoutes().some((route) => route.path === '/dev/mapgis-runtime')).toBe(true)
    expect(baseAppRoutes.some((route) => route.path === '/dev/mapgis-runtime')).toBe(false)
  })

  it('不把runtime probe加入正式侧栏', () => {
    expect(navigationItems.some((item) => item.path === '/dev/mapgis-runtime')).toBe(false)
  })
})
