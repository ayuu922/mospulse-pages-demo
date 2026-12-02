<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { dataAdapter } from '@/adapters'
import LayerPanel from '@/components/map/LayerPanel.vue'
import MapStatus from '@/components/map/MapStatus.vue'
import MapGisWebClientSceneRuntime from '@/components/risk-scene/MapGisWebClientSceneRuntime.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import {
  MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS,
  mapGisWebClientSceneLayerGroups,
  resolveSceneRiskMode,
  resolveMapGisWebClientSceneLayerGroups,
  type SceneRiskMode,
} from '@/config/mapGisWebClientScene'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'
import {
  createFormalSceneGridCollection,
  type MapGisRuntimeGridCollection,
} from '@/map/mapGisRiskRuntimeModel'
import type {
  ScenePreparationState,
  SceneRuntimeFailure,
} from '@/map/mapGisWebClientSceneRuntime'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { QuarterId, QuarterOptionVM, RegionId } from '@/types/viewModels/common'
import type { RiskScenePageVM, SceneGridVM, SceneQueryVM } from '@/types/viewModels/riskScene'
import { createMapStatus } from '@/utils/mapViewModel'

const EMPTY_GRID_COLLECTION: MapGisRuntimeGridCollection = { type: 'FeatureCollection', features: [] }

const spatialContext = useSpatialContextStore()
const { selectedRegionId, selectedQuarterId, selectedGridId, layerVisibility } = storeToRefs(spatialContext)
spatialContext.registerLayerGroups(mapGisWebClientSceneLayerGroups)
const currentPeriod = computed<QuarterOptionVM>(() => spatialContext.quarterOptions.find(
  (option) => option.id === selectedQuarterId.value,
) ?? { id: '2025-Q3', label: '2025 Q3', year: 2025, quarter: 3, forecast: false })

const { data: page, status, message, source, execute } = useAdapterResource<SceneQueryVM, RiskScenePageVM>(
  (query) => dataAdapter.loadRiskScene(query),
)
const regionModel = computed<RegionId>({
  get: () => selectedRegionId.value,
  set: (value) => spatialContext.setRegionId(value),
})
const quarterModel = computed<QuarterId>({
  get: () => selectedQuarterId.value,
  set: (value) => spatialContext.setQuarterId(value),
})
const gridCollection = computed(() => page.value ? createFormalSceneGridCollection(page.value) : EMPTY_GRID_COLLECTION)
const districtBoundaries = computed(() => page.value?.districtBoundaries ?? { type: 'FeatureCollection' as const, features: [] })
const switching = ref(false)
const riskMode = computed(() => resolveSceneRiskMode(layerVisibility.value))
const sceneLayerGroups = computed(() => resolveMapGisWebClientSceneLayerGroups(layerVisibility.value).map((group) => ({
  ...group,
  layers: group.layers.filter((layer) => layer.id === MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts),
})))
const districtVisible = computed(() => layerVisibility.value['risk:districts'] ?? true)
const nextRiskMode = computed<SceneRiskMode>(() => riskMode.value === 'columns' ? 'grid' : 'columns')
const preparationState = ref<ScenePreparationState>('idle')
const preparationWarning = ref(false)
const preparing = computed(() => preparationState.value === 'preparing')
const modeBusy = computed(() => preparing.value || switching.value)
const riskModeToggleLabel = computed(() => switching.value
  ? '正在切换…'
  : nextRiskMode.value === 'grid' ? '切换到二维风险网格' : '切换到三维风险柱体')
const runtimeFailure = ref<SceneRuntimeFailure | null>(null)
const runtimeRetryToken = ref(0)
const sceneModeButtonLabel = computed(() => modeBusy.value
  ? preparing.value ? '正在准备三维风险可视化…' : '正在切换…'
  : riskModeToggleLabel.value)
const runtimeFailureSummary = computed(() => runtimeFailure.value?.message.split('\n')[0]?.slice(0, 180) ?? '')
const selectedGrid = computed(() => page.value?.grids.find((grid) => grid.gridId === selectedGridId.value) ?? null)
const sceneStatus = computed(() => createMapStatus(status.value, message.value, source.value))

async function loadScenePage() {
  const result = await execute({
    year: currentPeriod.value.year,
    quarter: currentPeriod.value.quarter,
    regionId: selectedRegionId.value,
    gridId: selectedGridId.value ?? undefined,
  })
  if (!result) return
  if (selectedGridId.value && !result.grids.some((grid: SceneGridVM) => grid.gridId === selectedGridId.value)) {
    spatialContext.selectGrid(null)
  }
}

function selectGrid(gridId: string) {
  spatialContext.selectGrid(gridId)
}

