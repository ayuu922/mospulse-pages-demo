import axios, { type AxiosRequestConfig } from 'axios'

const SESSION_KEY = 'mosquitoai:http-auth:v1'
const LOGIN_URL = '/api/auth/login'
const LOGOUT_URL = '/api/auth/logout'
const SESSION_URL = '/api/auth/session'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface AuthTransport {
  post(url: string, body: unknown, config?: AxiosRequestConfig): Promise<{ data: unknown }>
  get(url: string, config?: AxiosRequestConfig): Promise<{ data: unknown }>
}

export interface HttpAuth {
  login(username: string, password: string): Promise<void>
  logout(): Promise<void>
  isAuthenticated(): boolean
  revalidate(): Promise<boolean>
}

type ErrorRecord = Record<string, unknown>

export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'AuthRequestError'
  }
}

function asRecord(value: unknown): ErrorRecord | null {
  return value !== null && typeof value === 'object' ? value as ErrorRecord : null
}

function responseStatus(cause: unknown) {
  const error = asRecord(cause)
  const response = asRecord(error?.response)
  const status = response?.status ?? error?.status
  return typeof status === 'number' ? status : undefined
}

function readToken(payload: unknown) {
  const token = asRecord(payload)?.token
  return typeof token === 'string' && token.length > 0 ? token : null
}

function readUsername(payload: unknown) {
  const username = asRecord(payload)?.username
  return typeof username === 'string' && username.length > 0 ? username : null
}

export function normalizeAuthError(cause: unknown): AuthRequestError {
  if (cause instanceof AuthRequestError) return cause

  const status = responseStatus(cause)
  if (status === 401) return new AuthRequestError('用户名或密码错误，请重试。', true, status)
  if (status === 503) return new AuthRequestError('登录服务不可用，请稍后重试。', true, status)
  if (status !== undefined) return new AuthRequestError('登录服务暂时不可用，请稍后重试。', true, status)
  return new AuthRequestError('无法连接登录服务，请稍后重试。', true)
}

const axiosTransport: AuthTransport = {
  post: (url, body, config) => axios.post(url, body, config),
  get: (url, config) => axios.get(url, config),
}

function resolveBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null
    return window.sessionStorage
  } catch {
    return null
  }
}

export function createHttpAuth(
  transport: AuthTransport = axiosTransport,
  storage?: StorageLike | null,
): HttpAuth {
  let browserStorageResolved = false
  let browserStorage: StorageLike | null = null
  let revoked = false

  function getStorage() {
    if (storage !== undefined) return storage
    if (!browserStorageResolved) {
      browserStorageResolved = true
      browserStorage = resolveBrowserStorage()
    }
    return browserStorage
  }

  /** 本地 token 是唯一的同步认证依据；撤销后立即失效，不等后端回应。 */
  function sessionToken() {
    if (revoked) return null

    try {
      const token = getStorage()?.getItem(SESSION_KEY)
      return typeof token === 'string' && token.length > 0 ? token : null
    } catch {
      return null
    }
  }

  function clearSession() {
    revoked = true
    try {
      getStorage()?.removeItem(SESSION_KEY)
    } catch {
      // Storage 拒绝清除时保持当前实例未认证，避免把失败状态暴露为已登录。
    }
  }

  function authorization(token: string): AxiosRequestConfig {
    return { headers: { Authorization: `Bearer ${token}` } }
  }

  return {
    async login(username, password) {
      let payload: unknown
      try {
        ({ data: payload } = await transport.post(LOGIN_URL, { username, password }))
      } catch (cause) {
        throw normalizeAuthError(cause)
      }

      const token = readToken(payload)
      if (!token) throw new AuthRequestError('登录服务暂时不可用，请稍后重试。', true)

      try {
        const currentStorage = getStorage()
        if (!currentStorage) throw new Error('storage unavailable')
        currentStorage.setItem(SESSION_KEY, token)
      } catch {
        throw new AuthRequestError('无法保存登录状态，请重试。', true)
      }

      revoked = false
    },

    async logout() {
      const token = sessionToken()
      clearSession()
      if (!token) return

      try {
        await transport.post(LOGOUT_URL, {}, authorization(token))
      } catch {
        // 本地状态已清除；后端注销失败不应把用户留在“登出失败”的状态里。
      }
    },

    isAuthenticated() {
      return sessionToken() !== null
    },

    async revalidate() {
      const token = sessionToken()
      if (!token) return false

      try {
        const { data } = await transport.get(SESSION_URL, authorization(token))
        if (readUsername(data)) return true
        clearSession()
        return false
      } catch (cause) {
        // 只有后端明确否认会话时才登出；网络故障保留本地会话，避免离线时被踢出。
        if (responseStatus(cause) === 401) {
          clearSession()
          return false
        }
        return true
      }
    },
  }
}

export const httpAuth = createHttpAuth()
