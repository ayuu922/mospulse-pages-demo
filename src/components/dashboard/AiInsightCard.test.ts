// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { AiInsight } from '@/types/dashboard'
import AiInsightCard from './AiInsightCard.vue'

const insight: AiInsight = {
  title: '候选核查网格',
  summary: '来自正式确定性决策事实。',
  evidence: '不调用外部模型。',
}

describe('AiInsightCard', () => {
  it('uses a calm regional decision-support entry while preserving the AI route', () => {
    const wrapper = mount(AiInsightCard, {
      props: { insight, to: { path: '/ai', query: { region_id: 'guangzhou' } } },
      global: {
        stubs: {
          RouterLink: { props: ['to'], template: '<a :href="to.path"><slot /></a>' },
          'el-icon': true,
        },
      },
    })

    expect(wrapper.text()).toContain('当前区域候选决策摘要')
    expect(wrapper.text()).toContain('进入决策支持')
    expect(wrapper.find('.insight-card__label').exists()).toBe(false)
    expect(wrapper.find('[data-ai-decoration="cpu"]').exists()).toBe(false)
    expect(wrapper.get('a').attributes('href')).toContain('/ai')
  })
})
