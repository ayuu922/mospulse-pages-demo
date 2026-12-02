import type { Router } from 'vue-router'

const protocolPattern = /^[A-Za-z][A-Za-z0-9+.-]*:/
const loginPathPattern = /^\/login(?:$|[?#])/u

/** 与完整应用共用的站内 redirect 校验，防止登录地址被用作开放重定向。 */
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

/** Pages 静态演示不启动登录接口或远程会话检查。 */
export function installAuthGuard(_router: Router): void {}

export function startSessionRevalidation(_router: Router): void {}
