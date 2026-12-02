import { describe, expect, it, vi } from 'vitest'
import {
  AuthRequestError,
  createHttpAuth,
  normalizeAuthError,
  type AuthTransport,
  type StorageLike,
} from './httpAuth'

const SESSION_KEY = 'mosquitoai:http-auth:v1'

function createMemoryStorage(options: { failOnSet?: boolean; failOnRemove?: boolean } = {}) {
  const values = new Map<string, string>()
  const storage: StorageLike = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      if (options.failOnSet) throw new Error('storage blocked')
      values.set(key, value)
    },
    removeItem: (key) => {
      if (options.failOnRemove) throw new Error('storage blocked')
      values.delete(key)
    },
  }
  return { storage, values }
}

function httpError(status: number) {
  return { response: { status, data: { errorCode: 'X', message: '后端原始消息：不应出现在界面上' } } }
}

function createTransport(handlers: Partial<AuthTransport> = {}): AuthTransport {
  return {
    post: vi.fn(async () => ({ data: { token: 'token-1', username: 'demo-operator' } })),
    get: vi.fn(async () => ({ data: { username: 'demo-operator' } })),
    ...handlers,
  } as AuthTransport
}

describe('normalizeAuthError', () => {
  it.each([
    [401, '用户名或密码错误，请重试。'],
    [503, '登录服务不可用，请稍后重试。'],
    [400, '登录服务暂时不可用，请稍后重试。'],
    [500, '登录服务暂时不可用，请稍后重试。'],
  ])('maps status %i to a sanitized message', (status, message) => {
    const error = normalizeAuthError(httpError(status))

    expect(error).toBeInstanceOf(AuthRequestError)
    expect(error.message).toBe(message)
    expect(error.status).toBe(status)
    expect(error.retryable).toBe(true)
  })

  it('maps a missing response to a connection message', () => {
    const error = normalizeAuthError(new Error('Network Error'))

    expect(error.message).toBe('无法连接登录服务，请稍后重试。')
    expect(error.status).toBeUndefined()
  })

  it('never lets a raw backend message reach the UI', () => {
    const error = normalizeAuthError(httpError(401))

    expect(error.message).not.toContain('后端原始消息')
  })

  it('passes an existing AuthRequestError through unchanged', () => {
    const original = new AuthRequestError('已有错误', false, 401)

    expect(normalizeAuthError(original)).toBe(original)
  })
})

describe('createHttpAuth login', () => {
  it('stores the token returned by the backend', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport(), storage)

    await auth.login('demo-operator', 'secret')

    expect(values.get(SESSION_KEY)).toBe('token-1')
    expect(auth.isAuthenticated()).toBe(true)
  })

  it('sends the credentials to the login endpoint', async () => {
    const { storage } = createMemoryStorage()
    const transport = createTransport()
    const auth = createHttpAuth(transport, storage)

    await auth.login('demo-operator', 'secret')

    expect(transport.post).toHaveBeenCalledWith('/api/auth/login', {
      username: 'demo-operator',
      password: 'secret',
    })
  })

  it.each([[401], [503], [500]])('rejects with a mapped error for status %i', async (status) => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ post: vi.fn(async () => { throw httpError(status) }) }), storage)

    await expect(auth.login('demo-operator', 'wrong')).rejects.toBeInstanceOf(AuthRequestError)
    expect(values.has(SESSION_KEY)).toBe(false)
  })

  it('rejects with the connection message when the transport has no response', async () => {
    const { storage } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ post: vi.fn(async () => { throw new Error('Network Error') }) }), storage)

    await expect(auth.login('demo-operator', 'secret')).rejects.toThrow('无法连接登录服务，请稍后重试。')
  })

  it('rejects when the backend answers without a usable token', async () => {
    const { storage } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ post: vi.fn(async () => ({ data: { username: 'demo-operator' } })) }), storage)

    await expect(auth.login('demo-operator', 'secret')).rejects.toThrow('登录服务暂时不可用，请稍后重试。')
  })

  it('reports a storage failure instead of pretending the login succeeded', async () => {
    const { storage } = createMemoryStorage({ failOnSet: true })
    const auth = createHttpAuth(createTransport(), storage)

    await expect(auth.login('demo-operator', 'secret')).rejects.toThrow('无法保存登录状态，请重试。')
    expect(auth.isAuthenticated()).toBe(false)
  })

  it('treats a missing storage as a login failure rather than an unauthenticated success', async () => {
    const auth = createHttpAuth(createTransport(), null)

    await expect(auth.login('demo-operator', 'secret')).rejects.toThrow('无法保存登录状态，请重试。')
    expect(auth.isAuthenticated()).toBe(false)
  })

  it('clears a previous revocation after a successful login', async () => {
    const { storage } = createMemoryStorage()
    const auth = createHttpAuth(createTransport(), storage)

    await auth.login('demo-operator', 'secret')
    await auth.logout()
    await auth.login('demo-operator', 'secret')

    expect(auth.isAuthenticated()).toBe(true)
  })
})

