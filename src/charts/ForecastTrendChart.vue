<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { RiskDataModeVM, RiskTrendPointVM } from '@/types/viewModels/riskForecast'

const props = defineProps<{
  points: RiskTrendPointVM[]
  contextLabel: string
  dataMode: RiskDataModeVM
}>()

const option = computed<EChartsOption>(() => {
  const values = props.points
    .map((point) => point.value)
    .filter((value): value is number => value !== null)
  const minimumValue = Math.min(...values, 0)
  const maximumValue = Math.max(...values, 1)

  return {
    animationDuration: 450,
    color: ['#087f72'],
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255, 254, 250, 0.96)',
      borderColor: '#d8e3df',
      textStyle: { color: '#153d3a', fontSize: 12 },
    },
    grid: { top: 22, right: 14, bottom: 28, left: 40 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: props.points.map((point) => point.label),
      axisLine: { lineStyle: { color: '#d8e3df' } },
      axisTick: { show: false },
      axisLabel: { color: '#78908c', fontSize: 12, interval: 0 },
    },
    yAxis: {
      type: 'value',
      min: Math.max(0, Math.floor((minimumValue - 0.2) * 10) / 10),
      max: Math.ceil((maximumValue + 0.2) * 10) / 10,
      splitNumber: 3,
      axisLabel: { color: '#78908c', fontSize: 12 },
      splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
    },
    series: [
      {
        name: '平均风险值',
        type: 'line',
        smooth: 0.25,
        symbol: 'circle',
        symbolSize: 6,
        data: props.points.map((point) => point.value),
        lineStyle: { width: 2.5, color: '#087f72' },
        itemStyle: { color: '#087f72', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(8, 127, 114, 0.22)' },
              { offset: 1, color: 'rgba(8, 127, 114, 0.02)' },
            ],
          },
        },
      },
    ],
  }
})
</script>

<template>
  <section class="forecast-trend-card surface-card">
    <h2 class="card-title">季度风险趋势</h2>
    <BaseChart :option="option" height="205px" aria-label="当前筛选范围季度平均风险趋势图" />
  </section>
</template>

<style scoped>
.forecast-trend-card {
  min-width: 0;
  padding: var(--space-5) var(--space-5) 0;
  border-radius: var(--radius-md);
}
</style>
