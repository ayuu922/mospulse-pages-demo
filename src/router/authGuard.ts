import type { Router } from 'vue-router'
import { httpAuth, type HttpAuth } from '@/auth/httpAuth'

const protocolPattern = /^[A-Za-z][A-Za-z0-9+.-]*:/
const loginPathPattern = /^\/login(?:$|[?#])/u

/** 只放行站内路径，避免 redirect 参数被用作开放重定向。 */
export function getSafeRedirect(raw: unknown): string {
  if (
    typeof raw !== 'string'
    || !raw.startsWith('/')
    || raw.startsWith('//')
    || raw.includes('\\')
    || protocolPattern.test(raw)
    || loginPathPattern.test(raw)
  ) {
    return '/'
  }
  return raw
}

/** 守卫只读同步的本地会话状态，每次导航都不产生网络请求。 */
export function installAuthGuard(
  router: Router,
  auth: Pick<HttpAuth, 'isAuthenticated'> = httpAuth,
): void {
  if (import.meta.env.MODE === 'pages-demo') return

  router.beforeEach((to) => {
    const isPublicLogin = to.path === '/login' && to.name === 'login'

    if (isPublicLogin) {
      return auth.isAuthenticated() ? { path: '/', replace: true } : true
    }

    if (auth.isAuthenticated()) return true

    return {
      name: 'login',
      query: { redirect: to.fullPath },
      replace: true,
    }
  })
}

/**
 * 启动时后台校验本地会话：守卫用的本地 token 可能已被后端重启或注销作废。
 * 仅当后端明确否认且用户当前停在受保护页面时才送回登录页。
 */
export function startSessionRevalidation(
  router: Router,
  auth: Pick<HttpAuth, 'revalidate'> = httpAuth,
): void {
  if (import.meta.env.MODE === 'pages-demo') return

  void auth.revalidate().then((isValid) => {
    if (isValid) return

    const current = router.currentRoute.value
    if (!current.name || current.name === 'login') return

    void router.replace({ name: 'login', query: { redirect: current.fullPath } })
  }).catch(() => undefined)
}
