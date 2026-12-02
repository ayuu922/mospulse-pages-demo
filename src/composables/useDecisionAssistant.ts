import { ref } from 'vue'
import { normalizeDecisionAssistantError } from '@/services/decisionAssistantService'
import type { DecisionAssistantApiResponse, DecisionAssistantRequest } from '@/types/decisionAssistant'

type AssistantRequester = (request: DecisionAssistantRequest, signal?: AbortSignal) => Promise<DecisionAssistantApiResponse>

/**
 * 管理左侧自然语言问答的请求生命周期。
 * context 变化会同时中止旧请求并用递增版本号屏蔽迟到响应，避免旧网格回答落入新网格。
 */
export function useDecisionAssistant(requester: AssistantRequester) {
  const loading = ref(false)
  const error = ref<string | null>(null)
  const retryable = ref(false)
  const currentContextId = ref('')
  const focusDistrict = ref<string | null>(null)
  let activeController: AbortController | null = null
  let contextVersion = 0

  function switchContext(contextId: string) {
    if (contextId === currentContextId.value) return
    contextVersion += 1
    activeController?.abort()
    activeController = null
    currentContextId.value = contextId
    focusDistrict.value = null
    loading.value = false
    error.value = null
    retryable.value = false
  }

  async function ask(request: DecisionAssistantRequest) {
    if (request.contextId !== currentContextId.value) return null
    const requestVersion = contextVersion
    activeController?.abort()
    const controller = new AbortController()
    activeController = controller
    loading.value = true
    error.value = null
    retryable.value = false
    try {
      const response = await requester(request, controller.signal)
      if (requestVersion !== contextVersion || response.contextId !== currentContextId.value) return null
      if (response.resolvedContext?.scope === 'district' && response.resolvedContext.district) {
        focusDistrict.value = response.resolvedContext.district
      }
      return response
    } catch (cause) {
      if (controller.signal.aborted || requestVersion !== contextVersion) return null
      const normalized = normalizeDecisionAssistantError(cause)
      error.value = normalized.message
      retryable.value = normalized.retryable
      throw normalized
    } finally {
      if (requestVersion === contextVersion) {
        loading.value = false
        if (activeController === controller) activeController = null
      }
    }
  }

  return { loading, error, retryable, currentContextId, focusDistrict, switchContext, ask }
}
