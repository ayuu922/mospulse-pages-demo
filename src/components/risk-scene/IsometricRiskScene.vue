<script setup lang="ts">
import { computed } from 'vue'
import { riskLevelPresentation, scenePoiPresentation } from '@/config/mapPresentation'
import type { RiskLevelVM } from '@/types/viewModels/map'
import type {
  LegacySceneGridVM as SceneGridVM,
  LegacySceneLayerStateVM as SceneLayerStateVM,
  LegacyScenePlaceLabelVM as ScenePlaceLabelVM,
  LegacyScenePoiVM as ScenePoiVM,
  LegacySceneThemeVM as SceneThemeVM,
  LegacySceneViewModeVM as SceneViewModeVM,
} from '@/types/viewModels/riskSceneLegacy'

interface ProjectedPoint {
  x: number
  y: number
}

interface PillarGeometry {
  base: string
  top: string
  left: string
  right: string
  labelX: number
  labelY: number
  height: number
}

const props = defineProps<{
  grids: SceneGridVM[]
  pois: ScenePoiVM[]
  labels: ScenePlaceLabelVM[]
  selectedGridId: string | null
  theme: SceneThemeVM
  viewMode: SceneViewModeVM
  controls: SceneLayerStateVM
  region: string
  quarter: string
}>()

const emit = defineEmits<{
  'select-grid': [grid: SceneGridVM]
}>()

const halfWidth = 34
const halfHeight = 17
const stepX = 42
const stepY = 26
const originX = 520
const originY = 142

const orderedGrids = computed(() =>
  [...props.grids].sort((first, second) => {
    const firstDepth = first.row + first.column
    const secondDepth = second.row + second.column
    return firstDepth === secondDepth ? first.row - second.row : firstDepth - secondDepth
  }),
)

const legendItems = computed(() =>
  ([1, 2, 3, 4] as RiskLevelVM[]).map((level) => ({
    level,
    label:
      props.theme === 'risk-level'
        ? riskLevelPresentation[level].label
        : riskLevelPresentation[level].rmaxLegendLabel,
    color: getGridColor({ riskLevel: level, rmax: [1.25, 2.1, 3, 4.2][level - 1] ?? 1.25 }),
  })),
)

function project(row: number, column: number): ProjectedPoint {
  return {
    x: originX + (column - row) * stepX,
    y: originY + (column + row) * stepY,
  }
}

function createDiamond(point: ProjectedPoint, lift = 0) {
  const top = `${point.x},${point.y - lift}`
  const right = `${point.x + halfWidth},${point.y + halfHeight - lift}`
  const bottom = `${point.x},${point.y + halfHeight * 2 - lift}`
  const left = `${point.x - halfWidth},${point.y + halfHeight - lift}`
  return { top, right, bottom, left, points: `${top} ${right} ${bottom} ${left}` }
}

function getPillarHeight(grid: SceneGridVM) {
  if (props.viewMode === '2d') return 0
  const baseHeight =
    props.theme === 'risk-level'
      ? riskLevelPresentation[grid.riskLevel].pillarHeight
      : 18 + ((grid.rmax - 0.72) / (4.88 - 0.72)) * 112
  return Math.round(baseHeight * props.controls.heightMultiplier)
}

function getGeometry(grid: SceneGridVM): PillarGeometry {
  const point = project(grid.row, grid.column)
  const height = getPillarHeight(grid)
  const base = createDiamond(point)
  const top = createDiamond(point, height)

  return {
    base: base.points,
    top: top.points,
    left: `${top.left} ${top.bottom} ${base.bottom} ${base.left}`,
    right: `${top.right} ${top.bottom} ${base.bottom} ${base.right}`,
    labelX: point.x,
    labelY: point.y - height - 8,
    height,
  }
}

function getGridColor(grid: Pick<SceneGridVM, 'riskLevel' | 'rmax'>) {
  if (props.theme === 'risk-level') return riskLevelPresentation[grid.riskLevel].color
  const normalized = Math.min(1, Math.max(0, (grid.rmax - 0.72) / (4.88 - 0.72)))
  const hue = Math.round(164 - normalized * 158)
  return `hsl(${hue} 68% 57%)`
}

function getPoiPoint(poi: ScenePoiVM) {
  const point = project(poi.row + 0.22, poi.column + 0.48)
  return { x: point.x, y: point.y - 14 }
}

function getLabelPoint(label: ScenePlaceLabelVM) {
  const point = project(label.row + 0.15, label.column + 0.15)
  return { x: point.x, y: point.y + 7 }
}
</script>

