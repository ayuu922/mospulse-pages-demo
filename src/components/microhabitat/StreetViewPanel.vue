<script setup lang="ts">
import { Camera } from '@element-plus/icons-vue'

defineProps<{
  gridId: string | null
}>()
</script>

<template>
  <section class="street-panel surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">街景影像与语义分割</h2>
      </div>
      <el-icon class="heading-icon"><Camera /></el-icon>
    </div>

    <div class="asset-empty">
      <el-icon><Camera /></el-icon>
      <strong>当前未提供可核验的街景原图与 PSPNet 分割索引</strong>
      <p>网格 {{ gridId ?? '--' }} 暂无可核验的街景资产。</p>
    </div>
  </section>
</template>

<style scoped>
.street-panel { min-width: 0; padding: var(--space-5); border-radius: var(--radius-md); }
.heading-icon { color: var(--color-primary); font-size: 21px; }
.asset-empty { display: grid; min-height: 176px; place-items: center; align-content: center; gap: 7px; margin-top: var(--space-4); padding: 20px; border: 1px dashed #bfd3cd; border-radius: var(--radius-md); color: var(--color-text-secondary); background: #f7faf9; text-align: center; }
.asset-empty > .el-icon { color: #7ca89e; font-size: 30px; }
.asset-empty strong { color: var(--color-text-primary); font-size: 11px; }
.asset-empty p { max-width: 520px; font-size: 9px; line-height: 1.65; }
</style>
