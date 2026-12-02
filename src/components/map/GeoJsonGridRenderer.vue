<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { MapLabelVM, GridGeometryCollectionVM, MockGridCellVM } from '@/types/viewModels/map'
import {
  calculateGeometryBounds,
  getGeometryPolygons,
  projectCoordinate,
} from '@/utils/geoJsonProjection'
import type { GeometryBounds } from '@/utils/geoJsonProjection'

const props = withDefaults(
  defineProps<{
    cells: MockGridCellVM[]
    geometry: GridGeometryCollectionVM
    labels?: MapLabelVM[]
    selectedGridId?: string | null
    focusGridId?: string | null
    zoom?: number
    ariaLabel?: string
  }>(),
  {
    labels: () => [],
    selectedGridId: null,
    focusGridId: null,
    zoom: 1,
    ariaLabel: '真实分析网格地图',
  },
)

const emit = defineEmits<{
  'select-grid': [gridId: string]
}>()

const root = ref<HTMLDivElement | null>(null)
const visibleCanvas = ref<HTMLCanvasElement | null>(null)
const hoveredGridId = ref<string | null>(null)
const tooltipX = ref(0)
const tooltipY = ref(0)
const cellById = computed(() => new Map(props.cells.map((cell) => [cell.id, cell])))
const hoveredCell = computed(() =>
  hoveredGridId.value ? (cellById.value.get(hoveredGridId.value) ?? null) : null,
)
const focusedFeature = computed(() =>
  props.focusGridId
    ? (props.geometry.features.find((feature) => feature.id === props.focusGridId) ?? null)
    : null,
)
let hitCanvas: HTMLCanvasElement | null = null
let hitIdByColor = new Map<number, string>()
let resizeObserver: ResizeObserver | null = null
let drawFrame = 0

function capturePng(): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = visibleCanvas.value
    if (!canvas) return reject(new Error('地图画布尚未就绪'))
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('地图图片生成失败')), 'image/png')
  })
}

defineExpose({ capturePng })

function createPath(
  geometry: GridGeometryCollectionVM['features'][number]['geometry'],
  width: number,
  height: number,
  padding: number,
  bounds: GeometryBounds,
) {
  const path = new Path2D()
  const centerX = width / 2
  const centerY = height / 2
  const focusCoordinates = focusedFeature.value
    ? getGeometryPolygons(focusedFeature.value.geometry)[0]?.[0] ?? []
    : []
  const focusCenter = focusCoordinates.length > 0
    ? focusCoordinates.reduce<[number, number]>(
        (sum, coordinate) => [sum[0] + coordinate[0], sum[1] + coordinate[1]],
        [0, 0],
      ).map((value) => value / focusCoordinates.length) as [number, number]
    : null
  const [focusX, focusY] = focusCenter
    ? projectCoordinate(focusCenter, bounds, width, height, padding)
    : [centerX, centerY]
  getGeometryPolygons(geometry).forEach((polygon) => {
    polygon.forEach((ring) => {
      ring.forEach((coordinate, index) => {
        const [baseX, baseY] = projectCoordinate(coordinate, bounds, width, height, padding)
        const x = centerX + (baseX - focusX) * props.zoom
        const y = centerY + (baseY - focusY) * props.zoom
        if (index === 0) path.moveTo(x, y)
        else path.lineTo(x, y)
      })
      path.closePath()
    })
  })
  return path
}

/**
 * 可见画布和命中画布使用同一投影。命中画布给每个 grid_id 分配唯一 RGB，
 * 点击时读取一个像素即可定位网格，避免每次鼠标移动遍历 7,866 个多边形。
 */
function draw() {
  const container = root.value
  const canvas = visibleCanvas.value
  if (!container || !canvas) return
  const width = Math.max(1, container.clientWidth)
  const height = Math.max(1, container.clientHeight)
  const pixelRatio = Math.max(1, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * pixelRatio)
  canvas.height = Math.round(height * pixelRatio)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  hitCanvas ??= document.createElement('canvas')
  hitCanvas.width = canvas.width
  hitCanvas.height = canvas.height

  const context = canvas.getContext('2d')
  const hitContext = hitCanvas.getContext('2d', { willReadFrequently: true })
  if (!context || !hitContext) return
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  hitContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.clearRect(0, 0, width, height)
  hitContext.clearRect(0, 0, width, height)
  hitIdByColor = new Map()
  const padding = Math.max(18, Math.min(width, height) * 0.055)
  const bounds = calculateGeometryBounds(props.geometry)

  props.geometry.features.forEach((feature, index) => {
    const cell = cellById.value.get(feature.id)
    if (!cell) return
    const path = createPath(feature.geometry, width, height, padding, bounds)
    context.fillStyle = cell.fillColor
    context.fill(path, 'evenodd')
    context.strokeStyle = 'rgba(255, 255, 255, 0.48)'
    context.lineWidth = 0.42
    context.stroke(path)

    const colorId = index + 1
    hitIdByColor.set(colorId, feature.id)
    hitContext.fillStyle = `rgb(${colorId & 255}, ${(colorId >> 8) & 255}, ${(colorId >> 16) & 255})`
    hitContext.fill(path, 'evenodd')

    if (feature.id === props.selectedGridId) {
      context.save()
      context.strokeStyle = '#073f3a'
      context.lineWidth = 2.2
      context.shadowColor = 'rgba(255, 255, 255, 0.9)'
      context.shadowBlur = 2
      context.stroke(path)
      context.restore()
    }
  })
}

