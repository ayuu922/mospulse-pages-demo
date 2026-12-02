<script setup lang="ts">
/**
 * 正式二三维风险场景组合页。页面只消费RiskScenePageVM并维护展示状态，M2/M3/M5事实
 * 均由processed Scene数据层提供；筛选加载期间以空source替换旧属性，Map实例保持不变。
 */
import { computed, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { FullScreen, Monitor, RefreshRight } from '@element-plus/icons-vue'
import { dataAdapter } from '@/adapters'
import MapStatus from '@/components/map/MapStatus.vue'
import MapGisRiskSceneRuntime from '@/components/risk-scene/MapGisRiskSceneRuntime.vue'
import SceneControlPanel from '@/components/risk-scene/SceneControlPanel.vue'
import SceneGridDetail from '@/components/risk-scene/SceneGridDetail.vue'
import SceneSummaryStrip from '@/components/risk-scene/SceneSummaryStrip.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'
import {
  createFormalSceneGridCollection,
  type MapGisRuntimeGridCollection,
} from '@/map/mapGisRiskRuntimeModel'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { QuarterId, QuarterOptionVM, RegionId } from '@/types/viewModels/common'
import type {
  RiskScenePageVM,
  SceneDistrictBoundaryCollectionVM,
  SceneLayerVisibilityVM,
  ScenePresentationModeVM,
  SceneGridVM,
  SceneQueryVM,
} from '@/types/viewModels/riskScene'
import { createMapStatus } from '@/utils/mapViewModel'

const EMPTY_GRID_COLLECTION: MapGisRuntimeGridCollection = { type: 'FeatureCollection', features: [] }
const EMPTY_BOUNDARIES: SceneDistrictBoundaryCollectionVM = { type: 'FeatureCollection', features: [] }
const EMPTY_SUMMARY = { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 }

const spatialContext = useSpatialContextStore()
const { selectedRegionId, selectedQuarterId, selectedGridId } = storeToRefs(spatialContext)
const currentPeriod = computed<QuarterOptionVM>(() => spatialContext.quarterOptions.find(
  (option) => option.id === selectedQuarterId.value,
) ?? { id: '2025-Q3', label: '2025 Q3', year: 2025, quarter: 3, forecast: false })
const presentationMode = ref<ScenePresentationModeVM>('risk-level')
const viewMode = ref<'2d' | '2.5d'>('2.5d')
const heightMultiplier = ref(1)
const runtime = ref<InstanceType<typeof MapGisRiskSceneRuntime> | null>(null)
const layerState = reactive<SceneLayerVisibilityVM>({
  grids: true,
  hotspots: true,
  districts: true,
  pois: true,
  poiTypes: { school: true, hospital: true, market: true },
})
const themeOptions: Array<{ value: ScenePresentationModeVM; label: string }> = [
  { value: 'risk-level', label: '风险等级' },
  { value: 'rmax', label: 'Rmax' },
  { value: 'hotspot', label: '正式热点' },
]

const { data: page, status, message, source, execute } = useAdapterResource<SceneQueryVM, RiskScenePageVM>(
  (query) => dataAdapter.loadRiskScene(query),
)
const regionModel = computed<RegionId>({ get: () => selectedRegionId.value, set: (value) => spatialContext.setRegionId(value) })
const quarterModel = computed<QuarterId>({ get: () => selectedQuarterId.value, set: (value) => spatialContext.setQuarterId(value) })
const gridCollection = computed(() => page.value ? createFormalSceneGridCollection(page.value) : EMPTY_GRID_COLLECTION)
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

function selectGrid(gridId: string) { spatialContext.selectGrid(gridId) }
function updateControls(next: SceneLayerVisibilityVM) { Object.assign(layerState, next) }
function resetView() { runtime.value?.resetView() }

function spatialRoute(path: string) {
  return buildSpatialRoute(path, spatialContextFromStore(spatialContext))
}

watch([selectedRegionId, selectedQuarterId], () => void loadScenePage(), { immediate: true })
</script>

<template>
  <div class="risk-scene-page">
    <header class="page-header">
      <div class="page-header__title">
        <p>MAPGIS RISK SCENE</p>
        <h1>城市蚊媒二三维风险场景</h1>
        <span>以同一正式网格数据联动风险、空间热点与重点场所</span>
      </div>
      <div class="scene-filters">
        <el-select v-model="regionModel" aria-label="选择行政区域" class="region-select">
          <el-option v-for="region in spatialContext.regionOptions" :key="region.id" :label="region.label" :value="region.id" />
        </el-select>
        <el-select v-model="quarterModel" aria-label="选择季度" class="quarter-select">
          <el-option v-for="quarter in spatialContext.quarterOptions" :key="quarter.id" :label="quarter.forecast ? `${quarter.label} 展望` : quarter.label" :value="quarter.id" />
        </el-select>
        <el-select v-model="presentationMode" aria-label="选择场景主题" class="theme-select">
          <el-option v-for="option in themeOptions" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
        <el-button-group class="view-mode-switch" aria-label="二维三维视图切换">
          <el-button :type="viewMode === '2d' ? 'primary' : 'default'" @click="viewMode = '2d'"><el-icon><Monitor /></el-icon>二维风险图</el-button>
          <el-button :type="viewMode === '2.5d' ? 'primary' : 'default'" @click="viewMode = '2.5d'"><el-icon><FullScreen /></el-icon>二三维风险场</el-button>
        </el-button-group>
        <el-button @click="resetView"><el-icon><RefreshRight /></el-icon>视角复位</el-button>
      </div>
    </header>

    <div class="scene-notice" role="note">
      <span>{{ page?.semantics.sourceNote ?? '正在读取正式风险场景数据。' }}</span>
      <strong>{{ page?.semantics.periodLabel ?? currentPeriod.label }}</strong>
    </div>

    <nav class="scene-navigation" aria-label="返回二维分析页面">
      <RouterLink class="scene-route-link" :to="spatialRoute('/risk')">返回风险分析</RouterLink>
      <RouterLink class="scene-route-link" :to="spatialRoute('/hotspot')">查看热点分析</RouterLink>
    </nav>

    <SceneSummaryStrip :summary="page?.hotspotSummary ?? EMPTY_SUMMARY" :grid-count="page?.grids.length ?? 0" :selected-grid-id="selectedGridId" />

    <div class="scene-layout">
      <div class="scene-map-shell">
        <MapGisRiskSceneRuntime
          ref="runtime"
          :grid-collection="gridCollection"
          :district-boundaries="page?.districtBoundaries ?? EMPTY_BOUNDARIES"
          :pois="page?.pois ?? []"
          :selected-grid-id="selectedGridId"
          :view-mode="viewMode"
          :presentation-mode="presentationMode"
          :height-multiplier="heightMultiplier"
          :layer-visibility="layerState"
          :period-label="page?.semantics.periodLabel ?? ''"
          @select-grid="selectGrid"
        />
        <MapStatus
          v-if="status !== 'ready'"
          class="scene-page-status"
          :status="sceneStatus"
          :overlay="true"
          :blocking="false"
          @retry="loadScenePage"
        />
        <div class="scene-legend" aria-label="风险场图例">
          <template v-if="presentationMode === 'hotspot'">
            <span><i class="legend-h99"></i>H99正式热点</span><span><i class="legend-h95"></i>H95正式热点</span>
          </template>
          <template v-else><span>Ⅰ 达标</span><span>Ⅱ 低度</span><span>Ⅲ 中度</span><span>Ⅳ 高度</span></template>
        </div>
      </div>
      <aside class="scene-sidebar" aria-label="场景控制和网格详情">
        <SceneControlPanel :controls="layerState" :height-multiplier="heightMultiplier" @update:controls="updateControls" @update:height-multiplier="heightMultiplier = $event" />
        <SceneGridDetail :grid="selectedGrid" :year="currentPeriod.year" :quarter="currentPeriod.quarter" :semantics="page?.semantics ?? null" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.risk-scene-page{min-width:0}.page-header{display:flex;min-width:0;align-items:flex-end;justify-content:space-between;gap:var(--space-6)}.page-header__title{flex:0 1 auto;min-width:280px}.page-header__title p{color:var(--color-primary);font-size:9px;font-weight:800;letter-spacing:.2em}.page-header__title h1{margin-top:6px;color:var(--color-text-primary);font-size:clamp(25px,2vw,32px);font-weight:700;line-height:1.25}.page-header__title span{display:block;margin-top:5px;color:var(--color-text-secondary);font-size:12px}.scene-filters{display:flex;min-width:0;flex:0 1 auto;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:var(--space-2)}.region-select{width:112px}.quarter-select{width:145px}.theme-select{width:118px}.view-mode-switch{display:inline-flex}.scene-filters .el-button{min-height:36px;margin-left:0}.scene-notice{display:flex;min-width:0;align-items:center;justify-content:space-between;gap:var(--space-3);margin-top:var(--space-4);padding:7px 11px;border:1px solid #dce9e4;border-radius:var(--radius-sm);color:var(--color-text-secondary);background:rgba(239,249,246,.75);font-size:10px}.scene-notice span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.scene-notice strong{flex:0 0 auto;color:var(--color-primary-dark);white-space:nowrap}.scene-navigation{display:flex;flex-wrap:wrap;gap:var(--space-2);margin-top:var(--space-3)}.scene-route-link,.scene-entry-button{display:inline-flex;min-height:30px;align-items:center;justify-content:center;padding:0 11px;border:1px solid #cfe1dc;border-radius:var(--radius-sm);color:var(--color-primary-dark);background:rgba(248,255,252,.82);font-size:10px;font-weight:700;line-height:1;text-decoration:none;transition:background-color 160ms ease,border-color 160ms ease}.scene-route-link:hover,.scene-entry-button:hover{border-color:var(--color-primary);background:var(--color-primary-soft)}.scene-layout{display:grid;min-width:0;height:clamp(570px,calc(100vh - 300px),720px);grid-template-columns:minmax(0,1fr) 318px;align-items:stretch;gap:var(--space-3);margin-top:var(--space-3)}.scene-map-shell{position:relative;min-width:0;min-height:0}.scene-map-shell>:deep(.mapgis-risk-runtime){height:100%}.scene-page-status{position:absolute;inset:0;z-index:5}.scene-legend{position:absolute;right:14px;top:14px;z-index:3;display:flex;flex-wrap:wrap;gap:8px;padding:7px 9px;border-radius:7px;background:rgba(255,255,255,.92);color:var(--color-text-secondary);font-size:9px;box-shadow:0 5px 18px rgba(28,68,61,.1)}.scene-legend span{display:inline-flex;align-items:center;gap:4px}.scene-legend i{display:inline-block;width:13px;height:3px}.legend-h99{background:#b8212f}.legend-h95{background:#ff8a45}.scene-sidebar{display:grid;min-width:0;min-height:0;grid-template-rows:auto auto;align-content:start;gap:var(--space-3);padding-right:2px;overflow-x:hidden;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(8,127,114,.28) transparent}
@media(max-width:1500px){.page-header{align-items:flex-start;flex-direction:column}.scene-filters{width:100%;justify-content:flex-start}.scene-layout{height:clamp(570px,calc(100vh - 350px),670px);grid-template-columns:minmax(0,1fr) 308px}}@media(max-width:950px){.scene-layout{height:auto;grid-template-columns:minmax(0,1fr)}.scene-map-shell{height:620px}.scene-sidebar{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto;overflow:visible}}@media(max-width:680px){.page-header__title{min-width:0}.region-select,.quarter-select,.theme-select{min-width:0;flex:1 1 130px;width:auto}.view-mode-switch{flex:1 1 260px}.view-mode-switch .el-button{flex:1}.scene-map-shell{height:520px}.scene-sidebar{grid-template-columns:minmax(0,1fr)}.scene-legend{right:8px;top:8px;max-width:calc(100% - 16px)}}
</style>
