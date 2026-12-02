<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import type { ECharts, EChartsOption } from 'echarts'

const props = withDefaults(
  defineProps<{
    option: EChartsOption
    height?: string
    ariaLabel?: string
  }>(),
  {
    height: '220px',
    ariaLabel: '数据图表',
  },
)

const chartElement = ref<HTMLElement>()
let chartInstance: ECharts | undefined
let resizeObserver: ResizeObserver | undefined

function renderChart() {
  if (!chartElement.value) return
  chartInstance ??= echarts.init(chartElement.value)
  chartInstance.setOption(props.option, { notMerge: true })
}

onMounted(() => {
  renderChart()
  if (chartElement.value) {
    resizeObserver = new ResizeObserver(() => chartInstance?.resize())
    resizeObserver.observe(chartElement.value)
  }
})

watch(() => props.option, renderChart, { deep: true })

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
  chartInstance = undefined
})
</script>

<template>
  <div
    ref="chartElement"
    class="base-chart"
    :style="{ height }"
    role="img"
    :aria-label="ariaLabel"
  ></div>
</template>

<style scoped>
.base-chart {
  width: 100%;
  min-width: 0;
}
</style>
