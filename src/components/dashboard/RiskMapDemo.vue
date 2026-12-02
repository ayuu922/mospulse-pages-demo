<script setup lang="ts">
import { computed, ref } from 'vue'
import { FullScreen, Minus, Plus, RefreshRight } from '@element-plus/icons-vue'
import type { DemoRiskCell, MapLabel } from '@/types/dashboard'

const props = defineProps<{
  cells: DemoRiskCell[]
  labels: MapLabel[]
}>()

type DemoLayer = 'level' | 'rmax' | 'hotspot'

const activeLayer = ref<DemoLayer>('level')
const zoom = ref(1)

const layerLabel = computed(() => {
  const labels: Record<DemoLayer, string> = {
    level: '风险等级',
    rmax: 'Rmax',
    hotspot: '热点',
  }
  return labels[activeLayer.value]
})

function zoomIn() {
  zoom.value = Math.min(1.25, Number((zoom.value + 0.08).toFixed(2)))
}

function zoomOut() {
  zoom.value = Math.max(0.82, Number((zoom.value - 0.08).toFixed(2)))
}

function resetView() {
  zoom.value = 1
}
</script>

<template>
  <section class="map-card surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">风险空间分布</h2>
        <p class="card-subtitle">M6.2真实网格地图待接入 · 当前仅保留布局占位</p>
      </div>
      <div class="layer-switch" aria-label="演示图层切换">
        <button
          v-for="layer in (['level', 'rmax', 'hotspot'] as const)"
          :key="layer"
          type="button"
          :class="{ active: activeLayer === layer }"
          @click="activeLayer = layer"
        >
          {{ layer === 'level' ? '风险等级' : layer === 'rmax' ? 'Rmax' : '热点' }}
        </button>
      </div>
    </div>

    <div class="demo-map" :class="`demo-map--${activeLayer}`">
      <div class="demo-map__tag">地图占位 · 不展示正式网格值</div>

      <div v-if="activeLayer === 'level'" class="map-legend">
        <span v-for="level in 4" :key="level">
          <i :class="`risk-level-${level}`"></i>{{ ['Ⅰ 低风险', 'Ⅱ 中低风险', 'Ⅲ 较高风险', 'Ⅳ 高风险'][level - 1] }}
        </span>
      </div>
      <div v-else class="map-legend map-legend--single">
        当前为 {{ layerLabel }} 演示表达
      </div>

      <div class="map-tools" aria-label="地图工具">
        <el-tooltip content="放大" placement="left">
          <button type="button" aria-label="放大" @click="zoomIn"><el-icon><Plus /></el-icon></button>
        </el-tooltip>
        <el-tooltip content="缩小" placement="left">
          <button type="button" aria-label="缩小" @click="zoomOut"><el-icon><Minus /></el-icon></button>
        </el-tooltip>
        <el-tooltip content="复位" placement="left">
          <button type="button" aria-label="复位" @click="resetView"><el-icon><RefreshRight /></el-icon></button>
        </el-tooltip>
        <el-tooltip content="适应窗口" placement="left">
          <button type="button" aria-label="适应窗口" @click="resetView"><el-icon><FullScreen /></el-icon></button>
        </el-tooltip>
      </div>

      <div class="map-canvas" :style="{ transform: `scale(${zoom})` }">
        <div class="map-river map-river--one"></div>
        <div class="map-river map-river--two"></div>
        <div class="grid-boundary">
          <i
            v-for="cell in props.cells"
            :key="cell.id"
            class="risk-cell"
            :class="`risk-level-${cell.level}`"
          ></i>
        </div>
        <span
          v-for="label in props.labels"
          :key="label.name"
          class="map-label"
          :style="{ left: `${label.x}%`, top: `${label.y}%` }"
        >
          {{ label.name }}
        </span>
      </div>

      <div class="map-scale"><span></span><small>0　5　10 km</small></div>
    </div>
  </section>
</template>

<style scoped>
.map-card {
  min-width: 0;
  padding: var(--space-4);
}

.layer-switch {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-sm);
  background: #eef4f1;
}

.layer-switch button {
  min-height: 27px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  color: var(--color-text-secondary);
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.layer-switch button.active {
  color: var(--color-primary-dark);
  background: white;
  box-shadow: 0 2px 7px rgba(27, 78, 71, 0.1);
  font-weight: 700;
}

.demo-map {
  position: relative;
  height: 380px;
  overflow: hidden;
  margin-top: var(--space-3);
  border: 1px solid #cadbd6;
  border-radius: var(--radius-md);
  background:
    linear-gradient(28deg, transparent 48%, rgba(164, 201, 194, 0.18) 49%, rgba(164, 201, 194, 0.18) 51%, transparent 52%),
    radial-gradient(circle at 25% 35%, rgba(239, 220, 149, 0.19), transparent 27%),
    radial-gradient(circle at 73% 44%, rgba(125, 187, 171, 0.18), transparent 31%),
    #edf4ef;
}

.demo-map::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(22, 115, 103, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(22, 115, 103, 0.035) 1px, transparent 1px);
  background-size: 34px 34px;
  content: '';
}