describe('createHttpAuth logout', () => {
  it('clears the local token before the backend answers', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport(), storage)
    await auth.login('demo-operator', 'secret')

    const pending = auth.logout()

    expect(values.has(SESSION_KEY)).toBe(false)
    expect(auth.isAuthenticated()).toBe(false)
    await pending
  })

  it('notifies the backend with the bearer token', async () => {
    const { storage } = createMemoryStorage()
    const transport = createTransport()
    const auth = createHttpAuth(transport, storage)
    await auth.login('demo-operator', 'secret')

    await auth.logout()

    expect(transport.post).toHaveBeenCalledWith('/api/auth/logout', {}, {
      headers: { Authorization: 'Bearer token-1' },
    })
  })

  it('resolves even when the backend rejects the call', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ post: vi.fn(async () => { throw httpError(503) }) }), storage)
    await auth.login('demo-operator', 'secret').catch(() => undefined)

    await expect(auth.logout()).resolves.toBeUndefined()
    expect(values.has(SESSION_KEY)).toBe(false)
  })

  it('does not call the backend when there is no local session', async () => {
    const { storage } = createMemoryStorage()
    const transport = createTransport()
    const auth = createHttpAuth(transport, storage)

    await auth.logout()

    expect(transport.post).not.toHaveBeenCalled()
  })

  it('stays unauthenticated even when storage refuses to clear', async () => {
    const { storage, values } = createMemoryStorage({ failOnRemove: true })
    values.set(SESSION_KEY, 'token-1')
    const auth = createHttpAuth(createTransport(), storage)
    expect(auth.isAuthenticated()).toBe(true)

    await auth.logout()

    expect(auth.isAuthenticated()).toBe(false)
  })
})

describe('createHttpAuth session state', () => {
  it('is unauthenticated without a stored token', () => {
    const { storage } = createMemoryStorage()

    expect(createHttpAuth(createTransport(), storage).isAuthenticated()).toBe(false)
  })

  it('is unauthenticated when storage read throws', () => {
    const throwing: StorageLike = {
      getItem: () => { throw new Error('storage blocked') },
      setItem: () => undefined,
      removeItem: () => undefined,
    }

    expect(createHttpAuth(createTransport(), throwing).isAuthenticated()).toBe(false)
  })

  it('rejects an empty stored token', () => {
    const { storage, values } = createMemoryStorage()
    values.set(SESSION_KEY, '')

    expect(createHttpAuth(createTransport(), storage).isAuthenticated()).toBe(false)
  })
})

describe('createHttpAuth revalidate', () => {
  it('reports no session without touching the network', async () => {
    const { storage } = createMemoryStorage()
    const transport = createTransport()
    const auth = createHttpAuth(transport, storage)

    await expect(auth.revalidate()).resolves.toBe(false)
    expect(transport.get).not.toHaveBeenCalled()
  })

  it('keeps the session when the backend still accepts it', async () => {
    const { storage } = createMemoryStorage()
    const auth = createHttpAuth(createTransport(), storage)
    await auth.login('demo-operator', 'secret')

    await expect(auth.revalidate()).resolves.toBe(true)
    expect(auth.isAuthenticated()).toBe(true)
  })

  it('clears the session when the backend denies it', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ get: vi.fn(async () => { throw httpError(401) }) }), storage)
    await auth.login('demo-operator', 'secret')

    await expect(auth.revalidate()).resolves.toBe(false)
    expect(values.has(SESSION_KEY)).toBe(false)
    expect(auth.isAuthenticated()).toBe(false)
  })

  it('keeps the session on a transport failure so an offline backend does not log the user out', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(
      createTransport({ get: vi.fn(async () => { throw new Error('Network Error') }) }),
      storage,
    )
    await auth.login('demo-operator', 'secret')

    await expect(auth.revalidate()).resolves.toBe(true)
    expect(values.get(SESSION_KEY)).toBe('token-1')
  })

  it('clears the session when the backend answers without a username', async () => {
    const { storage, values } = createMemoryStorage()
    const auth = createHttpAuth(createTransport({ get: vi.fn(async () => ({ data: {} })) }), storage)
    await auth.login('demo-operator', 'secret')

    await expect(auth.revalidate()).resolves.toBe(false)
    expect(values.has(SESSION_KEY)).toBe(false)
  })
})
