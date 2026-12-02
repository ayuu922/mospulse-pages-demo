<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { EnvironmentContributionVM } from '@/types/viewModels/microhabitat'

const props = defineProps<{
  items: EnvironmentContributionVM[]
}>()

const visibleItems = computed(() => props.items.slice(0, 10))
const axisExtent = computed(() => {
  const maximum = Math.max(0.01, ...visibleItems.value.map((item) => item.strength))
  return maximum * 1.1
})

/**
 * 局部 SHAP 使用动态对称轴，既保留正负方向的可比性，也避免固定坐标范围截断极值。
 * 正负号只表示相对于 baseline 的 log-link 方向，条形长度才表示贡献强度。
 */
const option = computed<EChartsOption>(() => ({
  animationDuration: 420,
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: (parameters) => {
      const item = Array.isArray(parameters) ? parameters[0] : parameters
      const value = Number(item?.value ?? 0)
      return `${item?.name ?? ''}<br/>SHAP：${value.toFixed(4)}<br/>贡献强度：${Math.abs(value).toFixed(4)}`
    },
    backgroundColor: 'rgba(255, 254, 250, 0.97)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
  },
  grid: { top: 24, right: 50, bottom: 32, left: 142 },
  xAxis: {
    type: 'value',
    min: -axisExtent.value,
    max: axisExtent.value,
    splitNumber: 4,
    name: '模型贡献（log-link）',
    nameLocation: 'middle',
    nameGap: 22,
    nameTextStyle: { color: '#78908c', fontSize: 12 },
    axisLabel: { color: '#78908c', fontSize: 12, formatter: (value: number) => value.toFixed(2) },
    axisLine: { show: true, lineStyle: { color: '#9fb1ad' } },
    splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: visibleItems.value.map((item) => item.label),
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: { color: '#45615d', fontSize: 12, width: 130, overflow: 'truncate' },
  },
  series: [{
    name: '局部贡献',
    type: 'bar',
    barMaxWidth: 14,
    data: visibleItems.value.map((item) => ({
      value: item.shapValue,
      itemStyle: {
        color: item.direction === 'positive' ? '#d86e63' : '#348f80',
        borderRadius: item.direction === 'positive' ? [0, 4, 4, 0] : [4, 0, 0, 4],
      },
      label: {
        show: true,
        position: item.direction === 'positive' ? 'right' : 'left',
        color: item.direction === 'positive' ? '#b74f48' : '#176f61',
        fontSize: 12,
        formatter: item.shapValue > 0 ? `+${item.shapValue.toFixed(3)}` : item.shapValue.toFixed(3),
      },
    })),
  }],
}))
</script>

<template>
  <section class="shap-card surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">单网格环境贡献</h2>
      </div>
    </div>
    <BaseChart :option="option" height="286px" aria-label="单网格环境贡献双向条形图" />
  </section>
</template>

<style scoped>
.shap-card { min-width: 0; padding: var(--space-5) var(--space-5) 0; border-radius: var(--radius-md); }
</style>
