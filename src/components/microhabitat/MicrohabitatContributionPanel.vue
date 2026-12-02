<script setup lang="ts">
import { ref } from 'vue'
import GlobalAttributionChart from '@/charts/GlobalAttributionChart.vue'
import ShapLocalChart from '@/charts/ShapLocalChart.vue'
import type { EnvironmentContributionVM } from '@/types/viewModels/microhabitat'

type ContributionTab = 'local' | 'global'

defineProps<{
  localItems: EnvironmentContributionVM[]
  globalItems: EnvironmentContributionVM[]
}>()

const activeTab = ref<ContributionTab>('local')
</script>

<template>
  <section class="workspace-section contribution-panel" aria-label="环境贡献">
    <div class="workspace-heading">
      <h2 class="section-title">环境贡献</h2>
      <div class="tab-list" role="tablist" aria-label="环境贡献视图">
        <button
          type="button"
          role="tab"
          data-tab="local"
          :aria-selected="activeTab === 'local'"
          :class="{ 'tab-button--active': activeTab === 'local' }"
          @click="activeTab = 'local'"
        >
          当前网格
        </button>
        <button
          type="button"
          role="tab"
          data-tab="global"
          :aria-selected="activeTab === 'global'"
          :class="{ 'tab-button--active': activeTab === 'global' }"
          @click="activeTab = 'global'"
        >
          全市概览
        </button>
      </div>
    </div>

    <div class="tab-panel" role="tabpanel" :aria-label="activeTab === 'local' ? '当前网格环境贡献' : '全市环境贡献概览'">
      <ShapLocalChart v-if="activeTab === 'local'" :items="localItems" />
      <GlobalAttributionChart v-else :items="globalItems" />
    </div>
  </section>
</template>

<style scoped>
.workspace-section { min-width: 0; margin-top: var(--space-5); }
.workspace-heading { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: var(--space-4); margin-bottom: var(--space-3); }
.section-title { margin: 0; color: var(--color-text-primary); font-size: 18px; font-weight: 650; line-height: 1.3; }
.tab-list { display: inline-flex; gap: 4px; border-bottom: 1px solid var(--color-border-light); }
.tab-list button { min-height: 34px; padding: 0 13px; border: 0; border-bottom: 2px solid transparent; color: var(--color-text-secondary); background: transparent; font: inherit; font-size: 13px; cursor: pointer; transition: color 170ms ease, border-color 170ms ease; }
.tab-list button:hover,
.tab-list button:focus-visible { color: var(--color-primary-dark); }
.tab-list button:focus-visible { outline: 2px solid rgba(44, 127, 112, 0.36); outline-offset: 2px; }
.tab-list .tab-button--active { border-bottom-color: var(--color-primary); color: var(--color-primary-dark); font-weight: 650; }
.tab-panel { min-width: 0; }

@media (max-width: 760px) {
  .workspace-heading { align-items: flex-start; flex-direction: column; }
}
</style>
