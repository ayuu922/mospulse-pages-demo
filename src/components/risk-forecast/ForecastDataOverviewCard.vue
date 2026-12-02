<script setup lang="ts">
import type { ForecastDataOverview } from '@/types/riskForecast'

defineProps<{
  overview: ForecastDataOverview
}>()
</script>

<template>
  <section class="overview-card surface-card">
    <div>
      <h2 class="card-title">时间片数据概览</h2>
      <p class="card-subtitle">当前时间片全部网格的 CSV 字段均值</p>
    </div>
    <div class="overview-grid">
      <div>
        <span>综合风险值</span>
        <strong>{{ overview.averageNemerow.toFixed(2) }}</strong>
        <small>平均 Nemerow</small>
      </div>
      <div>
        <span>平均温度</span>
        <strong>{{ overview.averageTemperature.toFixed(1) }}</strong>
        <small>°C</small>
      </div>
      <div>
        <span>平均降水</span>
        <strong>{{ overview.averagePrecipitation.toFixed(1) }}</strong>
        <small>mm</small>
      </div>
      <div>
        <span>人口密度</span>
        <strong>{{ overview.averagePopulationDensity.toFixed(0) }}</strong>
        <small>人 / km²</small>
      </div>
    </div>
    <p class="overview-card__notice">仅反映本地 mock CSV，不代表真实监测或预测结果。</p>
  </section>
</template>

<style scoped>
.overview-card {
  min-width: 0;
  padding: var(--space-5);
  border-radius: var(--radius-md);
}

.overview-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
  margin-top: var(--space-4);
}

.overview-grid > div {
  display: grid;
  min-width: 0;
  padding: 11px;
  border: 1px solid var(--color-border-light);
  border-radius: 9px;
  background: #f7faf8;
}

.overview-grid span {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-grid strong,
.overview-grid small {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.overview-grid strong {
  margin-top: 3px;
  color: var(--color-primary-dark);
  font-size: 20px;
  line-height: 1.1;
}

.overview-grid small {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 9px;
}

.overview-card__notice {
  margin-top: var(--space-3);
  color: var(--color-text-secondary);
  font-size: 9px;
}
</style>
