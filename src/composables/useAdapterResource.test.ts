import { describe, expect, it } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import { useAdapterResource } from './useAdapterResource'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolver) => { resolve = resolver })
  return { promise, resolve }
}

describe('useAdapterResource', () => {
  it('切换筛选后立即清除旧时间片，避免加载期间把旧结果显示成新上下文', async () => {
    const pending = deferred<ReturnType<typeof createReadyResult<string>>>()
    const resource = useAdapterResource<number, string>((id) =>
      id === 1 ? Promise.resolve(createReadyResult('old', 'processed')) : pending.promise,
    )

    await resource.execute(1)
    const nextRun = resource.execute(2)

    expect(resource.status.value).toBe('loading')
    expect(resource.data.value).toBeNull()

    pending.resolve(createReadyResult('new', 'processed'))
    await nextRun
  })

  it('keeps the latest filter request when an older response arrives later', async () => {
    const first = deferred<ReturnType<typeof createReadyResult<string>>>()
    const second = deferred<ReturnType<typeof createReadyResult<string>>>()
    const resource = useAdapterResource<number, string>((id) => id === 1 ? first.promise : second.promise)

    const firstRun = resource.execute(1)
    const secondRun = resource.execute(2)
    second.resolve(createReadyResult('new', 'processed'))
    await secondRun
    first.resolve(createReadyResult('old', 'processed'))
    await firstRun

    expect(resource.data.value).toBe('new')
    expect(resource.status.value).toBe('ready')
  })
})
