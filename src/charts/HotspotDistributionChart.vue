<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import BaseChart from '@/charts/BaseChart.vue'
import type {
  HotspotAnalysisModeVM,
  HotspotDistributionItemVM,
} from '@/types/viewModels/hotspot'

const props = defineProps<{
  items: HotspotDistributionItemVM[]
  mode: HotspotAnalysisModeVM
}>()

const modeLabels: Record<HotspotAnalysisModeVM, string> = {
  'gi-star': 'Gi* 显著性类别',
  lisa: 'LISA 聚类类别',
  migration: '正式热点与其他网格',
}

const total = computed(() => props.items.reduce((sum, item) => sum + item.value, 0))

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
    itemGap: 8,
    textStyle: { color: '#78908c', fontSize: 12 },
  },
  graphic: [
    {
      type: 'text',
      left: 'center',
      top: '36%',
      style: {
        text: `${total.value}\n分析网格`,
        textAlign: 'center',
        fill: '#153d3a',
        fontSize: 13,
        fontWeight: 700,
        lineHeight: 20,
      },
    },
  ],
  series: [
    {
      name: modeLabels[props.mode],
      type: 'pie',
      radius: ['47%', '68%'],
      center: ['50%', '41%'],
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
    <div>
      <h2 class="card-title">空间统计类别分布</h2>
    </div>
    <BaseChart :option="option" height="218px" aria-label="热点类型占比环形图" />
  </section>
</template>

<style scoped>
.distribution-card {
  min-width: 0;
  padding: var(--space-5) var(--space-5) 0;
  border-radius: var(--radius-md);
}
</style>