function toggleLayer(payload: { layerId: string; visible: boolean }) {
  if (payload.layerId === MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts) {
    if (riskMode.value === 'columns') return
    spatialContext.setLayerVisibility(payload.layerId, payload.visible)
  }
}

async function requestSceneRiskMode(nextMode: SceneRiskMode) {
  if (modeBusy.value || riskMode.value === nextMode) return

  switching.value = true
  await nextTick()
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
      return
    }
    resolve()
  })

  try {
    if (riskMode.value !== nextMode) {
      spatialContext.setLayerVisibility(MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns, nextMode === 'columns')
      await nextTick()
    }
  } finally {
    switching.value = false
  }
}

function handleRuntimeError(failure: SceneRuntimeFailure) {
  runtimeFailure.value = failure
  preparationState.value = 'failed'
  switching.value = false
}

function handlePreparationState(state: ScenePreparationState, elapsedMs?: number) {
  preparationState.value = state
  preparationWarning.value = state === 'ready' && (elapsedMs ?? 0) > 20_000
  if (state === 'failed') switching.value = false
}

function retryRuntime() {
  runtimeRetryToken.value += 1
}

function spatialRoute(path: string) {
  return buildSpatialRoute(path, spatialContextFromStore(spatialContext))
}

watch([selectedRegionId, selectedQuarterId], () => void loadScenePage(), { immediate: true })
</script>

