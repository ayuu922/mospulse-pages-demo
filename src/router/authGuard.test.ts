import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createMemoryHistory,
  createRouter,
  isNavigationFailure,
  NavigationFailureType,
  type RouteRecordRaw,
} from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import { baseAppRoutes } from './index'
import { getSafeRedirect, installAuthGuard, startSessionRevalidation } from './authGuard'

const StubView = { template: '<div />' }

function createStubAuth(authenticated = false) {
  const state = { authenticated }
  return {
    state,
    isAuthenticated: () => state.authenticated,
  }
}

function createGuardedRouter(authenticated = false) {
  const auth = createStubAuth(authenticated)
  const routes: RouteRecordRaw[] = [
    {
      path: '/login',
      name: 'login',
      component: StubView,
      meta: { layout: 'auth', public: true },
    },
    { path: '/', name: 'home', component: StubView },
    { path: '/risk', name: 'risk', component: StubView },
    { path: '/dev/mapgis-runtime', name: 'dev-mapgis-runtime', component: StubView },
    { path: '/dev/mapgis-webclient-api', name: 'dev-mapgis-webclient-api', component: StubView },
    { path: '/dev/mapgis-official-basemap', name: 'dev-mapgis-official-basemap', component: StubView },
  ]
  const router = createRouter({ history: createMemoryHistory(), routes })
  installAuthGuard(router, auth)
  return { auth, router }
}

describe('getSafeRedirect', () => {
  it('preserves a single safe in-site path with query and hash', () => {
    expect(getSafeRedirect('/risk?year=2025#map')).toBe('/risk?year=2025#map')
  })

  it.each([
    undefined,
    null,
    '',
    ['/'],
    'risk',
    '//example.com',
    'https://example.com',
    'javascript:alert(1)',
    'https:example.com',
    '/risk\\example.com',
    '/login',
    '/login?redirect=/risk',
    '/login#form',
  ])('falls back to the home path for an unsafe redirect: %s', (value) => {
    expect(getSafeRedirect(value)).toBe('/')
  })
})

describe('installAuthGuard', () => {
  it.each([
    '/',
    '/risk',
    '/risk?year=2025&quarter=2&region=越秀区#map',
    '/dev/mapgis-runtime',
    '/dev/mapgis-webclient-api',
    '/dev/mapgis-official-basemap',
  ])('redirects an unauthenticated protected path to login: %s', async (path) => {
    const { router } = createGuardedRouter()

    await router.push('/login')
    await router.push(path)

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe(path)
  })

  it('keeps duplicate navigation on the public login route a successful no-op', async () => {
    const { router } = createGuardedRouter()

    await router.push('/login')
    const result = await router.push('/login')

    expect(isNavigationFailure(result, NavigationFailureType.duplicated)).toBe(true)
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('redirects an authenticated login visit to home without preserving login redirect data', async () => {
    const { router } = createGuardedRouter(true)

    await router.push('/login?redirect=/risk')

    expect(router.currentRoute.value.path).toBe('/')
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('allows authenticated business navigation and does not rewrite duplicate navigation', async () => {
    const { router } = createGuardedRouter(true)

    await router.push('/risk')
    const result = await router.push('/risk')

    expect(router.currentRoute.value.path).toBe('/risk')
    expect(isNavigationFailure(result, NavigationFailureType.duplicated)).toBe(true)
  })

  it('rechecks a protected history destination after logout', async () => {
    const { auth, router } = createGuardedRouter()

    await router.push('/login')
    auth.state.authenticated = true
    await router.push('/risk')
    auth.state.authenticated = false
    const backNavigation = new Promise<void>((resolve) => {
      const removeAfterEach = router.afterEach(() => {
        removeAfterEach()
        resolve()
      })
      router.back()
    })
    await backNavigation

    expect(router.currentRoute.value.path).toBe('/login')
  })

})

describe('startSessionRevalidation', () => {
  /**
   * 真实实现里 revalidate() 判定会话失效时会先清除本地会话再返回 false，
   * 因此后续导航到 /login 不会被守卫再弹回首页。stub 必须复现这一耦合。
   */
  function denySession(auth: ReturnType<typeof createStubAuth>) {
    return {
      revalidate: async () => {
        auth.state.authenticated = false
        return false
      },
    }
  }

  it('keeps the current page when the backend still accepts the session', async () => {
    const { router } = createGuardedRouter(true)
    await router.push('/risk')

    startSessionRevalidation(router, { revalidate: async () => true })
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/risk'))

    expect(router.currentRoute.value.path).toBe('/risk')
  })

  it('sends a denied session back to login and preserves the destination', async () => {
    const { auth, router } = createGuardedRouter(true)
    await router.push('/risk')

    startSessionRevalidation(router, denySession(auth))

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    expect(router.currentRoute.value.query.redirect).toBe('/risk')
  })

  it('stays put when the denied session has no protected page to leave', async () => {
    const { auth, router } = createGuardedRouter(false)
    await router.push('/login')

    startSessionRevalidation(router, denySession(auth))
    await vi.waitFor(() => expect(auth.state.authenticated).toBe(false))

    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('does not navigate while the first navigation is still unresolved', async () => {
    const { auth, router } = createGuardedRouter(true)
    let denied = false

    startSessionRevalidation(router, {
      revalidate: async () => {
        auth.state.authenticated = false
        denied = true
        return false
      },
    })
    await vi.waitFor(() => expect(denied).toBe(true))

    expect(router.currentRoute.value.name).toBeUndefined()
  })

  it('swallows a transport failure so a network error never breaks startup', async () => {
    const { router } = createGuardedRouter(true)
    await router.push('/risk')

    startSessionRevalidation(router, { revalidate: async () => { throw new Error('offline') } })
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/risk'))

    expect(router.currentRoute.value.path).toBe('/risk')
  })
})

describe('router and main registration contracts', () => {
  it('marks only /login as the auth layout and leaves existing routes on the default layout', async () => {
    const appRouter = await import('./index')
    const loginRoute = appRouter.default.getRoutes().find((route) => route.path === '/login')

    expect(loginRoute?.meta).toMatchObject({ layout: 'auth', public: true })
    expect(baseAppRoutes.every((route) => route.meta?.layout !== 'app')).toBe(true)
  })

  it('installs the auth guard before spatial route synchronization and revalidates after mount', () => {
    const source = readFileSync(join(process.cwd(), 'src/main.ts'), 'utf8')
    const authInstallation = source.indexOf('installAuthGuard(router)')
    const spatialInstallation = source.indexOf('installSpatialRouteSync(router, pinia)')
    const revalidation = source.indexOf('startSessionRevalidation(router)')
    const mounting = source.indexOf("app.mount('#app')")

    expect(authInstallation).toBeGreaterThanOrEqual(0)
    expect(spatialInstallation).toBeGreaterThan(authInstallation)
    expect(revalidation).toBeGreaterThan(mounting)
  })
})
