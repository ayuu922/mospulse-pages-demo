import { spawn } from 'node:child_process'
import { promises as fs, statSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export const ALLOWED_ENV_KEYS = Object.freeze([
  'MOSQUITOAI_LLM_PROVIDER',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_MODEL',
  'DEEPSEEK_BASE_URL',
  'DEEPSEEK_TIMEOUT_SECONDS',
  'DEEPSEEK_MAX_TOKENS',
  'DEEPSEEK_THINKING',
  'DEEPSEEK_REASONING_EFFORT',
  'MOSQUITOAI_AUTH_USERNAME',
  'MOSQUITOAI_AUTH_PASSWORD',
  'MOSQUITOAI_PYTHON',
])

export const BACKEND_ENV_KEYS = Object.freeze([
  'MOSQUITOAI_LLM_PROVIDER',
  'DEEPSEEK_API_KEY',
  'DEEPSEEK_MODEL',
  'DEEPSEEK_BASE_URL',
  'DEEPSEEK_TIMEOUT_SECONDS',
  'DEEPSEEK_MAX_TOKENS',
  'DEEPSEEK_THINKING',
  'DEEPSEEK_REASONING_EFFORT',
  'MOSQUITOAI_AUTH_USERNAME',
  'MOSQUITOAI_AUTH_PASSWORD',
])

export const BACKEND_HOST = '127.0.0.1'
export const BACKEND_PORT = 8000
export const DEFAULT_PYTHON_PATH = String.raw`D:\Programs\anaconda3\envs\grade1\python.exe`

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_FRONTEND_DIR = path.resolve(SCRIPT_DIR, '..')
const DEFAULT_ROOT_DIR = path.resolve(DEFAULT_FRONTEND_DIR, '..')
const BACKEND_READY_TIMEOUT_MS = 15_000
const PORT_PROBE_TIMEOUT_MS = 300
const CHILD_STOP_TIMEOUT_MS = 2_000

export class DevStackStartupError extends Error {
  constructor(code, message, options = {}) {
    super(message, options)
    this.name = 'DevStackStartupError'
    this.code = code
  }
}

function parseEnvValue(rawValue) {
  const value = rawValue.trim()
  if (value.startsWith('"') || value.startsWith("'")) {
    const quote = value[0]
    for (let index = 1; index < value.length; index += 1) {
      if (value[index] === quote && value[index - 1] !== '\\') return value.slice(1, index)
    }
  }
  const commentIndex = value.search(/\s+#/)
  return (commentIndex >= 0 ? value.slice(0, commentIndex) : value).trim()
}

export function parseAllowedEnvFile(text) {
  const values = {}
  const allowed = new Set(ALLOWED_ENV_KEYS)
  for (const line of String(text).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = trimmed.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!match || !allowed.has(match[1])) continue
    values[match[1]] = parseEnvValue(match[2])
  }
  return values
}

export function mergeAllowedEnv(fileValues, systemEnv = process.env) {
  const merged = {}
  for (const key of ALLOWED_ENV_KEYS) {
    if (typeof fileValues?.[key] === 'string') merged[key] = fileValues[key]
    if (typeof systemEnv?.[key] === 'string') merged[key] = systemEnv[key]
  }
  return merged
}

function resolvePythonPath(rootDir, configuredPath) {
  const candidate = configuredPath?.trim() || DEFAULT_PYTHON_PATH
  return path.isAbsolute(candidate) ? candidate : path.resolve(rootDir, candidate)
}

export async function readStartupConfig({
  rootDir = DEFAULT_ROOT_DIR,
  frontendDir = DEFAULT_FRONTEND_DIR,
  envFilePath = path.join(rootDir, '.env'),
  systemEnv = process.env,
} = {}) {
  let content
  try {
    content = await fs.readFile(envFilePath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      throw new DevStackStartupError(
        'NEEDS_USER_LOCAL_ENV_SETUP',
        `请在 ${envFilePath} 中配置 DeepSeek 与登录凭据本地开发变量；该文件已被 Git 忽略。`,
        { cause: error },
      )
    }
    throw new DevStackStartupError('ENV_FILE_READ_FAILED', '无法读取本地开发配置文件。', { cause: error })
  }
  const environment = mergeAllowedEnv(parseAllowedEnvFile(content), systemEnv)
  return {
    rootDir,
    frontendDir,
    envFilePath,
    pythonPath: resolvePythonPath(rootDir, environment.MOSQUITOAI_PYTHON),
    port: BACKEND_PORT,
    environment,
  }
}

function isDirectory(filePath) {
  try {
    return statSync(filePath).isDirectory()
  } catch {
    return false
  }
}

function isFile(filePath) {
  try {
    return statSync(filePath).isFile()
  } catch {
    return false
  }
}

export function validateStartupConfig({ rootDir, pythonPath, environment, port = BACKEND_PORT, portAvailable = true }) {
  if (!rootDir || !isDirectory(rootDir)) {
    throw new DevStackStartupError('ROOT_PATH_NOT_FOUND', 'MosquitoAI Root 路径不存在。')
  }
  if (!pythonPath || !isFile(pythonPath)) {
    throw new DevStackStartupError('PYTHON_EXECUTABLE_NOT_FOUND', '配置的 Python 可执行文件不存在。')
  }
  if (String(environment?.MOSQUITOAI_LLM_PROVIDER ?? '').trim().toLowerCase() !== 'deepseek') {
    throw new DevStackStartupError('DEEPSEEK_PROVIDER_REQUIRED', '本地一键启动要求 MOSQUITOAI_LLM_PROVIDER=deepseek。')
  }
  if (!String(environment?.DEEPSEEK_API_KEY ?? '').trim()) {
    throw new DevStackStartupError('DEEPSEEK_KEY_REQUIRED', '请在本地 .env 中配置 DEEPSEEK_API_KEY。')
  }
  if (!String(environment?.MOSQUITOAI_AUTH_USERNAME ?? '').trim()) {
    throw new DevStackStartupError('AUTH_USERNAME_REQUIRED', '请在本地 .env 中配置 MOSQUITOAI_AUTH_USERNAME。')
  }
  if (!String(environment?.MOSQUITOAI_AUTH_PASSWORD ?? '').trim()) {
    throw new DevStackStartupError('AUTH_PASSWORD_REQUIRED', '请在本地 .env 中配置 MOSQUITOAI_AUTH_PASSWORD。')
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new DevStackStartupError('BACKEND_PORT_INVALID', 'Decision Assistant 端口配置无效。')
  }
  if (portAvailable === false) {
    throw new DevStackStartupError('BACKEND_PORT_IN_USE', '127.0.0.1:8000 已被其他进程占用。')
  }
  return true
}

export function buildBackendEnv(baseEnv, startupConfig) {
  const environment = { ...baseEnv, PYTHONPATH: startupConfig.rootDir }
  for (const key of BACKEND_ENV_KEYS) {
    if (typeof startupConfig.environment?.[key] === 'string') environment[key] = startupConfig.environment[key]
  }
  delete environment.MOSQUITOAI_PYTHON
  return environment
}

export function buildFrontendEnv(baseEnv) {
  const environment = { ...baseEnv }
  for (const key of ALLOWED_ENV_KEYS) delete environment[key]
  return environment
}

export function buildBackendSpawnSpec(startupConfig, environment) {
  return {
    command: startupConfig.pythonPath,
    args: ['-u', '-m', 'backend.app.main'],
    cwd: startupConfig.rootDir,
    env: environment,
    stdio: 'inherit',
    windowsHide: true,
  }
}

export function buildFrontendSpawnSpec(startupConfig, environment, forwardedArgs = []) {
  const vitePath = path.resolve(startupConfig.frontendDir, 'node_modules', 'vite', 'bin', 'vite.js')
  return {
    command: process.execPath,
    args: [vitePath, ...forwardedArgs],
    cwd: startupConfig.frontendDir,
    env: environment,
    stdio: 'inherit',
    windowsHide: true,
  }
}

export function probeTcpPort(host, port, timeoutMs = PORT_PROBE_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = (available) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(available)
    }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.setTimeout(timeoutMs, () => finish(false))
  })
}

