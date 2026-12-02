import { ref, shallowRef } from 'vue'
import type { AsyncDataStatus, DataSourceKind } from '@/types/viewModels/common'
import type { AdapterResult } from '@/adapters/dataAdapter'

/**
 * 统一处理 Adapter 的加载、空数据、错误、离线以及快速切换时的旧请求覆盖问题。
 * 页面只负责触发 execute 和展示状态，不再重复编写异步竞争保护。
 */
export function useAdapterResource<TParameters, TData>(
  loader: (parameters: TParameters) => Promise<AdapterResult<TData>>,
) {
  const data = shallowRef<TData | null>(null)
  const status = ref<AsyncDataStatus>('idle')
  const message = ref<string | null>(null)
  const source = ref<DataSourceKind | null>(null)
  const receivedAt = ref<string | null>(null)
  let activeRequestId = 0

  async function execute(parameters: TParameters) {
    const requestId = ++activeRequestId
    // 筛选条件一旦变化就移除旧时间片，避免加载期间把旧结果误呈现为新上下文。
    data.value = null
    status.value = 'loading'
    message.value = null
    source.value = null
    receivedAt.value = null

    try {
      const result = await loader(parameters)
      if (requestId !== activeRequestId) return null

      source.value = result.source
      receivedAt.value = result.receivedAt
      message.value = result.message ?? null
      status.value = result.status
      data.value = result.status === 'ready' ? result.data : null
      return data.value
    } catch (caughtError: unknown) {
      if (requestId !== activeRequestId) return null
      data.value = null
      status.value = 'error'
      message.value =
        caughtError instanceof Error ? caughtError.message : '页面数据加载失败'
      return null
    }
  }

  function reset() {
    activeRequestId += 1
    data.value = null
    status.value = 'idle'
    message.value = null
    source.value = null
    receivedAt.value = null
  }

  return {
    data,
    status,
    message,
    source,
    receivedAt,
    execute,
    reset,
  }
}
