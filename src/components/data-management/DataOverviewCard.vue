<script setup lang="ts">
import { CircleCheck, Files, Loading, WarningFilled } from '@element-plus/icons-vue'
import type { DataOverviewVM } from '@/types/viewModels/dataManagement'

defineProps<{
  item: DataOverviewVM
}>()

const iconMap = {
  resources: Files,
  normal: CircleCheck,
  processing: Loading,
  error: WarningFilled,
} satisfies Record<DataOverviewVM['icon'], typeof Files>
</script>

<template>
  <article class="overview-card surface-card" :class="`overview-card--${item.tone}`">
    <div class="overview-card__icon">
      <el-icon><component :is="iconMap[item.icon]" /></el-icon>
    </div>
    <div class="overview-card__content">
      <span>{{ item.label }}</span>
      <strong>{{ item.value }}</strong>
      <small>{{ item.description }}</small>
    </div>
  </article>
</template>

<style scoped>
.overview-card {
  display: grid;
  min-width: 0;
  min-height: 96px;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.overview-card__icon {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 10px;
  color: var(--color-primary);
  background: var(--color-primary-pale);
  font-size: 21px;
}

.overview-card--success .overview-card__icon {
  color: #168561;
  background: #e8f6ef;
}

.overview-card--warning .overview-card__icon {
  color: #bd7d20;
  background: #fff5df;
}

.overview-card--danger .overview-card__icon {
  color: var(--color-danger);
  background: var(--color-danger-soft);
}

.overview-card__content {
  display: grid;
  min-width: 0;
}

.overview-card__content span {
  color: var(--color-text-regular);
  font-size: 12px;
}

.overview-card__content strong {
  margin-top: 1px;
  color: var(--color-text-primary);
  font-family: var(--font-family-numeric);
  font-size: 27px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  line-height: 1.1;
}

.overview-card__content small {
  margin-top: 4px;
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
