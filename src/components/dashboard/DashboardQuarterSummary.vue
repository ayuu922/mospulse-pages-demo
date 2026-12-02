<script setup lang="ts">
import { computed } from 'vue'
import type { QuarterNumber } from '@/types/viewModels/common'
import type { DashboardTrendPointVM } from '@/types/viewModels/dashboard'

const props = defineProps<{
  points: DashboardTrendPointVM[]
  currentQuarter: QuarterNumber
}>()

const quarterNumbers: QuarterNumber[] = [1, 2, 3, 4]

const currentPoint = computed(() =>
  props.points.find((point) => point.quarter === props.currentQuarter) ?? null,
)

const previousPoint = computed(() => {
  if (props.currentQuarter === 1) return null
  const previousQuarter = (props.currentQuarter - 1) as QuarterNumber
  return props.points.find((point) => point.quarter === previousQuarter) ?? null
})

const quarterPoints = computed(() =>
  quarterNumbers.map((quarter) => ({
    quarter,
    point: props.points.find((item) => item.quarter === quarter) ?? null,
  })),
)

const comparison = computed(() => {
  if (!currentPoint.value) return { label: '当前季度暂无数据', tone: 'neutral' as const }
  if (!previousPoint.value) return { label: '本年度首个季度', tone: 'neutral' as const }
  const delta = currentPoint.value.meanRiskScore - previousPoint.value.meanRiskScore
  if (Math.abs(delta) < 0.005) return { label: '较上季度持平', tone: 'neutral' as const }
  return {
    label: `较上季度${delta > 0 ? '上升' : '下降'} ${Math.abs(delta).toFixed(2)}`,
    tone: delta > 0 ? 'risk' as const : 'improving' as const,
  }
})
</script>

<template>
  <section class="quarter-summary surface-card" aria-label="季度态势变化">
    <header class="quarter-summary__header">
      <div>
        <h2>季度态势变化</h2>
        <p>当前年份各季度正式风险均值</p>
      </div>
    </header>

    <div class="quarter-summary__current" aria-live="polite">
      <span>当前 Q{{ currentQuarter }}</span>
      <strong v-if="currentPoint">{{ currentPoint.meanRiskScore.toFixed(2) }} Rmax</strong>
      <strong v-else>暂无 Rmax</strong>
      <span class="quarter-summary__comparison" :class="`quarter-summary__comparison--${comparison.tone}`">
        {{ comparison.label }}
      </span>
    </div>

    <ol class="quarter-summary__points" aria-label="Q1 至 Q4 风险均值">
      <li
        v-for="item in quarterPoints"
        :key="item.quarter"
        data-quarter-point
        :class="{ 'is-current': item.quarter === currentQuarter }"
        :aria-current="item.quarter === currentQuarter ? 'true' : undefined"
      >
        <span>Q{{ item.quarter }}</span>
        <strong v-if="item.point">{{ item.point.meanRiskScore.toFixed(2) }}</strong>
        <strong v-else>—</strong>
        <span class="sr-only">
          Q{{ item.quarter }}{{ item.point ? ` 风险均值 ${item.point.meanRiskScore.toFixed(2)}` : ' 暂无数据' }}
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.quarter-summary { min-width: 0; padding: var(--space-4) var(--space-5); }
.quarter-summary__header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-4); }
.quarter-summary h2 { color: var(--color-text-primary); font-size: 16px; font-weight: 700; }
.quarter-summary__header p { margin-top: var(--space-1); color: var(--color-text-secondary); font-size: 12px; }
.quarter-summary__current { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 12px; margin-top: var(--space-4); }
.quarter-summary__current > span:first-child { color: var(--color-text-secondary); font-size: 12px; font-weight: 650; }
.quarter-summary__current strong { color: var(--color-text-primary); font-family: var(--font-family-numeric); font-size: 22px; font-variant-numeric: lining-nums tabular-nums; }
.quarter-summary__comparison { font-size: 12px; font-weight: 650; }
.quarter-summary__comparison--neutral { color: var(--color-text-secondary); }
.quarter-summary__comparison--risk { color: var(--color-danger); }
.quarter-summary__comparison--improving { color: var(--color-primary-dark); }
.quarter-summary__points { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: var(--space-4) 0 0; padding: 0; list-style: none; }
.quarter-summary__points li { display: grid; min-height: 48px; place-items: center; gap: 2px; padding: 6px 4px; border: 1px solid var(--color-border-light); border-radius: var(--radius-sm); color: var(--color-text-secondary); font-size: 12px; }
.quarter-summary__points li strong { color: var(--color-text-primary); font-family: var(--font-family-numeric); font-size: 14px; font-variant-numeric: lining-nums tabular-nums; }
.quarter-summary__points li.is-current { border-color: var(--color-primary); color: var(--color-primary-dark); background: var(--color-primary-pale); }
.quarter-summary__points li.is-current strong { color: var(--color-primary-dark); }
</style>
