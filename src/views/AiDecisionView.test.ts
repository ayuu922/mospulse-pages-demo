import { describe, expect, it } from 'vitest'
import { buildConversationHistory } from '@/types/viewModels/aiDecision'
import aiDecisionViewSource from './AiDecisionView.vue?raw'

describe('AiDecisionView conversation contract', () => {
  it('keeps only the latest six turns and never sends the welcome message as history', () => {
    const messages = [
      { id: 'welcome', role: 'assistant' as const, createdAt: '当前上下文', content: '欢迎', historyEligible: false },
      ...Array.from({ length: 14 }, (_, index) => ({
        id: String(index), role: index % 2 ? 'assistant' as const : 'user' as const,
        createdAt: '刚刚', content: '消息' + index,
      })),
    ]

    const history = buildConversationHistory(messages)

    expect(history).toHaveLength(12)
    expect(history[0]).toEqual({ role: 'user', content: '消息2' })
    expect(history.at(-1)).toEqual({ role: 'assistant', content: '消息13' })
  })

  it('does not inject the adapter welcome message into the visible conversation', () => {
    expect(aiDecisionViewSource).not.toContain('function welcomeMessageForDisplay')
    expect(aiDecisionViewSource).not.toContain('messages.value = [welcomeMessageForDisplay')
  })

  it('保持页面基准区域并把解析区县用于后续会话焦点与回答元信息', () => {
    expect(aiDecisionViewSource).toContain('focusDistrict.value')
    expect(aiDecisionViewSource).toContain('resolvedContext')
  })

  it('用单行动态上下文替代工程状态说明与重复决策边界文案', () => {
    expect(aiDecisionViewSource).toContain('contextSummaryLabel')
    expect(aiDecisionViewSource).toContain('decision-context-line')
    expect(aiDecisionViewSource).not.toContain('基于当前正式风险事实提供解释与核查思路')
    expect(aiDecisionViewSource).not.toContain('ai-notice')
    expect(aiDecisionViewSource).not.toContain('正式决策数据')
    expect(aiDecisionViewSource).not.toContain('自然语言不覆盖正式事实')
    expect(aiDecisionViewSource).not.toContain('当前决策上下文')
  })
})
