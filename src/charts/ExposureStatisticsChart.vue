<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type { ExposureStatisticVM } from '@/types/viewModels/hotspot'

const props = defineProps<{
  items: ExposureStatisticVM[]
}>()

const poiItems = computed(() => props.items.filter((item) => item.key !== 'population'))
const populationItem = computed(() => props.items.find((item) => item.key === 'population'))

const option = computed<EChartsOption>(() => ({
  animationDuration: 450,
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    backgroundColor: 'rgba(255, 254, 250, 0.96)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
    valueFormatter: (value) => `${value} 处`,
  },
  grid: { top: 16, right: 16, bottom: 25, left: 44 },
  xAxis: {
    type: 'category',
    data: poiItems.value.map((item) => item.label),
    axisTick: { show: false },
    axisLine: { lineStyle: { color: '#d8e3df' } },
    axisLabel: { color: '#78908c', fontSize: 12 },
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    splitNumber: 3,
    axisLabel: { color: '#78908c', fontSize: 12 },
    splitLine: { lineStyle: { color: '#e6ece9', type: 'dashed' } },
  },
  series: [
    {
      name: '重点 POI',
      type: 'bar',
      barMaxWidth: 26,
      data: poiItems.value.map((item) => ({
        value: item.value,
        itemStyle: { color: item.color, borderRadius: [4, 4, 0, 0] },
      })),
    },
  ],
}))
</script>

<template>
  <section class="exposure-card surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">正式热点暴露统计</h2>
      </div>
      <div class="population-summary">
        <span>暴露人口</span>
        <strong>{{ ((populationItem?.value ?? 0) / 10000).toFixed(1) }} 万</strong>
      </div>
    </div>
    <BaseChart :option="option" height="190px" aria-label="高风险暴露对象柱状图" />
  </section>
</template>

<style scoped>
.exposure-card {
  min-width: 0;
  padding: var(--space-5) var(--space-5) 0;
  border-radius: var(--radius-md);
}

.population-summary {
  display: grid;
  justify-items: end;
  padding: 5px 9px;
  border-radius: 8px;
  background: var(--color-primary-pale);
}

.population-summary span {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.population-summary strong {
  color: var(--color-primary-dark);
  font-family: var(--font-family-numeric);
  font-size: 14px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}
</style>
