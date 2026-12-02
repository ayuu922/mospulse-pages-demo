<script setup lang="ts">
import type { HotspotMetricVM } from '@/types/viewModels/hotspot'

defineProps<{
  metric: HotspotMetricVM
}>()
</script>

<template>
  <article class="hotspot-metric">
    <span class="hotspot-metric__label">{{ metric.label }}</span>
    <p class="hotspot-metric__value"><strong>{{ metric.value }}</strong><em>{{ metric.unit }}</em></p>
  </article>
</template>

<style scoped>
.hotspot-metric {
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  padding: 0;
  border-bottom: 1px solid var(--color-border-light);
}

.hotspot-metric:last-child { border-bottom: 0; }

.hotspot-metric__label {
  min-width: 0;
  color: var(--color-text-regular);
  font-size: 12px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.hotspot-metric__value {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  gap: 4px;
  margin: 0;
  white-space: nowrap;
}

.hotspot-metric__value strong,
.hotspot-metric__value em {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.hotspot-metric__value strong {
  color: var(--color-text-primary);
  font-size: 24px;
  line-height: 1.1;
}

.hotspot-metric__value em {
  color: var(--color-text-regular);
  font-size: 12px;
  font-style: normal;
}
</style>
