// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { HotspotRegionRankVM } from '@/types/viewModels/hotspot'
import HotspotTopTen from './HotspotTopTen.vue'
import topTenSource from './HotspotTopTen.vue?raw'

const regions: HotspotRegionRankVM[] = [1, 2, 3, 4, 5].map((rank) => ({
  regionId: `district-${rank}`,
  district: `第${rank}区`,
  hotspotGridCount: rank * 2,
  hotspotPopulation: rank * 10000,
  poiTotal: rank * 3,
  hotspotAreaKm2: rank * 1.5,
}))

describe('HotspotTopTen readable compact contract', () => {
  it('在窄栏显示三行紧凑排行与关键暴露信息，删除宽表头和多余字段', async () => {
    const wrapper = mount(HotspotTopTen, { props: { regions } })

    expect(wrapper.get('h2').text()).toBe('区县热点暴露 Top 3')
    expect(wrapper.find('[aria-label="区县热点暴露 Top 3"]').exists()).toBe(true)
    expect(wrapper.get('.top-regions').attributes('data-hotspot-summary-module')).toBe('top-regions')
    expect(wrapper.get('.top-regions').classes()).toContain('surface-card')
    expect(wrapper.findAll('.ranking-item')).toHaveLength(3)
    expect(wrapper.find('.ranking-header').exists()).toBe(false)
    expect(wrapper.findAll('.ranking-meta')).toHaveLength(3)
    expect(wrapper.findAll('.ranking-meta .hotspot-grid-count')).toHaveLength(3)
    expect(wrapper.findAll('.ranking-meta .exposed-population')).toHaveLength(3)
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.find('.linkage-hint').exists()).toBe(false)
    expect(wrapper.findAll('.area-name small')).toHaveLength(0)
    expect(wrapper.text()).toContain('第1区')
    expect(wrapper.text()).toContain('第3区')
    expect(wrapper.text()).not.toContain('第5区')

    await wrapper.get('.ranking-item').trigger('click')
    expect(wrapper.emitted('selectRegion')).toEqual([['district-1']])
  })

  it('让每条排行的文字在行内垂直居中，并将主要文字字号提升一级', () => {
    expect(topTenSource).toMatch(/\.ranking-item\s*\{[^}]*align-items:\s*center;/)
    expect(topTenSource).toMatch(/\.ranking-copy\s*\{[^}]*align-content:\s*center;/)
    expect(topTenSource).toMatch(/\.area-name strong\s*\{[^}]*font-size:\s*14px;/)
    expect(topTenSource).toMatch(/\.numeric\s*\{[^}]*font-size:\s*13px;/)
    expect(topTenSource).toMatch(/\.rank\s*\{[^}]*font-size:\s*13px;/)
  })
})