export function isPortAvailable(host, port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen({ host, port }, () => {
      server.close(() => resolve(true))
    })
  })
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

export async function waitForBackendReady(child, {
  host = BACKEND_HOST,
  port = BACKEND_PORT,
  probePort = probeTcpPort,
  timeoutMs = BACKEND_READY_TIMEOUT_MS,
  intervalMs = 100,
  abortSignal,
} = {}) {
  let exitReject
  let errorReject
  let abortReject
  const childExit = new Promise((_, reject) => { exitReject = reject })
  const childError = new Promise((_, reject) => { errorReject = reject })
  const aborted = new Promise((_, reject) => { abortReject = reject })
  const onExit = (code, signal) => {
    child.__devStackExited = true
    exitReject(new DevStackStartupError('BACKEND_EXITED_BEFORE_READY', `后端在监听前退出（${signal || code || 'unknown'}）。`))
  }
  const onError = () => errorReject(new DevStackStartupError('BACKEND_SPAWN_FAILED', 'Decision Assistant 后端启动失败。'))
  const onAbort = () => abortReject(new DevStackStartupError('STARTUP_ABORTED', '启动已取消。'))
  child.once('exit', onExit)
  child.once('error', onError)
  abortSignal?.addEventListener('abort', onAbort, { once: true })
  const deadline = Date.now() + timeoutMs
  try {
    while (Date.now() < deadline) {
      if (await probePort(host, port)) return true
      await Promise.race([delay(intervalMs), childExit, childError, aborted])
    }
    throw new DevStackStartupError('BACKEND_NOT_READY', 'Decision Assistant 后端未在超时时间内监听 127.0.0.1:8000。')
  } finally {
    child.removeListener('exit', onExit)
    child.removeListener('error', onError)
    abortSignal?.removeEventListener('abort', onAbort)
  }
}