<template>
  <section class="risk-scene surface-card">
    <div class="scene-heading">
      <div>
        <span>3D DIGITAL TWIN</span>
        <h2>{{ props.region }} · {{ props.quarter }} 风险空间</h2>
      </div>
      <div class="scene-heading__meta">
        <em>{{ props.viewMode === '3d' ? '2.5D 等距场景' : '二维俯视模式' }}</em>
        <strong><i></i>演示场景</strong>
      </div>
    </div>

    <div class="scene-viewport" :class="{ 'is-flat': props.viewMode === '2d' }">
      <svg
        class="scene-canvas"
        viewBox="0 0 1100 650"
        role="img"
        :aria-label="`${props.region}${props.quarter}蚊媒风险演示场景`"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="scene-water" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#eaf8f5" />
            <stop offset="1" stop-color="#cce7e1" />
          </linearGradient>
          <linearGradient id="scene-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#dcefea" stop-opacity="0.82" />
            <stop offset="1" stop-color="#b8dbd2" stop-opacity="0.76" />
          </linearGradient>
          <filter id="pillar-shadow" x="-30%" y="-30%" width="160%" height="180%">
            <feDropShadow dx="7" dy="9" stdDeviation="5" flood-color="#164c46" flood-opacity="0.2" />
          </filter>
          <filter id="selected-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="#fffdf6" flood-opacity="0.95" />
          </filter>
          <pattern id="micro-grid" width="34" height="34" patternUnits="userSpaceOnUse">
            <path d="M 34 0 L 0 0 0 34" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.18" />
          </pattern>
        </defs>

        <rect width="1100" height="650" rx="18" fill="url(#scene-water)" />
        <circle cx="875" cy="92" r="190" fill="#ffffff" opacity="0.12" />
        <circle cx="185" cy="585" r="230" fill="#14796d" opacity="0.06" />

        <g class="city-silhouette" aria-hidden="true">
          <path d="M78 225V175h40v50h16v-91h34v91h20v-56h46v56h28v-112h37v112h36v-72h55v72" />
          <path d="M760 218v-55h35v55h22v-92h39v92h18v-128h34v128h28v-68h53v68h31" />
          <path d="M688 210h33l12-118 12 118h34" />
        </g>

        <g
          class="scene-world"
          :class="{ 'is-rotating': props.controls.autoRotate && props.viewMode === '3d' }"
        >
          <polygon
            points="474,105 965,409 584,628 83,318"
            fill="url(#scene-floor)"
            stroke="#f7fffd"
            stroke-width="2"
            stroke-opacity="0.8"
          />
          <polygon points="474,105 965,409 584,628 83,318" fill="url(#micro-grid)" />

          <path
            class="scene-river"
            d="M89 411 C252 348 346 379 472 340 C615 295 721 352 953 278"
          />
          <path class="district-boundary" d="M188 289 L586 534 M354 180 L754 496 M737 275 L341 506" />

          <g class="grid-foundation" aria-hidden="true">
            <polygon
              v-for="grid in orderedGrids"
              :key="`base-${grid.id}`"
              :points="getGeometry(grid).base"
            />
          </g>

          <g v-if="props.controls.showPillars" class="risk-pillars">
            <g
              v-for="grid in orderedGrids"
              :key="grid.id"
              class="risk-pillar"
              :class="{
                'is-selected': grid.id === props.selectedGridId,
                'is-flat-pillar': props.viewMode === '2d',
              }"
              role="button"
              tabindex="0"
              :aria-label="`${grid.id}，Rmax ${grid.rmax.toFixed(2)}，${riskLevelPresentation[grid.riskLevel].label}`"
              @click="emit('select-grid', grid)"
              @keydown.enter="emit('select-grid', grid)"
              @keydown.space.prevent="emit('select-grid', grid)"
            >
              <title>{{ grid.id }} · Rmax {{ grid.rmax.toFixed(2) }} · {{ grid.hotspotStatus }}</title>
              <polygon
                v-if="getGeometry(grid).height > 0"
                class="pillar-side pillar-side--left"
                :points="getGeometry(grid).left"
                :fill="getGridColor(grid)"
              />
              <polygon
                v-if="getGeometry(grid).height > 0"
                class="pillar-side pillar-side--right"
                :points="getGeometry(grid).right"
                :fill="getGridColor(grid)"
              />
              <polygon
                class="pillar-top"
                :points="getGeometry(grid).top"
                :fill="getGridColor(grid)"
              />
              <text
                v-if="grid.id === props.selectedGridId"
                class="selected-value"
                :x="getGeometry(grid).labelX"
                :y="getGeometry(grid).labelY"
                text-anchor="middle"
              >
                {{ grid.rmax.toFixed(2) }}
              </text>
            </g>
          </g>

          <g v-if="props.controls.showLabels" class="place-labels" aria-label="行政区和街道标注">
            <g v-for="label in props.labels" :key="label.id">
              <rect
                :x="getLabelPoint(label).x - 35"
                :y="getLabelPoint(label).y - 11"
                width="70"
                height="19"
                rx="9.5"
              />
              <text :x="getLabelPoint(label).x" :y="getLabelPoint(label).y + 2" text-anchor="middle">
                {{ label.name }}
              </text>
            </g>
          </g>

          <g v-if="props.controls.showPois" class="poi-markers" aria-label="重点 POI">
            <g v-for="poi in props.pois" :key="poi.id" :transform="`translate(${getPoiPoint(poi).x} ${getPoiPoint(poi).y})`">
              <line y1="9" y2="22" />
              <circle r="11" :fill="scenePoiPresentation[poi.type].color" />
              <circle r="8" fill="#fffefa" opacity="0.9" />
              <text y="3" text-anchor="middle" :fill="scenePoiPresentation[poi.type].color">
                {{ scenePoiPresentation[poi.type].marker }}
              </text>
              <title>{{ poi.label }}</title>
            </g>
          </g>
        </g>
      </svg>

      <div class="scene-demo-tag">前端演示 · 未接入 MapGIS 场景服务</div>

      <div class="scene-orientation" aria-hidden="true">
        <span>北</span>
        <i></i>
      </div>

      <div class="scene-legend" aria-label="风险等级图例">
        <strong>{{ props.theme === 'risk-level' ? '风险等级' : 'Rmax 分段' }}</strong>
        <span v-for="item in legendItems" :key="item.level">
          <i :style="{ background: item.color }"></i>{{ item.label }}
        </span>
      </div>

      <div class="scene-tip">
        <strong>交互提示</strong>
        <span>点击风险柱查看网格详情；筛选、图层和高度调整会即时联动。</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.risk-scene { display: flex; min-width: 0; min-height: 0; flex-direction: column; padding: 12px; overflow: hidden; border-radius: var(--radius-md); }