function scheduleDraw() {
  window.cancelAnimationFrame(drawFrame)
  drawFrame = window.requestAnimationFrame(draw)
}

function gridIdAtPointer(event: PointerEvent) {
  if (!hitCanvas || !root.value) return null
  const rect = root.value.getBoundingClientRect()
  const pixelRatio = Math.max(1, window.devicePixelRatio || 1)
  const x = Math.floor((event.clientX - rect.left) * pixelRatio)
  const y = Math.floor((event.clientY - rect.top) * pixelRatio)
  const context = hitCanvas.getContext('2d', { willReadFrequently: true })
  if (!context || x < 0 || y < 0 || x >= hitCanvas.width || y >= hitCanvas.height) return null
  const [red = 0, green = 0, blue = 0] = context.getImageData(x, y, 1, 1).data
  return hitIdByColor.get(red + (green << 8) + (blue << 16)) ?? null
}

function handlePointerMove(event: PointerEvent) {
  hoveredGridId.value = gridIdAtPointer(event)
  if (!root.value) return
  const rect = root.value.getBoundingClientRect()
  tooltipX.value = Math.min(rect.width - 210, Math.max(8, event.clientX - rect.left + 12))
  tooltipY.value = Math.min(rect.height - 120, Math.max(8, event.clientY - rect.top + 12))
}

function handleClick(event: PointerEvent) {
  const gridId = gridIdAtPointer(event)
  if (gridId) emit('select-grid', gridId)
}

watch(
  () => [props.cells, props.geometry, props.selectedGridId, props.focusGridId, props.zoom],
  () => void nextTick(scheduleDraw),
)

onMounted(() => {
  resizeObserver = new ResizeObserver(scheduleDraw)
  if (root.value) resizeObserver.observe(root.value)
  scheduleDraw()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.cancelAnimationFrame(drawFrame)
})
</script>

<template>
  <div
    ref="root"
    class="geojson-grid-renderer"
    role="group"
    :aria-label="ariaLabel"
    @pointermove="handlePointerMove"
    @pointerleave="hoveredGridId = null"
    @click="handleClick"
  >
    <canvas ref="visibleCanvas"></canvas>

    <span
      v-for="label in labels"
      :key="label.id"
      class="geojson-grid-renderer__label"
      :style="{ left: `${label.xPercent}%`, top: `${label.yPercent}%` }"
    >
      {{ label.label }}
    </span>

    <div
      v-if="hoveredCell"
      class="geojson-grid-renderer__tooltip"
      :style="{ left: `${tooltipX}px`, top: `${tooltipY}px` }"
    >
      <strong>{{ hoveredCell.title }}</strong>
      <span v-for="item in hoveredCell.tooltip" :key="item.id">
        {{ item.label }}：{{ item.value }}{{ item.unit ?? '' }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.geojson-grid-renderer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background:
    radial-gradient(circle at 30% 30%, rgba(233, 220, 157, 0.18), transparent 31%),
    linear-gradient(145deg, #eef5f1, #e7f0ec);
  cursor: crosshair;
}

.geojson-grid-renderer canvas {
  position: absolute;
  inset: 0;
}

.geojson-grid-renderer__label {
  position: absolute;
  z-index: 2;
  padding: 2px 5px;
  border-radius: 3px;
  color: #214b47;
  background: rgba(255, 255, 255, 0.76);
  font-size: 8px;
  font-weight: 700;
  pointer-events: none;
  transform: translate(-50%, -50%);
}

.geojson-grid-renderer__tooltip {
  position: absolute;
  z-index: 4;
  display: grid;
  width: min(205px, calc(100% - 16px));
  gap: 3px;
  padding: 9px 10px;
  border: 1px solid rgba(7, 63, 58, 0.16);
  border-radius: 7px;
  color: #eaf5f1;
  background: rgba(10, 52, 48, 0.92);
  box-shadow: 0 7px 20px rgba(7, 45, 41, 0.2);
  font-size: 9px;
  pointer-events: none;
}

.geojson-grid-renderer__tooltip strong {
  margin-bottom: 2px;
  color: white;
  font-family: var(--font-family-numeric);
  font-size: 10px;
}

@media (max-width: 680px) {
  .geojson-grid-renderer__label {
    display: none;
  }
}
</style>