function waitForSignal(signalSource) {
  let cleanup = () => {}
  const promise = new Promise((resolve) => {
    const handlers = new Map()
    cleanup = () => {
      for (const [name, handler] of handlers) signalSource.removeListener(name, handler)
    }
    for (const name of ['SIGINT', 'SIGTERM']) {
      const handler = () => {
        cleanup()
        resolve(name)
      }
      handlers.set(name, handler)
      signalSource.once(name, handler)
    }
  })
  return { promise, cleanup: () => cleanup() }
}

function markExited(child) {
  child.__devStackExited = true
}

function waitForFirstChildExit(children, signalSource) {
  return new Promise((resolve) => {
    const listeners = []
    const cleanup = () => {
      for (const { child, event, listener } of listeners) child.removeListener(event, listener)
      signalSource.removeListener('SIGINT', onSignal)
      signalSource.removeListener('SIGTERM', onSignal)
    }
    const finish = (result) => {
      cleanup()
      resolve(result)
    }
    const onSignal = (signal) => finish({ kind: 'signal', signal })
    for (const child of children) {
      const onExit = (code, signal) => {
        markExited(child)
        finish({ kind: 'exit', child, code, signal })
      }
      const onError = () => {
        markExited(child)
        finish({ kind: 'error', child })
      }
      listeners.push({ child, event: 'exit', listener: onExit }, { child, event: 'error', listener: onError })
      child.once('exit', onExit)
      child.once('error', onError)
    }
    signalSource.once('SIGINT', onSignal)
    signalSource.once('SIGTERM', onSignal)
  })
}

async function stopChild(child) {
  if (!child || child.__devStackExited || child.exitCode !== null || child.signalCode !== null) return
  await new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.removeListener('exit', finish)
      child.removeListener('error', finish)
      resolve()
    }
    const timer = setTimeout(finish, CHILD_STOP_TIMEOUT_MS)
    child.once('exit', finish)
    child.once('error', finish)
    try {
      child.kill('SIGTERM')
    } catch {
      finish()
    }
  })
}

async function stopChildren(children) {
  for (const child of [...children].reverse()) await stopChild(child)
}

function exitCodeFor(result) {
  if (result.kind === 'signal') return 0
  if (result.kind === 'error') return 1
  if (typeof result.code === 'number') return result.code
  return result.signal ? 1 : 0
}

export async function runDevStack({
  startupConfig,
  rootDir = DEFAULT_ROOT_DIR,
  frontendDir = DEFAULT_FRONTEND_DIR,
  envFilePath,
  systemEnv = process.env,
  forwardedArgs = process.argv.slice(2),
  spawnProcess = (command, args, options) => spawn(command, args, options),
  waitForBackendReady: waitForReady = waitForBackendReady,
  isPortAvailable: checkPort = isPortAvailable,
  signalSource = process,
  logger = console,
} = {}) {
  const config = startupConfig || await readStartupConfig({ rootDir, frontendDir, envFilePath, systemEnv })
  const portAvailable = await checkPort(BACKEND_HOST, config.port)
  validateStartupConfig({ ...config, portAvailable })

  const backendEnv = buildBackendEnv(systemEnv, config)
  const frontendEnv = buildFrontendEnv(systemEnv)
  const backendSpec = buildBackendSpawnSpec(config, backendEnv)
  const frontendSpec = buildFrontendSpawnSpec(config, frontendEnv, forwardedArgs)
  const children = []
  const abortController = new AbortController()
  const signalWaiter = waitForSignal(signalSource)
  const signalPromise = signalWaiter.promise

  let backend
  try {
    logger.log('MosquitoAI Decision Assistant backend is starting on 127.0.0.1:8000.')
    backend = spawnProcess(backendSpec.command, backendSpec.args, backendSpec)
    children.push(backend)
    const readiness = Promise.resolve().then(() => waitForReady(backend, { port: config.port, abortSignal: abortController.signal }))
    const startupResult = await Promise.race([
      readiness.then(() => ({ kind: 'ready' })),
      signalPromise.then((signal) => ({ kind: 'signal', signal })),
    ])
    if (startupResult.kind === 'signal') {
      abortController.abort()
      await stopChildren(children)
      return 0
    }

    logger.log('Decision Assistant backend is ready; starting Vite frontend.')
    const frontend = spawnProcess(frontendSpec.command, frontendSpec.args, frontendSpec)
    children.push(frontend)
    const result = await waitForFirstChildExit(children, signalSource)
    await stopChildren(children)
    return exitCodeFor(result)
  } catch (error) {
    abortController.abort()
    await stopChildren(children)
    throw error
  } finally {
    abortController.abort()
    signalWaiter.cleanup()
  }
}

export function formatStartupError(error) {
  if (error instanceof DevStackStartupError) return `${error.code}: ${error.message}`
  return 'DEV_STACK_STARTUP_FAILED: 本地开发服务启动失败。'
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isEntrypoint) {
  runDevStack({ forwardedArgs: process.argv.slice(2) })
    .then((exitCode) => { process.exitCode = exitCode })
    .catch((error) => {
      console.error(formatStartupError(error))
      process.exitCode = 1
    })
}
