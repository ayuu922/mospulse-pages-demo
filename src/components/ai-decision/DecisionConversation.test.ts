// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import DecisionConversation from './DecisionConversation.vue'
import type { DecisionMessageVM } from '@/types/viewModels/aiDecision'

const messages: DecisionMessageVM[] = [
  {
    id: '1',
    role: 'assistant',
    createdAt: '刚刚',
    content: '当前为自然语言回答。',
    responseSource: 'intelligent',
    answerBasis: {
      currentData: [{ id: 'RISK_LEVEL', label: '风险等级', value: 'Ⅳ级' }],
      projectKnowledge: [{ id: 'SRC_RMAX_CLASSIFICATION', title: '风险分类契约', sourceLevel: 'A', scope: '风险等级' }],
      generalKnowledge: { allowed: true, label: '通用知识', boundary: '仅用于解释和非定量核查思路' },
    },
  },
  { id: '2', role: 'assistant', createdAt: '刚刚', content: '当前为事实摘要。', responseSource: 'fallback' },
]

describe('DecisionConversation', () => {
  it('展示MosPulse自然语言正文和可展开回答依据，不显示工程化来源标签', () => {
    const wrapper = mount(DecisionConversation, { props: { messages, quickQuestions: ['为什么这里是热点？'], loading: false, error: null, retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })
    expect(wrapper.text()).toContain('问答记录')
    expect(wrapper.find('.conversation-header').text()).not.toContain('MosPulse')
    expect(wrapper.text()).toContain('回答依据')
    expect(wrapper.text()).not.toContain('MosquitoAI')
    expect(wrapper.text()).not.toContain('智能解释')
    expect(wrapper.text()).not.toContain('规则降级回答')
    expect(wrapper.text()).not.toContain('Root结构化建议')
    expect(wrapper.text()).not.toContain('Decision Facts回答')
    expect(wrapper.text()).not.toContain('规则即时回答')
  })

  it('空对话不渲染欢迎消息气泡或重复上下文说明', () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [], quickQuestions: ['建议核查什么？'], loading: false, error: null, retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, 'el-input': true } } })

    expect(wrapper.findAll('.message')).toHaveLength(0)
    expect(wrapper.find('.conversation-empty').text()).toContain('想了解当前区域的什么')
    expect(wrapper.text()).not.toContain('当前上下文')
    expect(wrapper.text()).not.toContain('回答会以右侧正式事实')
  })

  it('按分析范围显示居中空态并只保留三条快捷问题', () => {
    const wrapper = mount(DecisionConversation, { props: {
      messages: [],
      quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'],
      scope: 'grid', loading: false, error: null, retryable: false,
    }, global: { stubs: { 'el-icon': true, 'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, 'el-input': true } } })

    expect(wrapper.find('.conversation-empty strong').text()).toBe('想了解当前网格的什么？')
    expect(wrapper.find('.conversation-empty span').text()).toContain('选择下方问题，或直接输入你的问题')
    expect(wrapper.findAll('.quick-questions button').map((button) => button.text())).toEqual(['解释当前风险', '给出核查建议', '查看重点暴露对象'])
  })

  it('回答依据使用紧凑中文格式且项目知识不重复显示范围', () => {
    const wrapper = mount(DecisionConversation, { props: {
      messages: [{ id: 'formatted', role: 'assistant', createdAt: '刚刚', content: '当前为格式化回答。', responseSource: 'intelligent', answerBasis: {
        currentData: [
          { id: 'RISK_VALUE', label: 'Rmax', value: '1.31' },
          { id: 'RISK_LEVEL', label: '风险等级', value: 'Ⅱ 低度风险' },
          { id: 'RISK_SOURCE', label: '风险来源', value: '历史风险重建' },
          { id: 'VALUE_SOURCE', label: '当前值来源', value: '空间模型补齐' },
          { id: 'POPULATION', label: '人口', value: '4,569 人' },
          { id: 'POI_SCHOOL', label: '学校', value: '4处' },
        ],
        projectKnowledge: [{ id: 'SRC_FIELD_WORKFLOW', sourceId: 'SRC_FIELD_WORKFLOW', title: '现场核查与监测', summary: '仅提供现场核查思路。', sourceLevel: 'B', scope: '现场核查与监测' }],
        generalKnowledge: { allowed: true, label: '通用知识', boundary: '仅用于解释和非定量核查思路' },
      } }],
      quickQuestions: [], loading: false, error: null, retryable: false,
    }, global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })

    const text = wrapper.text()
    expect(text).toContain('Rmax 1.31')
    expect(text).toContain('Ⅱ 低度风险')
    expect(text).toContain('历史风险重建')
    expect(text).toContain('空间模型补齐')
    expect(text).toContain('4,569 人')
    expect(text).toContain('学校 4处')
    expect(wrapper.find('.basis-project').text()).toContain('现场核查与监测')
    expect(wrapper.find('.basis-project').text()).not.toContain('· 现场核查与监测')
  })

  it('在回答依据附近显示本次实际研判区县', () => {
    const wrapper = mount(DecisionConversation, { props: {
      messages: [{ ...messages[0]!, resolvedContext: { scope: 'district', year: 2025, quarter: 3, district: '番禺区', contextId: '2025-Q3:district:番禺区', label: '番禺区' } }],
      quickQuestions: [], loading: false, error: null, retryable: false,
    }, global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })

    expect(wrapper.text()).toContain('本次按番禺区研判')
  })

  it('复制和重新生成发出对应事件', async () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [messages[0]!], quickQuestions: [], loading: false, error: null, retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })

    await wrapper.get('.copy-answer').trigger('click')
    await wrapper.get('.regenerate-answer').trigger('click')

    expect(wrapper.emitted('copy')).toEqual([['当前为自然语言回答。']])
    expect(wrapper.emitted('regenerate')).toEqual([['当前为自然语言回答。']])
  })

  it('快捷问题直接触发ask', async () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [], quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'], loading: false, error: null, retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, 'el-input': true } } })
    for (const button of wrapper.findAll('.quick-questions button')) await button.trigger('click')
    expect(wrapper.emitted('ask')).toEqual([['解释当前风险'], ['给出核查建议'], ['查看重点暴露对象']])
  })

  it('loading时禁用继续提交并显示真实等待状态', async () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [messages[0]!], quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'], loading: true, error: null, retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, 'el-input': true } } })
    expect(wrapper.get('.quick-questions button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.conversation-header button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.regenerate-answer').attributes('disabled')).toBeDefined()
    await wrapper.get('.quick-questions button').trigger('click')
    await wrapper.get('.conversation-header button').trigger('click')
    await wrapper.get('.regenerate-answer').trigger('click')
    expect(wrapper.emitted('ask')).toBeUndefined()
    expect(wrapper.emitted('clear')).toBeUndefined()
    expect(wrapper.emitted('regenerate')).toBeUndefined()
    expect(wrapper.text()).toContain('正在组织回答')
  })

  it('输入法候选确认时不提交，组合态结束后的Enter才提交', async () => {
    const wrapper = mount(DecisionConversation, { props: {
      messages: [], quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'], loading: false, error: null, retryable: false,
    }, global: { stubs: {
      'el-icon': true,
      'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' },
      'el-input': { props: ['modelValue'], template: '<textarea :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' },
    } } })

    const input = wrapper.get('textarea')
    await input.setValue('解释当前风险')
    await input.trigger('keydown', { key: 'Enter', keyCode: 229, isComposing: true })
    expect(wrapper.emitted('ask')).toBeUndefined()

    await input.trigger('keydown', { key: 'Enter', keyCode: 13, isComposing: false })
    expect(wrapper.emitted('ask')).toEqual([['解释当前风险']])
  })

  it('长回答到达时滚动到新回答起点而不是直接滚到底部', async () => {
    const wrapper = mount(DecisionConversation, { props: {
      messages: [{ id: 'user-1', role: 'user', createdAt: '刚刚', content: '解释当前风险' }],
      quickQuestions: [], loading: false, error: null, retryable: false,
    }, global: { stubs: { 'el-icon': true, 'el-button': { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, 'el-input': true } } })
    const scroller = wrapper.get('.message-scroller').element as HTMLElement
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 1200 })
    const originalOffsetTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get() { return (this as HTMLElement).classList.contains('message--assistant') ? 180 : 0 },
    })

    try {
      await wrapper.setProps({ messages: [
        { id: 'user-1', role: 'user', createdAt: '刚刚', content: '解释当前风险' },
        { id: 'answer-1', role: 'assistant', createdAt: '刚刚', content: '一段较长的回答。' },
      ] })
      await nextTick()
      expect(scroller.scrollTop).toBe(168)
    } finally {
      if (originalOffsetTop) Object.defineProperty(HTMLElement.prototype, 'offsetTop', originalOffsetTop)
    }
  })

  it('硬失败不伪造助手消息并提供重新生成事件', async () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [{ id: 'u1', role: 'user', createdAt: '刚刚', content: '为什么？' }], quickQuestions: [], loading: false, error: '当前助手暂时无法生成回答，请重试', retryable: true },
      global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })

    expect(wrapper.text()).toContain('当前助手暂时无法生成回答，请重试')
    expect(wrapper.findAll('.message--assistant')).toHaveLength(0)
    await wrapper.get('.assistant-error button').trigger('click')
    expect(wrapper.emitted('retry')).toEqual([[]])
  })

  it('不可重试错误不显示重新生成操作', () => {
    const wrapper = mount(DecisionConversation, { props: { messages: [], quickQuestions: [], loading: false, error: '当前问答暂不可用，请稍后重试', retryable: false },
      global: { stubs: { 'el-icon': true, 'el-button': { template: '<button><slot /></button>' }, 'el-input': true } } })

    expect(wrapper.find('.assistant-error button').exists()).toBe(false)
  })
})