.demo-map--rmax .risk-cell {
  filter: saturate(0.75) brightness(1.04);
  opacity: 0.78;
}

.demo-map--hotspot .risk-cell:not(.risk-level-4) {
  background: #d7e5df;
  opacity: 0.55;
}

.demo-map__tag {
  position: absolute;
  z-index: 6;
  top: 12px;
  left: 50%;
  padding: 5px 10px;
  border: 1px solid rgba(8, 127, 114, 0.18);
  border-radius: 999px;
  color: var(--color-primary-dark);
  background: rgba(255, 255, 255, 0.9);
  font-size: 10px;
  transform: translateX(-50%);
  white-space: nowrap;
}

.map-legend {
  position: absolute;
  z-index: 5;
  top: 14px;
  left: 14px;
  display: grid;
  gap: 7px;
  padding: 11px;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
  color: var(--color-text-regular);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
  font-size: 9px;
}

.map-legend span {
  display: flex;
  align-items: center;
  gap: 7px;
}

.map-legend i {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}

.map-legend--single {
  display: block;
}

.map-tools {
  position: absolute;
  z-index: 6;
  top: 14px;
  right: 14px;
  display: grid;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: white;
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
}

.map-tools button {
  display: grid;
  width: 32px;
  height: 31px;
  place-items: center;
  padding: 0;
  border: 0;
  border-bottom: 1px solid var(--color-border-light);
  color: var(--color-text-primary);
  background: white;
  cursor: pointer;
}

.map-tools button:last-child {
  border-bottom: 0;
}

.map-tools button:hover {
  color: var(--color-primary);
  background: var(--color-primary-pale);
}

.map-canvas {
  position: absolute;
  inset: 0;
  transition: transform 180ms ease;
}

.grid-boundary {
  position: absolute;
  top: 21%;
  left: 24%;
  display: grid;
  width: 57%;
  height: 59%;
  grid-template-columns: repeat(10, 1fr);
  grid-template-rows: repeat(7, 1fr);
  gap: 4px;
  padding: 16px;
  border: 2px dashed rgba(14, 126, 114, 0.62);
  background: rgba(255, 255, 255, 0.13);
  clip-path: polygon(10% 16%, 34% 2%, 53% 9%, 68% 0, 88% 11%, 100% 37%, 91% 61%, 98% 78%, 80% 96%, 58% 90%, 46% 100%, 27% 88%, 11% 92%, 0 69%, 7% 45%, 0 29%);
}

.risk-cell {
  min-width: 0;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 2px;
}

.risk-level-1 { background: #afd8ca; }
.risk-level-2 { background: #eadb8e; }
.risk-level-3 { background: #f2a267; }
.risk-level-4 { background: #eb6259; }

.map-river {
  position: absolute;
  z-index: 2;
  height: 18px;
  border-radius: 50%;
  background: rgba(132, 208, 215, 0.55);
}

.map-river--one {
  top: 58%;
  left: 13%;
  width: 77%;
  transform: rotate(-2deg);
}

.map-river--two {
  top: 42%;
  left: 47%;
  width: 34%;
  height: 11px;
  transform: rotate(54deg);
}

.map-label {
  position: absolute;
  z-index: 4;
  padding: 2px 5px;
  border-radius: 3px;
  color: #214b47;
  background: rgba(255, 255, 255, 0.78);
  font-size: 10px;
  font-weight: 700;
  transform: translate(-50%, -50%);
  white-space: nowrap;
}

.map-scale {
  position: absolute;
  z-index: 6;
  bottom: 13px;
  left: 14px;
  display: grid;
  color: var(--color-primary-dark);
}

.map-scale span {
  width: 54px;
  height: 4px;
  border: solid currentColor;
  border-width: 0 1px 1px;
}

.map-scale small {
  margin-top: 2px;
  font-size: 8px;
}

@media (max-width: 767px) {
  .card-heading {
    align-items: stretch;
    flex-direction: column;
  }

  .layer-switch {
    align-self: flex-start;
  }

  .demo-map {
    height: 330px;
  }

  .demo-map__tag {
    top: auto;
    bottom: 12px;
  }

  .grid-boundary {
    left: 14%;
    width: 72%;
  }
}
</style>
