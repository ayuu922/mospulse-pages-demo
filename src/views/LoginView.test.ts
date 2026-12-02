// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthRequestError } from '@/auth/httpAuth'
import LoginView from './LoginView.vue'

const mocks = vi.hoisted(() => ({
  router: {
    replace: vi.fn().mockResolvedValue(undefined),
  },
  route: {
    query: {} as Record<string, unknown>,
  },
  auth: {
    login: vi.fn(),
  },
}))

vi.mock('vue-router', () => ({
  useRouter: () => mocks.router,
  useRoute: () => mocks.route,
}))

// 只替换 httpAuth 实例，保留真实的 AuthRequestError，组件才能按类型取错误文案。
vi.mock('@/auth/httpAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/auth/httpAuth')>()),
  httpAuth: mocks.auth,
}))

const CREDENTIALS_MESSAGE = '用户名或密码错误，请重试。'
const UNAVAILABLE_MESSAGE = '登录服务不可用，请稍后重试。'

function mountLogin(query: Record<string, unknown> = {}) {
  mocks.route.query = query
  return mount(LoginView)
}

function formOf(wrapper: VueWrapper) {
  return wrapper.get('[data-login-form]')
}

async function submitCredentials(wrapper: VueWrapper, username: string, password: string) {
  await wrapper.get('input[name="username"]').setValue(username)
  await wrapper.get('input[name="password"]').setValue(password)
  await formOf(wrapper).trigger('submit')
  await flushPromises()
}