<template>
  <div class="risk-scene-webclient-page">
    <header class="scene-header">
      <h1>三维风险可视化</h1>
    </header>

    <p v-if="preparationWarning" class="scene-preparation-warning" data-scene-preparation-warning role="status">
      三维风险可视化准备超过 20 秒，当前仍可继续使用。
    </p>

    <div class="scene-layout">
      <div class="scene-map-column" data-scene-map-column>
        <div class="scene-toolbar-row scene-toolbar-row--map-column" aria-label="三维风险筛选条件">
          <div class="scene-toolbar scene-toolbar--map-column">
            <div class="scene-filters">
              <label>
                <span>行政区域</span>
                <select v-model="regionModel" aria-label="选择行政区域">
                  <option v-for="region in spatialContext.regionOptions" :key="region.id" :value="region.id">{{ region.label }}</option>
                </select>
              </label>
              <label>
                <span>季度</span>
                <select v-model="quarterModel" aria-label="选择季度">
                  <option v-for="quarter in spatialContext.quarterOptions" :key="quarter.id" :value="quarter.id">{{ quarter.label }}</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <section class="scene-map-shell" aria-label="三维风险可视化地图">
        <LayerPanel
          class="scene-layer-panel"
          :groups="sceneLayerGroups"
          initial-collapsed
          @toggle-layer="toggleLayer"
        />
        <button
          type="button"
          class="scene-risk-mode-toggle"
          data-scene-risk-mode-toggle
          :disabled="modeBusy"
          :aria-busy="modeBusy"
          @click="requestSceneRiskMode(nextRiskMode)"
        >
          {{ sceneModeButtonLabel }}
        </button>
        <MapGisWebClientSceneRuntime
          :grid-collection="gridCollection"
          :district-boundaries="districtBoundaries"
          :selected-grid-id="selectedGridId"
          :risk-mode="riskMode"
          :district-visible="districtVisible"
          :retry-token="runtimeRetryToken"
          aria-label="三维风险可视化"
          @select-grid="selectGrid"
          @runtime-ready="runtimeFailure = null"
          @runtime-error="handleRuntimeError"
          @preparation-change="handlePreparationState"
          @switching-change="switching = $event"
        />
        <section v-if="runtimeFailure" class="scene-runtime-error" data-scene-runtime-error-state role="alert">
          <strong>三维地图暂不可用</strong>
          <p>{{ runtimeFailureSummary }}</p>
          <div class="scene-runtime-error__actions">
            <button type="button" data-scene-retry @click="retryRuntime">重试</button>
            <RouterLink data-scene-error-return :to="spatialRoute('/risk')">返回二维风险页面</RouterLink>
          </div>
        </section>
        <MapStatus
          v-if="status !== 'ready'"
          class="scene-page-status"
          :status="sceneStatus"
          :overlay="true"
          :blocking="false"
          @retry="loadScenePage"
        />
        </section>
      </div>

      <aside class="scene-detail" aria-label="风险网格详情">
        <h2>选中网格详情</h2>
        <template v-if="selectedGrid">
          <dl>
            <div><dt>网格编号</dt><dd data-selected-grid-id>{{ selectedGrid.gridId }}</dd></div>
            <div><dt>行政区</dt><dd>{{ selectedGrid.districtName }}</dd></div>
            <div><dt>时间</dt><dd>{{ currentPeriod.year }} Q{{ currentPeriod.quarter }}</dd></div>
            <div><dt>风险值</dt><dd>{{ selectedGrid.riskValue.toFixed(3) }}</dd></div>
            <div><dt>风险等级</dt><dd>等级 {{ selectedGrid.riskLevel }}</dd></div>
          </dl>
        </template>
        <p v-else class="detail-empty">点击风险柱体或网格查看属性</p>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.risk-scene-webclient-page{min-width:0}.scene-header h1{margin:0;color:var(--color-text-primary);font-size:clamp(25px,2vw,32px);line-height:1.2}.scene-toolbar-row{display:flex;align-self:stretch;width:100%;box-sizing:border-box;justify-content:flex-start;gap:12px;margin:16px 0 10px}.scene-filters{display:flex;align-items:center;justify-content:center;gap:24px}.scene-filters label{display:flex;align-items:center;gap:8px;color:var(--color-text-secondary);font-size:13px;white-space:nowrap}.scene-filters select{min-width:130px;height:36px;padding:0 8px;border:1px solid var(--color-border-light);border-radius:6px;background:#fff;color:var(--color-text-primary)}.scene-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:12px;min-height:calc(100vh - 260px)}.scene-map-shell{position:relative;min-width:0;min-height:560px;overflow:hidden;border-radius:8px}.scene-map-shell>:deep(.mapgis-webclient-scene-runtime){height:100%;min-height:560px}.scene-page-status{position:absolute;inset:12px;z-index:4}.scene-detail{align-self:start;padding:16px;border:1px solid var(--color-border-light);border-radius:8px;background:#fff}.scene-detail h2{margin:0;color:var(--color-text-primary);font-size:16px}.scene-detail dl{margin:14px 0 0}.scene-detail dl>div{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px dashed var(--color-border-light);font-size:12px}.scene-detail dt{color:var(--color-text-secondary)}.scene-detail dd{margin:0;color:var(--color-text-primary);font-weight:600;text-align:right}.detail-empty{min-height:140px;display:grid;place-items:center;color:var(--color-text-secondary);font-size:12px;line-height:1.5;text-align:center}@media(max-width:900px){.scene-toolbar-row{width:100%}.scene-filters{width:auto;max-width:100%;flex-wrap:wrap;justify-content:center}.scene-layout{grid-template-columns:minmax(0,1fr)}.scene-detail{order:-1}.scene-map-shell{min-height:520px}.scene-map-shell>:deep(.mapgis-webclient-scene-runtime){min-height:520px}}
 .scene-layer-panel{position:absolute;top:12px;left:12px;z-index:3}.scene-risk-mode-toggle{position:absolute;top:12px;right:20px;z-index:3;padding:7px 10px;border:1px solid #b9d8cf;border-radius:6px;color:var(--color-primary-dark);background:rgba(255,255,255,.94);font-size:12px;font-weight:700;cursor:pointer}.scene-risk-mode-toggle:disabled{cursor:wait;opacity:.65}.scene-layout{height:max(560px,calc(100vh - 260px));min-height:0}.scene-map-shell{height:100%;min-height:0}.scene-map-shell>:deep(.mapgis-webclient-scene-runtime){height:100%;min-height:0}.scene-runtime-error{position:absolute;inset:24px;z-index:5;display:grid;align-content:center;justify-items:center;gap:10px;padding:24px;border:1px solid #efc8c8;border-radius:8px;color:#6f2424;background:rgba(255,248,248,.96);text-align:center}.scene-runtime-error p{max-width:420px;margin:0;font-size:12px}.scene-runtime-error__actions{display:flex;align-items:center;gap:8px}.scene-runtime-error__actions button,.scene-runtime-error__actions a{padding:7px 10px;border:1px solid #d6a2a2;border-radius:6px;color:#6f2424;background:#fff;font-size:12px;text-decoration:none;cursor:pointer}
.scene-preparation-warning{margin:8px 0;padding:8px 10px;border:1px solid #e6c982;border-radius:6px;color:#6f5313;background:#fffaf0;font-size:12px}
.scene-toolbar{display:flex;width:100%;align-items:center;justify-content:center;gap:24px}.scene-toolbar--map-column{width:max-content;max-width:100%;margin-inline:auto}.scene-layout{min-height:calc(100vh - 220px);height:max(560px,calc(100vh - 220px))}@media(max-width:900px){.scene-toolbar{max-width:100%;gap:10px}}
.scene-map-column{display:grid;min-width:0;min-height:0;height:100%;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.scene-map-column .scene-toolbar-row,.scene-map-column .scene-map-shell{grid-column:1}.scene-map-column .scene-map-shell{height:auto}
</style>
