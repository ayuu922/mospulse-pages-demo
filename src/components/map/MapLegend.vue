<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp } from '@element-plus/icons-vue'
import type { MapLegendVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    legend: MapLegendVM
    collapsible?: boolean
    initialCollapsed?: boolean
    ariaLabel?: string
  }>(),
  {
    collapsible: false,
    initialCollapsed: false,
    ariaLabel: '地图图例',
  },
)

const collapsed = ref(props.initialCollapsed)

const continuousGradient = computed(() => {
  if (props.legend.gradient) return props.legend.gradient
  const colors = props.legend.items.map((item) => item.color)
  if (colors.length === 0) return 'linear-gradient(90deg, #dce8e4, #a8c8bf)'
  return `linear-gradient(90deg, ${colors.join(', ')})`
})
</script>

<template>
  <section class="map-legend" :aria-label="ariaLabel">
    <header v-if="legend.title || collapsible">
      <strong v-if="legend.title">{{ legend.title }}</strong>
      <button
        v-if="collapsible"
        type="button"
        :aria-label="collapsed ? '展开地图图例' : '收起地图图例'"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        <el-icon><ArrowDown v-if="collapsed" /><ArrowUp v-else /></el-icon>
      </button>
    </header>

    <div v-show="!collapsed" class="map-legend__body">
      <div v-if="legend.mode === 'continuous'" class="continuous-legend">
        <i :style="{ background: continuousGradient }"></i>
        <div>
          <small>{{ legend.minimumLabel ?? '低' }}</small>
          <small>{{ legend.maximumLabel ?? '高' }}</small>
        </div>
        <ul v-if="legend.items.length > 0" class="discrete-legend continuous-legend__extra">
          <li v-for="item in legend.items" :key="item.id">
            <i :style="{ backgroundColor: item.color }"></i>
            <span>{{ item.label }}</span>
          </li>
        </ul>
      </div>

      <ul v-else class="discrete-legend">
        <li v-for="item in legend.items" :key="item.id">
          <i :style="{ backgroundColor: item.color }"></i>
          <span>{{ item.label }}</span>
          <small v-if="item.valueLabel">{{ item.valueLabel }}</small>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.map-legend {
  min-width: 116px;
  max-width: 220px;
  padding: 10px 11px;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
  color: var(--color-text-regular);
  background: rgba(255, 255, 255, 0.93);
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
  backdrop-filter: blur(5px);
  font-size: 9px;
}

.map-legend header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.map-legend header strong {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-legend header button {
  display: grid;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: var(--color-text-secondary);
  background: transparent;
  cursor: pointer;
}

.map-legend header button:hover,
.map-legend header button:focus-visible {
  color: var(--color-primary);
  background: var(--color-primary-pale);
  outline: none;
}

.map-legend__body {
  margin-top: 6px;
}

.map-legend header + .map-legend__body:empty {
  margin-top: 0;
}

.discrete-legend {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.discrete-legend li {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 7px;
}

.discrete-legend i {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.discrete-legend span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.discrete-legend small,
.continuous-legend small {
  color: var(--color-text-secondary);
  font-family: var(--font-family-numeric);
  font-size: 8px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings:
    'lnum' 1,
    'tnum' 1;
}

.continuous-legend {
  display: grid;
  min-width: 128px;
  gap: 4px;
}

.continuous-legend > i {
  width: 100%;
  height: 8px;
  border-radius: 999px;
}

.continuous-legend > div {
  display: flex;
  justify-content: space-between;
}

.continuous-legend__extra {
  margin-top: 3px;
}

@media (max-width: 680px) {
  .map-legend {
    max-width: min(190px, calc(100vw - 120px));
  }
}
</style>
