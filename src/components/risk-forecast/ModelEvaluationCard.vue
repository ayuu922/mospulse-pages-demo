<script setup lang="ts">
import type { ModelEvaluationVM } from '@/types/viewModels/riskForecast'

defineProps<{
  metrics: ModelEvaluationVM
}>()
</script>

<template>
  <section class="evaluation-card surface-card">
    <div>
      <h2 class="card-title">模型评估指标</h2>
      <p class="card-subtitle">当前筛选模型的演示评估结果</p>
    </div>
    <div class="evaluation-grid">
      <div><span>RMSE</span><strong>{{ metrics.rmse.toFixed(3) }}</strong><small>均方根误差</small></div>
      <div><span>MAE</span><strong>{{ metrics.mae.toFixed(3) }}</strong><small>平均绝对误差</small></div>
      <div><span>R²</span><strong>{{ metrics.rSquared.toFixed(3) }}</strong><small>拟合优度</small></div>
      <div><span>Mean Ordinal AUC</span><strong>{{ metrics.meanOrdinalAuc.toFixed(3) }}</strong><small>等级判别能力</small></div>
    </div>
    <p class="evaluation-card__notice">仅用于前端原型展示，不代表真实模型精度。</p>
  </section>
</template>

<style scoped>
.evaluation-card {
  min-width: 0;
  padding: var(--space-5);
  border-radius: var(--radius-md);
}

.evaluation-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2);
  margin-top: var(--space-4);
}

.evaluation-grid > div {
  display: grid;
  min-width: 0;
  padding: 11px;
  border: 1px solid var(--color-border-light);
  border-radius: 9px;
  background: #f7faf8;
}

.evaluation-grid span {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.evaluation-grid strong {
  margin-top: 3px;
  color: var(--color-primary-dark);
  font-family: var(--font-family-numeric);
  font-size: 20px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  line-height: 1.1;
}

.evaluation-grid small {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 9px;
}

.evaluation-card__notice {
  margin-top: var(--space-3);
  color: var(--color-text-secondary);
  font-size: 9px;
}
</style>
