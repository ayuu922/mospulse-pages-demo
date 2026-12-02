import { describe, expect, it } from 'vitest'
import { useDecisionAssistant } from './useDecisionAssistant'
import { buildConversationHistory } from '@/types/viewModels/aiDecision'
import type { DecisionAssistantApiResponse, DecisionAssistantRequest, DecisionResolvedContext } from '@/types/decisionAssistant'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => { resolve = onResolve; reject = onReject })
  return { promise, resolve, reject }
}

function request(contextId: string): DecisionAssistantRequest {
  return { schemaVersion: 'mosquitoai_decision_assistant_request_v1', question: '自由提问', contextId,
    scope: 'grid', year: 2025, quarter: 3, gridId: 'R098_C041', detailLevel: 'normal' }
}

function response(contextId: string, resolvedContext?: DecisionResolvedContext): DecisionAssistantApiResponse {
  return { schemaVersion: 'mosquitoai_decision_assistant_api_response_v2', contextId,
    intent: 'GENERAL', answerType: 'general', responseSource: 'intelligent', fallbackReason: null, answer: '自然语言回答',
    usedEvidenceIds: [], usedActionIds: [], usedLimitationIds: [], detailLevel: 'normal',
    answerBasis: { currentData: [], projectKnowledge: [], generalKnowledge: { allowed: true, label: '通用知识', boundary: '仅用于解释和非定量核查思路' } },
    ...(resolvedContext ? { resolvedContext } : {}),
  }
}

describe('useDecisionAssistant', () => {
  it('请求期间显示loading并在成功后保留validated answer', async () => {
    const pending = deferred<DecisionAssistantApiResponse>()
    const assistant = useDecisionAssistant(() => pending.promise)
    assistant.switchContext('2025-Q3:grid:R098_C041')
    const task = assistant.ask(request('2025-Q3:grid:R098_C041'))
    expect(assistant.loading.value).toBe(true)
    pending.resolve(response('2025-Q3:grid:R098_C041'))
    await expect(task).resolves.toMatchObject({ answer: '自然语言回答' })
    expect(assistant.loading.value).toBe(false)
    expect(assistant.error.value).toBeNull()
  })

  it('切换context后取消旧请求并丢弃迟到响应', async () => {
    const pending = deferred<DecisionAssistantApiResponse>()
    const assistant = useDecisionAssistant(() => pending.promise)
    assistant.switchContext('2025-Q3:grid:R098_C041')
    const oldTask = assistant.ask(request('2025-Q3:grid:R098_C041'))
    assistant.switchContext('2026-Q2:grid:R087_C036')
    pending.resolve(response('2025-Q3:grid:R098_C041'))
    await expect(oldTask).resolves.toBeNull()
    expect(assistant.currentContextId.value).toBe('2026-Q2:grid:R087_C036')
  })

  it('保存解析区县为会话焦点并在页面基准范围变化时清空', async () => {
    const pending = deferred<DecisionAssistantApiResponse>()
    const assistant = useDecisionAssistant(() => pending.promise)
    assistant.switchContext('2025-Q3:district:广州市')
    const task = assistant.ask({
      ...request('2025-Q3:district:广州市'),
      scope: 'district', gridId: undefined, district: '广州市', question: '番禺区主要风险来源是什么？',
    })
    pending.resolve(response('2025-Q3:district:广州市', {
      scope: 'district', year: 2025, quarter: 3, district: '番禺区', contextId: '2025-Q3:district:番禺区', label: '番禺区',
    }))
    await task

    expect(assistant.focusDistrict.value).toBe('番禺区')
    assistant.switchContext('2025-Q4:district:广州市')
    expect(assistant.focusDistrict.value).toBeNull()
  })

  it('非取消错误进入可见error状态且不制造固定等待', async () => {
    const assistant = useDecisionAssistant(async () => { throw new Error('服务不可用') })
    assistant.switchContext('2025-Q3:grid:R098_C041')
    const started = performance.now()
    await expect(assistant.ask(request('2025-Q3:grid:R098_C041'))).rejects.toThrow('当前助手暂时无法连接，请稍后重试')
    expect(performance.now() - started).toBeLessThan(950)
    expect(assistant.error.value).toBe('当前助手暂时无法连接，请稍后重试')
    expect(assistant.retryable.value).toBe(true)
  })

  it('旧服务拒绝conversationHistory时提示重启服务且不显示重试状态', async () => {
    const assistant = useDecisionAssistant(async () => {
      throw { response: { status: 400, data: { message: '请求包含不可信额外字段：conversationHistory' } }, message: 'Request failed with status code 400' }
    })
    assistant.switchContext('2025-Q3:grid:R098_C041')

    await expect(assistant.ask(request('2025-Q3:grid:R098_C041'))).rejects.toThrow('当前问答暂不可用，请稍后重试')
    expect(assistant.error.value).toBe('当前问答暂不可用，请稍后重试')
    expect(assistant.retryable.value).toBe(false)
  })

  it('503保留可重试状态但不暴露Axios技术文本', async () => {
    const assistant = useDecisionAssistant(async () => {
      throw { response: { status: 503 }, message: 'Request failed with status code 503' }
    })
    assistant.switchContext('2025-Q3:grid:R098_C041')

    await expect(assistant.ask(request('2025-Q3:grid:R098_C041'))).rejects.toThrow('当前助手暂时无法生成回答，请重试')
    expect(assistant.error.value).toBe('当前助手暂时无法生成回答，请重试')
    expect(assistant.retryable.value).toBe(true)
  })

  it('历史构建排除欢迎语并只保留最近十二条可参与消息', () => {
    const messages = [
      { id: 'welcome', role: 'assistant' as const, createdAt: '当前上下文', content: '欢迎', historyEligible: false },
      ...Array.from({ length: 13 }, (_, index) => ({
        id: String(index), role: index % 2 ? 'assistant' as const : 'user' as const,
        createdAt: '刚刚', content: '消息' + index,
      })),
    ]

    expect(buildConversationHistory(messages)).toHaveLength(12)
    expect(buildConversationHistory(messages)[0]).toEqual({ role: 'assistant', content: '消息1' })
    expect(buildConversationHistory(messages)).not.toContainEqual({ role: 'assistant', content: '欢迎' })
  })
})
