<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { EnvironmentContributionVM } from '@/types/viewModels/microhabitat'

const props = defineProps<{
  items: EnvironmentContributionVM[]
}>()

const groupColors: Record<string, string> = {
  climate: '#3f8f83',
  population: '#b38c54',
  microhabitat: '#6687a1',
}

const option = computed<EChartsOption>(() => ({
  animationDuration: 420,
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: (parameters) => {
      const item = Array.isArray(parameters) ? parameters[0] : parameters
      const row = props.items.find((candidate) => candidate.label === item?.name)
      return `${item?.name ?? ''}<br/>贡献强度：${Number(item?.value ?? 0).toFixed(4)}<br/>特征组：${row?.groupLabel ?? '--'}`
    },
    backgroundColor: 'rgba(255, 254, 250, 0.97)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
  },
  grid: { top: 18, right: 58, bottom: 30, left: 142 },
  xAxis: {
    type: 'value',
    min: 0,
    name: '贡献强度',
    nameLocation: 'middle',
    nameGap: 22,
    nameTextStyle: { color: '#78908c', fontSize: 12 },
    axisLabel: { color: '#78908c', fontSize: 12 },
    splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: props.items.map((item) => item.label),
    axisTick: { show: false },
    axisLine: { show: false },
      axisLabel: { color: '#45615d', fontSize: 12, width: 132, overflow: 'truncate' },
  },
  series: [{
    name: '贡献强度',
    type: 'bar',
    barMaxWidth: 14,
    data: props.items.map((item) => ({
      value: item.strength,
      itemStyle: { color: groupColors[item.group] ?? '#4f9187', borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: '#45615d', fontSize: 12, formatter: item.strength.toFixed(4) },
    })),
  }],
}))
</script>

<template>
  <section class="global-card surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">季度环境贡献 Top 10</h2>
      </div>
    </div>
    <BaseChart :option="option" height="286px" aria-label="季度环境贡献强度前十名" />
  </section>
</template>

<style scoped>
.global-card { min-width: 0; padding: var(--space-5) var(--space-5) 0; border-radius: var(--radius-md); }
</style>
