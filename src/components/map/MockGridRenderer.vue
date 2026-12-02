<script setup lang="ts">
import { computed } from 'vue'
import type { CSSProperties } from 'vue'
import type { MapLabelVM, MockGridCellVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    cells: MockGridCellVM[]
    labels?: MapLabelVM[]
    selectedGridId?: string | null
    rows?: number
    columns?: number
    zoom?: number
    shape?: 'region' | 'rectangle'
    ariaLabel?: string
  }>(),
  {
    labels: () => [],
    selectedGridId: null,
    rows: undefined,
    columns: undefined,
    zoom: 1,
    shape: 'region',
    ariaLabel: '本地演示网格地图',
  },
)

const emit = defineEmits<{
  'select-grid': [gridId: string]
}>()

const rowCount = computed(
  () => props.rows ?? Math.max(1, ...props.cells.map((cell) => cell.row)),
)
const columnCount = computed(
  () => props.columns ?? Math.max(1, ...props.cells.map((cell) => cell.column)),
)
const gridStyle = computed<CSSProperties>(() => ({
  gridTemplateRows: `repeat(${rowCount.value}, minmax(0, 1fr))`,
  gridTemplateColumns: `repeat(${columnCount.value}, minmax(0, 1fr))`,
}))
const canvasStyle = computed<CSSProperties>(() => ({
  transform: `scale(${props.zoom})`,
}))

function getCellStyle(cell: MockGridCellVM): CSSProperties {
  return {
    gridRow: cell.row,
    gridColumn: cell.column,
    backgroundColor: cell.fillColor,
  }
}
</script>

<template>
  <div
    class="mock-grid-renderer"
    :class="`mock-grid-renderer--${shape}`"
    role="group"
    :aria-label="ariaLabel"
  >
    <div class="mock-grid-renderer__canvas" :style="canvasStyle">
      <div class="mock-river mock-river--one"></div>
      <div class="mock-river mock-river--two"></div>

      <div class="mock-grid-boundary" :style="gridStyle">
        <el-tooltip
          v-for="cell in cells"
          :key="cell.id"
          placement="top"
          :show-after="180"
        >
          <template #content>
            <div class="cell-tooltip">
              <strong>{{ cell.title }}</strong>
              <span v-for="item in cell.tooltip" :key="item.id">
                {{ item.label }}：{{ item.value }}{{ item.unit ?? '' }}
              </span>
            </div>
          </template>

          <button
            type="button"
            class="mock-grid-cell"
            :class="{ 'is-selected': selectedGridId === cell.id }"
            :style="getCellStyle(cell)"
            :aria-label="cell.title"
            :aria-pressed="selectedGridId === cell.id"
            @click="emit('select-grid', cell.id)"
          >
            <span v-if="cell.value !== undefined">
              {{ cell.value.value }}{{ cell.value.unit ?? '' }}
            </span>
          </button>
        </el-tooltip>
      </div>

      <span
        v-for="label in labels"
        :key="label.id"
        class="mock-map-label"
        :style="{ left: `${label.xPercent}%`, top: `${label.yPercent}%` }"
      >
        {{ label.label }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.mock-grid-renderer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background:
    linear-gradient(
      31deg,
      transparent 47%,
      rgba(160, 198, 190, 0.17) 48%,
      rgba(160, 198, 190, 0.17) 51%,
      transparent 52%
    ),
    radial-gradient(circle at 27% 33%, rgba(238, 220, 150, 0.2), transparent 29%),
    radial-gradient(circle at 74% 43%, rgba(121, 185, 169, 0.18), transparent 32%),
    #edf4ef;
}

.mock-grid-renderer::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(22, 115, 103, 0.032) 1px, transparent 1px),
    linear-gradient(90deg, rgba(22, 115, 103, 0.032) 1px, transparent 1px);
  background-size: 34px 34px;
  content: '';
}

/*
 * 缩放只作用于离线 renderer，不由 MapToolbar 直接操作 DOM。
 * 将 zoom 设为受控 prop，后续替换 MapGIS 时可把同一工具事件转交 SDK 视图。
 */
.mock-grid-renderer__canvas {
  position: absolute;
  inset: 0;
  transform-origin: center;
  transition: transform 180ms ease;
}

.mock-grid-boundary {
  position: absolute;
  z-index: 3;
  top: 18%;
  left: 18%;
  display: grid;
  width: 68%;
  height: 65%;
  gap: clamp(2px, 0.35vw, 5px);
  padding: clamp(11px, 1.1vw, 18px);
  border: 2px dashed rgba(14, 126, 114, 0.62);
  background: rgba(255, 255, 255, 0.13);
}

.mock-grid-renderer--region .mock-grid-boundary {
  clip-path: polygon(
    10% 16%,
    34% 2%,
    53% 9%,
    68% 0,
    88% 11%,
    100% 37%,
    91% 61%,
    98% 78%,
    80% 96%,
    58% 90%,
    46% 100%,
    27% 88%,
    11% 92%,
    0 69%,
    7% 45%,
    0 29%
  );
}

.mock-grid-renderer--rectangle .mock-grid-boundary {
  border-radius: 24px 42px 28px 38px;
}

.mock-grid-cell {
  display: grid;
  min-width: 0;
  min-height: 0;
  place-items: center;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: 3px;
  color: rgba(22, 65, 60, 0.86);
  cursor: pointer;
  font-family: var(--font-family-numeric);
  font-size: 7px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings:
    'lnum' 1,
    'tnum' 1;
  transition:
    filter 130ms ease,
    outline-color 130ms ease,
    transform 130ms ease;
}

.mock-grid-cell:hover,
.mock-grid-cell:focus-visible {
  z-index: 4;
  filter: brightness(0.94) saturate(1.12);
  outline: 2px solid rgba(7, 63, 58, 0.72);
  outline-offset: 1px;
  transform: scale(1.1);
}

.mock-grid-cell.is-selected {
  z-index: 5;
  outline: 3px solid #073f3a;
  outline-offset: 1px;
}

.mock-river {
  position: absolute;
  z-index: 2;
  height: 18px;
  border-radius: 50%;
  background: rgba(132, 208, 215, 0.52);
  pointer-events: none;
}

.mock-river--one {
  top: 59%;
  left: 11%;
  width: 80%;
  transform: rotate(-2deg);
}

.mock-river--two {
  top: 42%;
  left: 49%;
  width: 34%;
  height: 11px;
  transform: rotate(54deg);
}

.mock-map-label {
  position: absolute;
  z-index: 6;
  max-width: 120px;
  overflow: hidden;
  padding: 2px 5px;
  border-radius: 3px;
  color: #214b47;
  background: rgba(255, 255, 255, 0.82);
  font-size: 9px;
  font-weight: 700;
  pointer-events: none;
  text-overflow: ellipsis;
  transform: translate(-50%, -50%);
  white-space: nowrap;
}

.cell-tooltip {
  display: grid;
  gap: 2px;
  max-width: 220px;
  font-size: 10px;
}

.cell-tooltip strong {
  margin-bottom: 2px;
  font-size: 11px;
}

.cell-tooltip span {
  overflow-wrap: anywhere;
  color: rgba(255, 255, 255, 0.86);
}

@media (max-width: 680px) {
  .mock-grid-boundary {
    left: 10%;
    width: 80%;
    gap: 2px;
    padding: 10px;
  }

  .mock-grid-cell span {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mock-grid-renderer__canvas,
  .mock-grid-cell {
    transition: none;
  }
}
</style>
