<script setup lang="ts">
import { computed, ref } from 'vue'
import HotspotMicrohabitatComparison from '@/components/microhabitat/HotspotMicrohabitatComparison.vue'
import MicrohabitatComparison from '@/components/microhabitat/MicrohabitatComparison.vue'
import MicrohabitatCompositionChart from '@/charts/MicrohabitatCompositionChart.vue'
import type { QuarterNumber } from '@/types/viewModels/common'
import type {
  HotspotMicrohabitatComparisonItemVM,
  MicrohabitatDistrictComparisonItemVM,
  MicrohabitatProfileItemVM,
} from '@/types/viewModels/microhabitat'

type CompositionTab = 'profile' | 'district' | 'hotspot'

const props = defineProps<{
  profileItems: MicrohabitatProfileItemVM[]
  districtItems: MicrohabitatDistrictComparisonItemVM[]
  district: string
  hotspotItems: HotspotMicrohabitatComparisonItemVM[]
  hotspotYear: number
  hotspotQuarter: QuarterNumber
  hotspotYears: number[]
}>()

const emit = defineEmits<{
  'update:hotspot-year': [year: number]
  'update:hotspot-quarter': [quarter: QuarterNumber]
}>()

const activeTab = ref<CompositionTab>('profile')
const topHotspotItems = computed(() => [...props.hotspotItems]
  .sort((first, second) => Math.abs(second.difference) - Math.abs(first.difference))
  .slice(0, 5))
</script>

<template>
  <section class="workspace-section composition-panel" aria-label="微生境构成与比较">
    <div class="workspace-heading">
      <h2 class="section-title">微生境构成与比较</h2>
      <div class="tab-list" role="tablist" aria-label="微生境构成与比较视图">
        <button
          type="button"
          role="tab"
          data-tab="profile"
          :aria-selected="activeTab === 'profile'"
          :class="{ 'tab-button--active': activeTab === 'profile' }"
          @click="activeTab = 'profile'"
        >
          12 类构成
        </button>
        <button
          type="button"
          role="tab"
          data-tab="district"
          :aria-selected="activeTab === 'district'"
          :class="{ 'tab-button--active': activeTab === 'district' }"
          @click="activeTab = 'district'"
        >
          区县比较
        </button>
        <button
          type="button"
          role="tab"
          data-tab="hotspot"
          :aria-selected="activeTab === 'hotspot'"
          :class="{ 'tab-button--active': activeTab === 'hotspot' }"
          @click="activeTab = 'hotspot'"
        >
          热点比较
        </button>
      </div>
    </div>

    <div class="tab-panel" role="tabpanel" :aria-label="activeTab === 'profile' ? '12 类微生境构成' : activeTab === 'district' ? '区县微生境比较' : '热点微生境比较'">
      <MicrohabitatCompositionChart v-if="activeTab === 'profile'" :items="profileItems" />
      <MicrohabitatComparison
        v-else-if="activeTab === 'district'"
        :items="districtItems"
        :district="district"
      />
      <HotspotMicrohabitatComparison
        v-else
        :items="topHotspotItems"
        :year="hotspotYear"
        :quarter="hotspotQuarter"
        :years="hotspotYears"
        @update:year="emit('update:hotspot-year', $event)"
        @update:quarter="emit('update:hotspot-quarter', $event)"
      />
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
