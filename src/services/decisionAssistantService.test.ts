import { describe, expect, it, vi } from 'vitest'
import { buildDecisionContextId, createDecisionAssistantService } from './decisionAssistantService'
import type { DecisionAssistantApiResponse, DecisionAssistantRequest } from '@/types/decisionAssistant'

const request: DecisionAssistantRequest = {
  schemaVersion: 'mosquitoai_decision_assistant_request_v1', question: '为什么这个网格优先？',
  contextId: '2025-Q3:grid:R098_C041', scope: 'grid', year: 2025, quarter: 3,
  gridId: 'R098_C041', detailLevel: 'normal',
}

const response: DecisionAssistantApiResponse = {
  schemaVersion: 'mosquitoai_decision_assistant_api_response_v2', contextId: request.contextId,
  intent: 'PRIORITY_REASON', responseSource: 'intelligent', fallbackReason: null,
  answerType: 'priority_reason',
  answer: '该网格主要因实际监测风险达到Ⅳ级而列入候选核查对象。',
  usedEvidenceIds: ['RISK_LEVEL'], usedActionIds: [], usedLimitationIds: [], detailLevel: 'normal',
  answerBasis: {
    currentData: [{ id: 'RISK_LEVEL', label: '风险等级', value: 'Ⅳ级' }],
    projectKnowledge: [],
    generalKnowledge: { allowed: true, label: '通用知识', boundary: '仅用于解释和非定量核查思路' },
  },
}

describe('decisionAssistantService', () => {
  it('自由问题只通过正式request白名单发送到统一endpoint', async () => {
    const transport = vi.fn<(
      url: string,
      body: DecisionAssistantRequest,
    ) => Promise<{ data: DecisionAssistantApiResponse }>>(async () => ({ data: response }))
    const service = createDecisionAssistantService(transport)

    await service.ask({ ...request, question: '请解释当前情况' })

    expect(transport).toHaveBeenCalledOnce()
    const calls = transport.mock.calls as unknown as Array<[string, DecisionAssistantRequest]>
    const [url, body] = calls[0]!
    expect(url).toBe('/api/decision-assistant')
    expect(body).toEqual({ ...request, question: '请解释当前情况' })
    expect(body).not.toHaveProperty('risk')
    expect(body).not.toHaveProperty('priority')
    expect(body).not.toHaveProperty('actions')
  })

  it('保留backend返回的智能解释或规则降级来源', async () => {
    const fallback = { ...response, responseSource: 'fallback' as const, fallbackReason: 'business_safety_failed' }
    const service = createDecisionAssistantService(async () => ({ data: fallback }))
    await expect(service.ask(request)).resolves.toEqual(fallback)
  })

  it('接受页面基准contextId下的合法resolvedContext', async () => {
    const districtRequest: DecisionAssistantRequest = {
      ...request,
      question: '番禺区主要风险来源是什么？',
      contextId: '2025-Q3:district:广州市',
      scope: 'district',
      gridId: undefined,
      district: '广州市',
    }
    const districtResponse: DecisionAssistantApiResponse = {
      ...response,
      contextId: districtRequest.contextId,
      resolvedContext: { scope: 'district', year: 2025, quarter: 3, district: '番禺区', contextId: '2025-Q3:district:番禺区', label: '番禺区' },
    }

    await expect(createDecisionAssistantService(async () => ({ data: districtResponse })).ask(districtRequest))
      .resolves.toMatchObject({ resolvedContext: { district: '番禺区' } })
  })

  it('真正的响应context不一致提示上下文错误而不是网络错误', async () => {
    const mismatched = {
      ...response,
      contextId: '2025-Q3:district:番禺区',
      resolvedContext: { scope: 'district' as const, year: 2025, quarter: 3 as const, district: '番禺区', contextId: '2025-Q3:district:番禺区', label: '番禺区' },
    }

    await expect(createDecisionAssistantService(async () => ({ data: mismatched })).ask({
      ...request,
      contextId: '2025-Q3:district:广州市',
      scope: 'district',
      gridId: undefined,
      district: '广州市',
    })).rejects.toMatchObject({ message: '回答上下文不一致，请重试' })
  })

  it('发送受限对话历史并接收回答依据', async () => {
    const history = [{ role: 'user' as const, content: '上一轮问题' }]
    const transport = vi.fn<(
      url: string,
      body: DecisionAssistantRequest,
    ) => Promise<{ data: DecisionAssistantApiResponse }>>(async () => ({ data: response }))
    const service = createDecisionAssistantService(transport)

    await service.ask({ ...request, conversationHistory: history })

    expect(transport.mock.calls[0]?.[1]).toMatchObject({ conversationHistory: history })
  })

  it('contextId由当前时空范围确定性生成', () => {
    expect(buildDecisionContextId({ scope: 'grid', year: 2026, quarter: 2, gridId: 'R087_C036' })).toBe('2026-Q2:grid:R087_C036')
    expect(buildDecisionContextId({ scope: 'district', year: 2025, quarter: 1, district: '海珠区' })).toBe('2025-Q1:district:海珠区')
  })

  it.each([
    {
      label: '旧服务拒绝 conversationHistory 的 400',
      error: { response: { status: 400, data: { message: '请求包含不可信额外字段：conversationHistory' } }, message: 'Request failed with status code 400' },
      message: '当前问答暂不可用，请稍后重试',
      retryable: false,
    },
    {
      label: '其他 400',
      error: { response: { status: 400, data: { message: '请求参数无效' } }, message: 'Request failed with status code 400' },
      message: '当前问答请求无效，请重新提问',
      retryable: true,
    },
    {
      label: '404',
      error: { response: { status: 404, data: { message: 'Not Found' } }, message: 'Request failed with status code 404' },
      message: '当前上下文暂无可用正式数据',
      retryable: false,
    },
    {
      label: '503',
      error: { response: { status: 503, data: { message: 'service unavailable' } }, message: 'Request failed with status code 503' },
      message: '当前助手暂时无法生成回答，请重试',
      retryable: true,
    },
    {
      label: '网络错误',
      error: { code: 'ERR_NETWORK', message: 'Network Error' },
      message: '当前助手暂时无法连接，请稍后重试',
      retryable: true,
    },
  ])('将$label归一化为安全中文错误并给出是否可重试状态', async ({ error, message, retryable }) => {
    const service = createDecisionAssistantService(async () => { throw error })

    await expect(service.ask(request)).rejects.toMatchObject({ message, retryable })
    await expect(service.ask(request)).rejects.not.toHaveProperty('message', expect.stringContaining('Request failed'))
  })
})
