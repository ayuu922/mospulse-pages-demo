import type { Router } from 'vue-router'

/** Pages 静态演示不启动登录接口或远程会话检查。 */
export function installAuthGuard(_router: Router): void {}

export function startSessionRevalidation(_router: Router): void {}
