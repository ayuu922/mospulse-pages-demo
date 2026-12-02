<script setup lang="ts">
import type { RiskMetricVM } from '@/types/viewModels/riskForecast'

defineProps<{
  metric: RiskMetricVM
}>()

</script>

<template>
  <article class="forecast-metric surface-card" :class="`forecast-metric--${metric.tone}`">
    <div class="forecast-metric__content">
      <span data-metric-label>{{ metric.label }}</span>
      <p><strong data-metric-value>{{ metric.value }}</strong><em v-if="metric.unit" data-metric-unit>{{ metric.unit }}</em></p>
    </div>
  </article>
</template>

<style scoped>
.forecast-metric {
  display: grid;
  min-width: 0;
  min-height: 68px;
  align-items: center;
  padding: 13px var(--space-4);
  border-radius: var(--radius-md);
}

.forecast-metric__content {
  display: grid;
  min-width: 0;
}

.forecast-metric__content > span {
  color: var(--color-text-regular);
  font-size: 14px;
}

.forecast-metric__content p {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 1px;
}

.forecast-metric__content strong,
.forecast-metric__content em {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.forecast-metric__content strong {
  color: var(--color-text-primary);
  font-size: 27px;
  line-height: 1.1;
}

.forecast-metric__content em {
  color: var(--color-text-regular);
  font-size: 14px;
  font-style: normal;
}

</style>
