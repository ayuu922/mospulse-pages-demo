<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { RiskTrendPoint } from '@/types/dashboard'

const props = defineProps<{
  points: RiskTrendPoint[]
}>()

const option = computed<EChartsOption>(() => {
  const firstForecastIndex = props.points.findIndex((point) => point.forecast)
  const connectionIndex = firstForecastIndex > 0 ? firstForecastIndex - 1 : firstForecastIndex

  return {
    animationDuration: 500,
    color: ['#087f72', '#e8a943'],
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255, 254, 250, 0.96)',
      borderColor: '#d8e3df',
      textStyle: { color: '#153d3a', fontSize: 12 },
      formatter: (params) => {
        const items = Array.isArray(params) ? params : [params]
        const item = items.find((entry) => entry.value !== null && entry.value !== undefined)
        if (!item) return ''
        const value = Array.isArray(item.value) ? item.value[1] : item.value
        return `${item.name}<br/>平均 Rmax：${value}`
      },
    },
    legend: {
      right: 0,
      top: 0,
      itemWidth: 9,
      itemHeight: 9,
      textStyle: { color: '#78908c', fontSize: 10 },
      data: ['平均 Rmax', '风险展望'],
    },
    grid: { top: 40, right: 18, bottom: 30, left: 42 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: props.points.map((point) => point.quarter.replace(' ', '\n')),
      axisLine: { lineStyle: { color: '#d8e3df' } },
      axisTick: { show: false },
      axisLabel: { color: '#78908c', fontSize: 9, interval: 0 },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitNumber: 3,
      axisLabel: { color: '#78908c', fontSize: 9 },
      splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
    },
    series: [
      {
        name: '平均 Rmax',
        type: 'line',
        smooth: 0.24,
        symbol: 'circle',
        symbolSize: 7,
        data: props.points.map((point) => (point.forecast ? null : point.value)),
        lineStyle: { width: 3, color: '#087f72' },
        itemStyle: { color: '#087f72', borderColor: '#ffffff', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(8, 127, 114, 0.24)' },
              { offset: 1, color: 'rgba(8, 127, 114, 0.02)' },
            ],
          },
        },
      },
      {
        name: '风险展望',
        type: 'line',
        smooth: 0.24,
        symbol: 'circle',
        symbolSize: 7,
        data: props.points.map((point, index) =>
          point.forecast || index === connectionIndex ? point.value : null,
        ),
        lineStyle: { width: 2, type: 'dashed', color: '#e8a943' },
        itemStyle: { color: '#e8a943', borderColor: '#ffffff', borderWidth: 2 },
      },
    ],
  }
})
</script>

<template>
  <section class="trend-card surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">季度风险趋势</h2>
        <p class="card-subtitle">当前年份 Q1—Q4 正式风险均值</p>
      </div>
    </div>
    <BaseChart :option="option" height="226px" aria-label="季度平均 Rmax 趋势图" />
  </section>
</template>

<style scoped>
.trend-card {
  min-width: 0;
  padding: var(--space-4) var(--space-5) 0;
}
</style>
