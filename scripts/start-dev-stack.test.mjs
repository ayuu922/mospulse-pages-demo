import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

import {
  ALLOWED_ENV_KEYS,
  BACKEND_ENV_KEYS,
  DevStackStartupError,
  buildBackendEnv,
  buildBackendSpawnSpec,
  buildFrontendEnv,
  buildFrontendSpawnSpec,
  formatStartupError,
  mergeAllowedEnv,
  parseAllowedEnvFile,
  runDevStack,
  validateStartupConfig,
  waitForBackendReady,
} from './start-dev-stack.mjs'

class FakeChild extends EventEmitter {
  constructor(name) {
    super()
    this.name = name
    this.pid = FakeChild.nextPid++
    this.exitCode = null
    this.signalCode = null
    this.kills = []
  }

  kill(signal = 'SIGTERM') {
    this.kills.push(signal)
    this.signalCode = signal
    this.emit('exit', null, signal)
    return true
  }
}

FakeChild.nextPid = 41000

const FRONTEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT_DIR = path.resolve(FRONTEND_DIR, '..')

function validStartupConfig(overrides = {}) {
  return {
    rootDir: ROOT_DIR,
    frontendDir: FRONTEND_DIR,
    pythonPath: process.execPath,
    port: 8000,
    environment: {
      MOSQUITOAI_LLM_PROVIDER: 'deepseek',
      DEEPSEEK_API_KEY: 'safe-placeholder',
      DEEPSEEK_MODEL: 'deepseek-v4-flash',
      DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
      DEEPSEEK_TIMEOUT_SECONDS: '45',
      DEEPSEEK_MAX_TOKENS: '4096',
      DEEPSEEK_THINKING: 'enabled',
      DEEPSEEK_REASONING_EFFORT: 'max',
      MOSQUITOAI_AUTH_USERNAME: 'demo-operator',
      MOSQUITOAI_AUTH_PASSWORD: 'safe-placeholder-password',
    },
    ...overrides,
  }
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function tick() {
  return new Promise((resolve) => setImmediate(resolve))
}

const availablePort = async () => true

function childName(args) {
  return args.some((argument) => argument.endsWith(path.join('vite', 'bin', 'vite.js'))) ? 'vite' : 'backend'
}

test('parses only the allowlisted env keys with comments, whitespace, and common quotes', () => {
  const values = parseAllowedEnvFile(`
    # local-only configuration
    MOSQUITOAI_LLM_PROVIDER = "deepseek"
    DEEPSEEK_API_KEY='safe-placeholder'
    DEEPSEEK_BASE_URL = https://api.deepseek.com
    UNKNOWN_SECRET = should-not-cross-the-boundary
    export DEEPSEEK_MAX_TOKENS = "480" # trailing note
    DEEPSEEK_THINKING = enabled
    DEEPSEEK_REASONING_EFFORT = max
    MOSQUITOAI_AUTH_USERNAME = "demo-operator"
    MOSQUITOAI_AUTH_PASSWORD='safe-placeholder-password'
  `)

  assert.deepEqual(values, {
    MOSQUITOAI_LLM_PROVIDER: 'deepseek',
    DEEPSEEK_API_KEY: 'safe-placeholder',
    DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
    DEEPSEEK_MAX_TOKENS: '480',
    DEEPSEEK_THINKING: 'enabled',
    DEEPSEEK_REASONING_EFFORT: 'max',
    MOSQUITOAI_AUTH_USERNAME: 'demo-operator',
    MOSQUITOAI_AUTH_PASSWORD: 'safe-placeholder-password',
  })
  assert.deepEqual(Object.keys(values).sort(), ALLOWED_ENV_KEYS.filter((key) => key in values).sort())
})

test('system environment values override .env values without expanding the allowlist', () => {
  const merged = mergeAllowedEnv(
    { DEEPSEEK_API_KEY: 'file-secret', DEEPSEEK_MODEL: 'file-model', UNKNOWN: 'ignored' },
    { DEEPSEEK_API_KEY: 'system-secret', DEEPSEEK_MODEL: '', UNKNOWN: 'also-ignored' },
  )

  assert.equal(merged.DEEPSEEK_API_KEY, 'system-secret')
  assert.equal(merged.DEEPSEEK_MODEL, '')
  assert.equal(merged.UNKNOWN, undefined)
})

test('missing local .env is a safe setup error and never includes a key value', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'mosquitoai-startup-'))
  try {
    await assert.rejects(
      import('./start-dev-stack.mjs').then(({ readStartupConfig }) => readStartupConfig({
        rootDir: tempDir,
        envFilePath: path.join(tempDir, '.env'),
        systemEnv: { DEEPSEEK_API_KEY: 'safe-placeholder' },
      })),
      (error) => error instanceof DevStackStartupError
        && error.code === 'NEEDS_USER_LOCAL_ENV_SETUP'
        && !error.message.includes('safe-placeholder'),
    )
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('non-deepseek provider stops before any child process starts', () => {
  assert.throws(
    () => validateStartupConfig(validStartupConfig({ environment: { MOSQUITOAI_LLM_PROVIDER: 'fake', DEEPSEEK_API_KEY: 'safe-placeholder' } })),
    (error) => error.code === 'DEEPSEEK_PROVIDER_REQUIRED' && !error.message.includes('safe-placeholder'),
  )
})

test('missing DeepSeek key stops safely without echoing configuration values', () => {
  assert.throws(
    () => validateStartupConfig(validStartupConfig({ environment: { MOSQUITOAI_LLM_PROVIDER: 'deepseek' } })),
    (error) => error.code === 'DEEPSEEK_KEY_REQUIRED'
      && !error.message.includes('safe-placeholder')
      && !error.message.includes('deepseek-v4-flash'),
  )
})

test('missing login credentials stop safely without echoing configuration values', () => {
  for (const [key, code] of [['MOSQUITOAI_AUTH_USERNAME', 'AUTH_USERNAME_REQUIRED'],
    ['MOSQUITOAI_AUTH_PASSWORD', 'AUTH_PASSWORD_REQUIRED']]) {
    const environment = { ...validStartupConfig().environment }
    delete environment[key]
    assert.throws(
      () => validateStartupConfig(validStartupConfig({ environment })),
      (error) => error.code === code
        && !error.message.includes('safe-placeholder')
        && !error.message.includes('demo-operator'),
      `${key} 缺失时应以 ${code} 停止`,
    )
  }
})

test('blank login credentials are rejected like missing ones', () => {
  assert.throws(
    () => validateStartupConfig(validStartupConfig({
      environment: { ...validStartupConfig().environment, MOSQUITOAI_AUTH_USERNAME: '   ' },
    })),
    (error) => error.code === 'AUTH_USERNAME_REQUIRED',
  )
  assert.throws(
    () => validateStartupConfig(validStartupConfig({
      environment: { ...validStartupConfig().environment, MOSQUITOAI_AUTH_PASSWORD: '' },
    })),
    (error) => error.code === 'AUTH_PASSWORD_REQUIRED',
  )
})

test('missing Python executable and occupied backend port stop before spawning', () => {
  assert.throws(
    () => validateStartupConfig(validStartupConfig({ pythonPath: 'D:/missing/python.exe' })),
    (error) => error.code === 'PYTHON_EXECUTABLE_NOT_FOUND',
  )
  assert.throws(
    () => validateStartupConfig(validStartupConfig({ portAvailable: false })),
    (error) => error.code === 'BACKEND_PORT_IN_USE',
  )
})

test('backend receives only backend configuration while frontend strips all DeepSeek values', () => {
  const config = validStartupConfig()
  const backendEnv = buildBackendEnv({ PATH: 'safe-path' }, config)
  const frontendEnv = buildFrontendEnv({
    PATH: 'safe-path',
    MOSQUITOAI_LLM_PROVIDER: 'deepseek',
    DEEPSEEK_API_KEY: 'safe-placeholder',
    DEEPSEEK_MODEL: 'deepseek-v4-flash',
    DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
    DEEPSEEK_TIMEOUT_SECONDS: '45',
    DEEPSEEK_MAX_TOKENS: '4096',
    DEEPSEEK_THINKING: 'enabled',
    DEEPSEEK_REASONING_EFFORT: 'max',
    MOSQUITOAI_AUTH_USERNAME: 'demo-operator',
    MOSQUITOAI_AUTH_PASSWORD: 'safe-placeholder-password',
    MOSQUITOAI_PYTHON: 'D:/python.exe',
  })

  assert.equal(backendEnv.PYTHONPATH, config.rootDir)
  for (const key of BACKEND_ENV_KEYS) assert.equal(backendEnv[key], config.environment[key])
  assert.equal(backendEnv.MOSQUITOAI_PYTHON, undefined)
  assert.equal(frontendEnv.PATH, 'safe-path')
  assert.equal(frontendEnv.DEEPSEEK_API_KEY, undefined)
  assert.equal(frontendEnv.DEEPSEEK_MODEL, undefined)
  assert.equal(frontendEnv.DEEPSEEK_THINKING, undefined)
  assert.equal(frontendEnv.DEEPSEEK_REASONING_EFFORT, undefined)
  assert.equal(frontendEnv.MOSQUITOAI_LLM_PROVIDER, undefined)
  assert.equal(frontendEnv.MOSQUITOAI_PYTHON, undefined)
  // 登录凭据只进后端进程：前端产物与 Vite 进程都不得携带。
  assert.equal(frontendEnv.MOSQUITOAI_AUTH_USERNAME, undefined)
  assert.equal(frontendEnv.MOSQUITOAI_AUTH_PASSWORD, undefined)
})

test('spawn specs use Python module mode and the local Vite executable without shell composition', () => {
  const config = validStartupConfig()
  const backend = buildBackendSpawnSpec(config, { TEST: 'backend' })
  const frontend = buildFrontendSpawnSpec(config, { TEST: 'frontend' }, ['--host', '127.0.0.1'])

  assert.deepEqual(backend.args, ['-u', '-m', 'backend.app.main'])
  assert.equal(backend.cwd, config.rootDir)
  assert.equal(backend.env.TEST, 'backend')
  assert.equal(frontend.cwd, config.frontendDir)
  assert.equal(frontend.args[0], path.join(config.frontendDir, 'node_modules', 'vite', 'bin', 'vite.js'))
  assert.deepEqual(frontend.args.slice(1), ['--host', '127.0.0.1'])
  assert.equal(frontend.env.TEST, 'frontend')
})

test('backend readiness is awaited before the Vite child is spawned', async () => {
  const ready = deferred()
  const spawned = []
  const spawnProcess = (command, args, options) => {
    const child = new FakeChild(childName(args))
    spawned.push({ command, args, options, child })
    return child
  }
  const running = runDevStack({
    startupConfig: validStartupConfig(),
    systemEnv: {},
    spawnProcess,
    isPortAvailable: availablePort,
    waitForBackendReady: () => ready.promise,
    signalSource: new EventEmitter(),
    logger: { log() {}, error() {} },
  })

  await tick()
  assert.equal(spawned.length, 1)
  assert.equal(spawned[0].child.name, 'backend')
  ready.resolve()
  await tick()
  assert.equal(spawned.length, 2)
  assert.equal(spawned[1].child.name, 'vite')
  spawned[1].child.emit('exit', 0, null)
  assert.equal(await running, 0)
  assert.deepEqual(spawned[0].child.kills, ['SIGTERM'])
})

test('backend exit terminates the Vite sibling and returns non-zero', async () => {
  const spawned = []
  const spawnProcess = (command, args, options) => {
    const child = new FakeChild(childName(args))
    spawned.push({ command, args, options, child })
    return child
  }
  const running = runDevStack({
    startupConfig: validStartupConfig(),
    spawnProcess,
    isPortAvailable: availablePort,
    waitForBackendReady: async () => undefined,
    signalSource: new EventEmitter(),
    logger: { log() {}, error() {} },
  })

  await tick()
  spawned[0].child.emit('exit', 1, null)
  assert.equal(await running, 1)
  assert.deepEqual(spawned[1].child.kills, ['SIGTERM'])
})

test('Vite exit terminates the backend sibling and preserves a non-zero exit', async () => {
  const spawned = []
  const spawnProcess = (command, args, options) => {
    const child = new FakeChild(childName(args))
    spawned.push({ command, args, options, child })
    return child
  }
  const running = runDevStack({
    startupConfig: validStartupConfig(),
    spawnProcess,
    isPortAvailable: availablePort,
    waitForBackendReady: async () => undefined,
    signalSource: new EventEmitter(),
    logger: { log() {}, error() {} },
  })

  await tick()
  spawned[1].child.emit('exit', 2, null)
  assert.equal(await running, 2)
  assert.deepEqual(spawned[0].child.kills, ['SIGTERM'])
})

test('Ctrl+C cleans up only this stack and returns success', async () => {
  const spawned = []
  const signalSource = new EventEmitter()
  const spawnProcess = (command, args, options) => {
    const child = new FakeChild(childName(args))
    spawned.push({ command, args, options, child })
    return child
  }
  const running = runDevStack({
    startupConfig: validStartupConfig(),
    spawnProcess,
    isPortAvailable: availablePort,
    waitForBackendReady: async () => undefined,
    signalSource,
    logger: { log() {}, error() {} },
  })

  await tick()
  signalSource.emit('SIGINT')
  assert.equal(await running, 0)
  assert.deepEqual(spawned[0].child.kills, ['SIGTERM'])
  assert.deepEqual(spawned[1].child.kills, ['SIGTERM'])
})

test('backend startup failure never starts Vite and cleans the backend child', async () => {
  const backend = new FakeChild('backend')
  let spawnCount = 0
  await assert.rejects(
    runDevStack({
      startupConfig: validStartupConfig(),
      spawnProcess: () => {
        spawnCount += 1
        return backend
      },
      isPortAvailable: availablePort,
      waitForBackendReady: async () => { throw new DevStackStartupError('BACKEND_NOT_READY', 'backend failed') },
      signalSource: new EventEmitter(),
      logger: { log() {}, error() {} },
    }),
    (error) => error.code === 'BACKEND_NOT_READY',
  )
  assert.equal(spawnCount, 1)
  assert.deepEqual(backend.kills, ['SIGTERM'])
})

test('waitForBackendReady probes until the backend port accepts connections', async () => {
  const child = new FakeChild('backend')
  let probes = 0
  await waitForBackendReady(child, {
    probePort: async () => {
      probes += 1
      return probes >= 2
    },
    timeoutMs: 100,
    intervalMs: 0,
  })
  assert.equal(probes, 2)
})

test('startup errors are formatted without exposing any environment value', () => {
  const output = formatStartupError(new DevStackStartupError(
    'DEEPSEEK_KEY_REQUIRED',
    '请在本地 .env 中配置 DeepSeek 开发变量。',
  ))
  assert.match(output, /DEEPSEEK_KEY_REQUIRED/)
  assert.doesNotMatch(output, /safe-placeholder|deepseek-v4-flash|api\.deepseek\.com/)
})

test('package scripts keep a pure frontend command separate from the full stack command', async () => {
  const packageJson = JSON.parse(await import('node:fs/promises').then(({ readFile }) => readFile(new URL('../package.json', import.meta.url), 'utf8')))
  assert.equal(packageJson.scripts['dev:frontend'], 'vite')
  assert.equal(packageJson.scripts.dev, 'node scripts/start-dev-stack.mjs')
})