.scene-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 1px 3px 10px; }
.scene-heading > div:first-child { min-width: 0; }
.scene-heading span { color: var(--color-primary); font-size: 8px; font-weight: 800; letter-spacing: 0.16em; }
.scene-heading h2 { margin-top: 2px; overflow: hidden; color: var(--color-text-primary); font-size: 15px; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
.scene-heading__meta { display: flex; flex: 0 0 auto; align-items: center; gap: 7px; }
.scene-heading__meta em,
.scene-heading__meta strong { padding: 4px 7px; border-radius: 999px; font-size: 8px; font-style: normal; white-space: nowrap; }
.scene-heading__meta em { color: var(--color-text-secondary); background: #f1f5f3; }
.scene-heading__meta strong { display: inline-flex; align-items: center; gap: 5px; color: var(--color-primary-dark); background: var(--color-primary-pale); }
.scene-heading__meta i { width: 5px; height: 5px; border-radius: 50%; background: var(--color-primary); }

.scene-viewport { position: relative; min-width: 0; min-height: 0; flex: 1; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.8); border-radius: 12px; background: #c5e2da; isolation: isolate; }
.scene-viewport::after { position: absolute; inset: 0; z-index: 4; border: 1px solid rgba(8, 92, 82, 0.08); border-radius: inherit; box-shadow: inset 0 0 80px rgba(26, 93, 84, 0.08); content: ''; pointer-events: none; }
.scene-canvas { display: block; width: 100%; height: 100%; }

.city-silhouette { fill: none; stroke: #137c70; stroke-linejoin: round; stroke-width: 1.4; opacity: 0.12; }
.scene-world { transform-box: view-box; transform-origin: 52% 54%; transition: transform 260ms ease; }
.scene-world.is-rotating { animation: scene-orbit 9s ease-in-out infinite; }
@keyframes scene-orbit {
  0%, 100% { transform: translateX(-4px) rotate(-0.9deg); }
  50% { transform: translateX(4px) rotate(0.9deg); }
}

.scene-river { fill: none; stroke: rgba(239, 253, 250, 0.72); stroke-linecap: round; stroke-width: 22; }
.district-boundary { fill: none; stroke: rgba(255, 255, 255, 0.34); stroke-dasharray: 6 5; stroke-width: 1.4; }
.grid-foundation polygon { fill: rgba(237, 250, 247, 0.13); stroke: rgba(255, 255, 255, 0.28); stroke-width: 0.8; }

.risk-pillar { cursor: pointer; filter: url(#pillar-shadow); outline: none; }
.risk-pillar .pillar-side--left { opacity: 0.68; }
.risk-pillar .pillar-side--right { opacity: 0.82; }
.risk-pillar .pillar-top { stroke: rgba(255, 255, 255, 0.7); stroke-width: 1; transition: filter 180ms ease, opacity 180ms ease; }
.risk-pillar:hover .pillar-top,
.risk-pillar:focus-visible .pillar-top { filter: brightness(1.12); stroke: #ffffff; stroke-width: 2; }
.risk-pillar.is-selected { filter: url(#selected-glow); }
.risk-pillar.is-selected .pillar-top { stroke: #ffffff; stroke-width: 3; }
.risk-pillar.is-selected .pillar-side { stroke: rgba(255, 255, 255, 0.9); stroke-width: 1.3; }
.risk-pillar.is-flat-pillar { filter: none; }
.selected-value { fill: #174b45; paint-order: stroke; stroke: rgba(255, 254, 250, 0.95); stroke-width: 5px; stroke-linejoin: round; font-family: var(--font-family-numeric); font-size: 13px; font-weight: 800; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; pointer-events: none; }

.place-labels { pointer-events: none; }
.place-labels rect { fill: rgba(255, 254, 250, 0.88); stroke: rgba(8, 127, 114, 0.2); }
.place-labels text { fill: #245c55; font-size: 9px; font-weight: 600; }
.poi-markers { pointer-events: none; }
.poi-markers line { stroke: rgba(42, 87, 81, 0.48); stroke-width: 1.2; }
.poi-markers > g { filter: drop-shadow(0 3px 4px rgba(29, 74, 68, 0.2)); }
.poi-markers text { font-size: 8px; font-weight: 800; }

.scene-demo-tag { position: absolute; top: 14px; left: 14px; z-index: 5; padding: 6px 9px; border: 1px solid rgba(255, 255, 255, 0.7); border-radius: var(--radius-sm); color: #28645c; background: rgba(255, 254, 250, 0.82); backdrop-filter: blur(6px); font-size: 9px; }
.scene-orientation { position: absolute; top: 15px; right: 15px; z-index: 5; display: grid; width: 34px; height: 34px; place-items: center; border: 1px solid rgba(255, 255, 255, 0.72); border-radius: 50%; color: var(--color-primary-dark); background: rgba(255, 254, 250, 0.78); font-family: var(--font-family-numeric); font-size: 8px; font-weight: 700; }
.scene-orientation i { position: absolute; bottom: 5px; width: 1px; height: 10px; background: var(--color-primary); transform: rotate(20deg); transform-origin: center top; }
.scene-orientation i::before { position: absolute; top: -3px; left: -3px; border-right: 3px solid transparent; border-bottom: 5px solid var(--color-primary); border-left: 3px solid transparent; content: ''; }

.scene-legend { position: absolute; bottom: 14px; left: 14px; z-index: 5; display: flex; align-items: center; flex-wrap: wrap; gap: 7px 10px; max-width: calc(100% - 300px); padding: 7px 10px; border: 1px solid rgba(255, 255, 255, 0.72); border-radius: var(--radius-sm); color: #315f59; background: rgba(255, 254, 250, 0.86); backdrop-filter: blur(6px); font-size: 8px; }
.scene-legend strong { color: var(--color-text-primary); font-size: 9px; }
.scene-legend span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.scene-legend i { width: 8px; height: 8px; border-radius: 2px; }
.scene-tip { position: absolute; right: 14px; bottom: 14px; z-index: 5; display: grid; width: 244px; padding: 8px 10px; border: 1px solid rgba(255, 255, 255, 0.72); border-radius: var(--radius-sm); color: #47716b; background: rgba(235, 248, 244, 0.86); backdrop-filter: blur(6px); font-size: 8px; }
.scene-tip strong { color: var(--color-primary-dark); font-size: 9px; }
.scene-tip span { margin-top: 2px; }

@media (max-width: 1250px) {
  .scene-tip { display: none; }
  .scene-legend { max-width: calc(100% - 28px); }
}

@media (max-width: 680px) {
  .risk-scene { padding: 8px; }
  .scene-heading__meta em { display: none; }
  .scene-demo-tag { top: 9px; left: 9px; }
  .scene-orientation { top: 9px; right: 9px; }
  .scene-legend { right: 9px; bottom: 9px; left: 9px; gap: 5px 8px; }
  .scene-legend strong { flex: 1 0 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .scene-world.is-rotating { animation: none; }
}
</style>