describe('LoginView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.route.query = {}
    mocks.auth.login.mockResolvedValue(undefined)
    mocks.router.replace.mockResolvedValue(undefined)
  })

  it('renders the approved MosPulse brand story and clear login entry', () => {
    const wrapper = mountLogin()
    const username = wrapper.get('input[name="username"]')
    const password = wrapper.get('input[name="password"]')

    expect(wrapper.get('[data-brand-mark]').attributes('src')).toContain('mospulse-mark.png')
    expect(wrapper.get('[data-brand-name]').text()).toBe('蚊风而动 MosPulse')
    expect(wrapper.get('[data-brand-subtitle]').text()).toBe(
      '城市蚊媒风险空间智能研判与辅助决策平台',
    )
    expect(wrapper.get('.login-page__welcome h1').text()).toBe(
      '洞察蚊媒风险脉动，辅助科学防控。',
    )
    expect(wrapper.get('.login-page__description').text()).toBe(
      '融合蚊媒监测、气象、人口、重点场所和微生境等多源空间数据，识别风险变化、热点聚集与暴露对象，为管理部门提供可解释、可追溯的研判依据和防控建议。',
    )
    expect(wrapper.findAll('[data-capability-item]').map((item) => item.text())).toEqual([
      '风险变化研判',
      '热点空间识别',
      '重点对象暴露分析',
      '防控建议辅助',
    ])
    expect(wrapper.get('.login-card')).toBeTruthy()
    expect(wrapper.get('.login-card__heading h2').text()).toBe('登录 MosPulse')
    expect(wrapper.get('.login-card__heading p').text()).toBe('使用授权账号进入平台')
    expect(wrapper.get('label[for="login-username"]').text()).toContain('用户名')
    expect(wrapper.get('label[for="login-password"]').text()).toContain('密码')
    expect(username.attributes('type')).toBe('text')
    expect(username.attributes('autocomplete')).toBe('username')
    expect(password.attributes('type')).toBe('password')
    expect(password.attributes('autocomplete')).toBe('current-password')
    expect(wrapper.get('button[type="submit"]').text()).toBe('进入平台')
    expect(wrapper.get('[data-login-error]').attributes('aria-live')).toBe('polite')
    expect(wrapper.get('.login-page__slogan').text()).toBe('—— 蚊风而动，智防先行 ——')
    expect(wrapper.text()).not.toContain('欢迎登录')
    expect(wrapper.text()).not.toContain('MosquitoAI')
    expect(wrapper.text()).not.toContain('DEMO_ONLY')
    expect(wrapper.text()).not.toContain('本地演示环境，不连接生产账号体系。')
    expect(wrapper.text()).not.toContain('记住我')
    expect(wrapper.text()).not.toContain('忘记密码')
  })

  it('renders the formal PNG hero instead of the previous self-drawn SVG illustration', () => {
    const source = readFileSync(join(process.cwd(), 'src/views/LoginView.vue'), 'utf8')
    const wrapper = mountLogin()
    const hero = wrapper.get('[data-login-hero]')

    expect(source).toContain("import loginHeroImage from '@/assets/login-hero.png'")
    expect(source).toContain(':src="loginHeroImage"')
    expect(source).not.toContain('login-map-fade')
    expect(source).not.toContain('login-city-grid')
    expect(source).not.toContain('mix-blend-mode')
    expect(source).not.toContain('mask-image')
    expect(source).not.toContain('-webkit-mask-image')
    expect(hero.element.tagName).toBe('IMG')
    expect(hero.attributes('src')).toMatch(/login-hero\.png(?:$|[?#])/u)
    expect(hero.attributes('alt')).toBe('')
    expect(hero.attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('.login-page__illustration svg').exists()).toBe(false)
  })

  it('never carries credentials in the shipped bundle', () => {
    const source = readFileSync(join(process.cwd(), 'src/views/LoginView.vue'), 'utf8')

    expect(source).not.toContain('123321')
    expect(source).not.toContain('demoAuth')
    expect(source).not.toMatch(/password\s*===/)
  })

  it('submits the form with Enter and replaces to a safe redirect after success', async () => {
    const wrapper = mountLogin({ redirect: '/risk?year=2025#map' })

    await wrapper.get('input[name="username"]').setValue('operator')
    await wrapper.get('input[name="password"]').setValue('secret')
    await wrapper.get('input[name="password"]').trigger('keydown.enter')
    await formOf(wrapper).trigger('submit')
    await flushPromises()

    expect(mocks.auth.login).toHaveBeenCalledWith('operator', 'secret')
    expect(mocks.router.replace).toHaveBeenCalledWith('/risk?year=2025#map')
  })

  it('shows a non-sensitive credential error and does not navigate when the backend rejects the login', async () => {
    mocks.auth.login.mockRejectedValue(new AuthRequestError(CREDENTIALS_MESSAGE, true, 401))
    const wrapper = mountLogin()

    await submitCredentials(wrapper, 'operator', 'wrong-password')

    expect(wrapper.get('[data-login-error]').text()).toBe(CREDENTIALS_MESSAGE)
    expect(wrapper.get('[data-login-error]').text()).not.toContain('operator')
    expect(wrapper.get('[data-login-error]').text()).not.toContain('wrong-password')
    expect(mocks.router.replace).not.toHaveBeenCalled()
  })

  it('reports an unavailable login service without blaming the credentials', async () => {
    mocks.auth.login.mockRejectedValue(new AuthRequestError(UNAVAILABLE_MESSAGE, true, 503))
    const wrapper = mountLogin()

    await submitCredentials(wrapper, 'operator', 'secret')

    const message = wrapper.get('[data-login-error]').text()
    expect(message).toBe(UNAVAILABLE_MESSAGE)
    expect(message).not.toContain('用户名或密码错误')
    expect(mocks.router.replace).not.toHaveBeenCalled()
  })

  it('reports a transport failure without leaking the raw error', async () => {
    mocks.auth.login.mockRejectedValue(new AuthRequestError('无法连接登录服务，请稍后重试。', true))
    const wrapper = mountLogin()

    await submitCredentials(wrapper, 'operator', 'secret')

    expect(wrapper.get('[data-login-error]').text()).toBe('无法连接登录服务，请稍后重试。')
  })

  it('falls back to a generic message when login fails with an unexpected error', async () => {
    mocks.auth.login.mockRejectedValue(new Error('Network Error'))
    const wrapper = mountLogin()

    await submitCredentials(wrapper, 'operator', 'secret')

    expect(wrapper.get('[data-login-error]').text()).toBe(UNAVAILABLE_MESSAGE)
    expect(wrapper.get('[data-login-error]').text()).not.toContain('Network Error')
  })

  it('falls back to home when a successful login receives an unsafe redirect', async () => {
    const wrapper = mountLogin({ redirect: '//example.com' })

    await submitCredentials(wrapper, 'operator', 'secret')

    expect(mocks.router.replace).toHaveBeenCalledWith('/')
  })

  it('reports a navigation failure separately from a login failure', async () => {
    mocks.router.replace.mockRejectedValue(new Error('navigation aborted'))
    const wrapper = mountLogin()

    await submitCredentials(wrapper, 'operator', 'secret')

    expect(wrapper.get('[data-login-error]').text()).toBe('登录后无法打开目标页面，请稍后重试。')
    expect(mocks.auth.login).toHaveBeenCalledTimes(1)
  })

  it('toggles password visibility without submitting or clearing the value', async () => {
    const wrapper = mountLogin()
    const password = wrapper.get('input[name="password"]')
    const toggle = wrapper.get('[data-password-toggle]')

    await password.setValue('secret')
    await toggle.trigger('click')
    expect(password.attributes('type')).toBe('text')
    expect((password.element as HTMLInputElement).value).toBe('secret')
    expect(mocks.auth.login).not.toHaveBeenCalled()

    await toggle.trigger('click')
    expect(password.attributes('type')).toBe('password')
  })

  it('prevents re-entrant submissions while the login request is in flight', async () => {
    let resolveLogin!: () => void
    mocks.auth.login.mockReturnValue(new Promise<void>((resolve) => {
      resolveLogin = resolve
    }))
    const wrapper = mountLogin()

    await formOf(wrapper).trigger('submit')
    await nextTick()

    expect(mocks.auth.login).toHaveBeenCalledTimes(1)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()

    await formOf(wrapper).trigger('submit')

    expect(mocks.auth.login).toHaveBeenCalledTimes(1)

    resolveLogin()
    await flushPromises()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('starts clean when the login view is mounted after logout', async () => {
    const first = mountLogin()
    await submitCredentials(first, 'operator', 'secret')
    first.unmount()

    const second = mountLogin()

    expect((second.get('input[name="username"]').element as HTMLInputElement).value).toBe('')
    expect((second.get('input[name="password"]').element as HTMLInputElement).value).toBe('')
    expect(second.get('input[name="password"]').attributes('type')).toBe('password')
    expect(second.get('[data-login-error]').text()).toBe('')
  })
})
