<script setup lang="ts">
import type { DashboardMetric } from '@/types/dashboard'

defineProps<{
  metric: DashboardMetric
}>()

</script>

<template>
  <article class="metric-card" :class="`metric-card--${metric.tone}`" :aria-label="`${metric.label} ${metric.value} ${metric.change}`">
    <div class="metric-card__body">
      <span class="metric-card__label">{{ metric.label }}</span>
      <div class="metric-card__value">
        <strong>{{ metric.value }}</strong>
        <span class="metric-card__unit">{{ metric.change }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.metric-card {
  display: grid;
  min-width: 0;
  min-height: 64px;
  padding: 8px 9px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  box-shadow: none;
}

.metric-card--danger {
  border-color: #f3c9c2;
  background: linear-gradient(135deg, #fffdf9, var(--color-danger-soft));
}

.metric-card--primary {
  border-color: #c7dfd9;
  background: linear-gradient(135deg, #fffefa, var(--color-primary-pale));
}

.metric-card--danger .metric-card__body strong,
.metric-card--danger .metric-card__unit {
  color: var(--color-danger);
}

.metric-card--primary .metric-card__body strong,
.metric-card--primary .metric-card__unit {
  color: var(--color-primary);
}

.metric-card__body {
  display: grid;
  min-width: 0;
}

.metric-card__value {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 3px;
}

.metric-card__label {
  display: -webkit-box;
  min-height: 30px;
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.25;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.metric-card__body strong,
.metric-card__unit {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.metric-card__body strong {
  font-size: clamp(18px, 1.45vw, 22px);
  line-height: 1.1;
}
.metric-card__unit { flex: 0 0 auto; color: var(--color-text-secondary); font-size: 11px; font-weight: 650; }
</style>
