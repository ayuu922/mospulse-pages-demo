<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { MicrohabitatProfileItemVM } from '@/types/viewModels/microhabitat'

const props = defineProps<{
  items: MicrohabitatProfileItemVM[]
}>()

const axisMaximum = computed(() => {
  const maximum = Math.max(1, ...props.items.map((item) => item.value))
  return Math.min(100, Math.ceil(maximum * 1.15 / 5) * 5)
})

const option = computed<EChartsOption>(() => ({
  animationDuration: 420,
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    valueFormatter: (value) => `${Number(value).toFixed(2)}%`,
    backgroundColor: 'rgba(255, 254, 250, 0.97)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
  },
  grid: { top: 16, right: 42, bottom: 28, left: 116 },
  xAxis: {
    type: 'value',
    min: 0,
    max: axisMaximum.value,
    axisLabel: { color: '#78908c', fontSize: 12, formatter: '{value}%' },
    splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: props.items.map((item) => item.label),
    axisTick: { show: false },
    axisLine: { show: false },
    axisLabel: { color: '#45615d', fontSize: 12 },
  },
  series: [{
    type: 'bar',
    barMaxWidth: 12,
    data: props.items.map((item) => ({
      value: item.value,
      itemStyle: { color: item.color, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: '#45615d', fontSize: 12, formatter: `${item.value.toFixed(2)}%` },
    })),
  }],
}))
</script>

<template>
  <section class="composition-card surface-card">
    <div>
      <h2 class="card-title">12 类微生境构成</h2>
    </div>
    <BaseChart :option="option" height="340px" aria-label="网格十二类微生境画像条形图" />
  </section>
</template>

<style scoped>
.composition-card { min-width: 0; padding: var(--space-5) var(--space-5) 0; border-radius: var(--radius-md); }
</style>
