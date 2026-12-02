<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { HotspotAnalysisModeVM, HotspotTrendPointVM } from '@/types/viewModels/hotspot'

const props = defineProps<{
  points: HotspotTrendPointVM[]
  mode: HotspotAnalysisModeVM
}>()

const showMigrationSeries = computed(() => props.mode === 'migration')

const option = computed<EChartsOption>(() => {
  const series: NonNullable<EChartsOption['series']> = [
    {
      name: '显著热点',
      type: 'line',
      smooth: 0.28,
      symbol: 'circle',
      symbolSize: 6,
      data: props.points.map((point) => point.significant),
      lineStyle: { width: 2.5 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(8, 127, 114, 0.2)' },
            { offset: 1, color: 'rgba(8, 127, 114, 0.01)' },
          ],
        },
      },
    },
  ]
  if (showMigrationSeries.value) {
    series.push(
      {
        name: '持续热点',
        type: 'line',
        smooth: 0.28,
        symbol: 'circle',
        symbolSize: 5,
        data: props.points.map((point) => point.persistent),
        lineStyle: { width: 2 },
      },
      {
        name: '新增热点',
        type: 'line',
        smooth: 0.28,
        symbol: 'diamond',
        symbolSize: 6,
        data: props.points.map((point) => point.newHotspots),
        lineStyle: { width: 1.8, type: 'dashed' },
      },
    )
  }

  return {
  animationDuration: 450,
  color: ['#087f72', '#e8645d', '#e5a342'],
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(255, 254, 250, 0.96)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
  },
  legend: {
    show: showMigrationSeries.value,
    right: 0,
    top: 0,
    itemWidth: 9,
    itemHeight: 9,
    textStyle: { color: '#78908c', fontSize: 12 },
    data: ['显著热点', '持续热点', '新增热点'],
  },
  grid: { top: 40, right: 14, bottom: 28, left: 38 },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: props.points.map((point) => point.quarter.replace(' ', '\n')),
    axisLine: { lineStyle: { color: '#d8e3df' } },
    axisTick: { show: false },
    axisLabel: { color: '#78908c', fontSize: 12, interval: 0 },
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    splitNumber: 3,
    axisLabel: { color: '#78908c', fontSize: 12 },
    splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
  },
    series,
  }
})
</script>

<template>
  <section class="trend-card surface-card">
    <div>
      <h2 class="card-title">热点季度变化趋势</h2>
    </div>
    <BaseChart :option="option" height="218px" aria-label="热点季度变化趋势折线图" />
  </section>
</template>

<style scoped>
.trend-card {
  min-width: 0;
  padding: var(--space-5) var(--space-5) 0;
  border-radius: var(--radius-md);
}
</style>
