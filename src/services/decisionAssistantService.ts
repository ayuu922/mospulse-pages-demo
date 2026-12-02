import axios, { type AxiosRequestConfig } from 'axios'
import type {
  DecisionAssistantApiResponse,
  DecisionAssistantRequest,
  DecisionContextIdentity,
} from '@/types/decisionAssistant'

type DecisionAssistantTransport = (
  url: string,
  body: DecisionAssistantRequest,
  config?: AxiosRequestConfig,
) => Promise<{ data: DecisionAssistantApiResponse }>

type ErrorRecord = Record<string, unknown>

export class DecisionAssistantRequestError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly status?: number,
  ) {
    super(message)
    this.name = 'DecisionAssistantRequestError'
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

function responseMessage(cause: unknown) {
  const error = asRecord(cause)
  const response = asRecord(error?.response)
  const data = response?.data
  if (typeof data === 'string') return data
  const payload = asRecord(data)
  const message = payload?.message ?? payload?.detail
  return typeof message === 'string' ? message : ''
}

function isConversationHistoryContractError(message: string) {
  return /conversation\s*history|额外字段|additional[\s-]+fields?|extra[\s-]+fields?/i.test(message)
}

export function normalizeDecisionAssistantError(cause: unknown) {
  if (cause instanceof DecisionAssistantRequestError) return cause

  const status = responseStatus(cause)
  const backendMessage = responseMessage(cause)
  if (status === 400 && isConversationHistoryContractError(backendMessage)) {
    return new DecisionAssistantRequestError('当前问答暂不可用，请稍后重试', false, status)
  }
  if (status === 400) return new DecisionAssistantRequestError('当前问答请求无效，请重新提问', true, status)
  if (status === 404) return new DecisionAssistantRequestError('当前上下文暂无可用正式数据', false, status)
  if (status === 503) return new DecisionAssistantRequestError('当前助手暂时无法生成回答，请重试', true, status)
  if (status !== undefined) return new DecisionAssistantRequestError('当前助手暂时不可用，请稍后重试', true, status)
  return new DecisionAssistantRequestError('当前助手暂时无法连接，请稍后重试', true)
}

export function buildDecisionContextId(identity: DecisionContextIdentity) {
  if (identity.scope === 'grid' && identity.gridId) {
    return `${identity.year}-Q${identity.quarter}:grid:${identity.gridId}`
  }
  if (identity.scope === 'district' && identity.district) {
    return `${identity.year}-Q${identity.quarter}:district:${identity.district}`
  }
  throw new Error('当前决策范围缺少有效的网格或区县标识')
}

export function createDecisionAssistantService(
  transport: DecisionAssistantTransport = (url, body, config) => axios.post<DecisionAssistantApiResponse>(url, body, config),
) {
  return {
    async ask(request: DecisionAssistantRequest, signal?: AbortSignal) {
      try {
        const { data } = await transport('/api/decision-assistant', request, { signal })
        if (data.contextId !== request.contextId) {
          throw new DecisionAssistantRequestError('回答上下文不一致，请重试', true)
        }
        if (data.schemaVersion !== 'mosquitoai_decision_assistant_api_response_v2') throw new Error('助手返回了不兼容的回答契约')
        return data
      } catch (cause) {
        throw normalizeDecisionAssistantError(cause)
      }
    },
  }
}

export const decisionAssistantService = createDecisionAssistantService()
