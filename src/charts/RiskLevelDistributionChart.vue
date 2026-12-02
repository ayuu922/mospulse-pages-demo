<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type {
  RiskDataModeVM,
  RiskDistributionItemVM,
} from '@/types/viewModels/riskForecast'

const props = defineProps<{
  items: RiskDistributionItemVM[]
  dataMode: RiskDataModeVM
}>()

const total = computed(() => props.items.reduce((sum, item) => sum + item.value, 0))
const centerLabel = computed(() =>
  props.dataMode === 'monitoring'
    ? '有效观测'
    : props.dataMode === 'historical-reconstruction'
      ? '重建网格'
      : '展望网格',
)

const option = computed<EChartsOption>(() => ({
  animationDuration: 450,
  tooltip: {
    trigger: 'item',
    formatter: '{b}<br/>{c} 个网格（{d}%）',
    backgroundColor: 'rgba(255, 254, 250, 0.96)',
    borderColor: '#d8e3df',
    textStyle: { color: '#153d3a', fontSize: 12 },
  },
  legend: {
    bottom: 0,
    left: 'center',
    itemWidth: 8,
    itemHeight: 8,
    itemGap: 10,
    textStyle: { color: '#78908c', fontSize: 12 },
  },
  graphic: [
    {
      type: 'text',
      left: 'center',
      top: '37%',
      style: {
        text: `${total.value}\n${centerLabel.value}`,
        textAlign: 'center',
        fill: '#153d3a',
        fontSize: 14,
        fontWeight: 700,
        lineHeight: 20,
      },
    },
  ],
  series: [
    {
      name: '风险等级',
      type: 'pie',
      radius: ['48%', '68%'],
      center: ['50%', '42%'],
      avoidLabelOverlap: true,
      label: { show: false },
      itemStyle: { borderColor: '#fffefa', borderWidth: 3, borderRadius: 4 },
      data: props.items.map((item) => ({
        value: item.value,
        name: item.label,
        itemStyle: { color: item.color },
      })),
    },
  ],
}))
</script>

<template>
  <section class="distribution-card surface-card">
    <h2 class="card-title">风险等级占比</h2>
    <BaseChart :option="option" height="205px" aria-label="风险等级占比环形图" />
  </section>
</template>

<style scoped>
.distribution-card {
  min-width: 0;
  padding: var(--space-5) var(--space-5) 0;
  border-radius: var(--radius-md);
}
</style>
