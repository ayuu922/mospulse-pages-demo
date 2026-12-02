<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Download, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { dataAdapter } from '@/adapters'
import MicrohabitatCompositionPanel from '@/components/microhabitat/MicrohabitatCompositionPanel.vue'
import MicrohabitatContributionPanel from '@/components/microhabitat/MicrohabitatContributionPanel.vue'
import MicrohabitatMapPanel from '@/components/microhabitat/MicrohabitatMapPanel.vue'
import RiskExplanationCard from '@/components/microhabitat/RiskExplanationCard.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { QuarterId, QuarterNumber, RegionId } from '@/types/viewModels/common'
import type {
  MicrohabitatMapMode,
  MicrohabitatPageVM,
  MicrohabitatQueryVM,
} from '@/types/viewModels/microhabitat'
import type { MockGridCellVM } from '@/types/viewModels/map'
import type {
  RiskScenePageVM,
  RiskSceneQueryVM,
  SceneDistrictBoundaryCollectionVM,
} from '@/types/viewModels/riskScene'
import { resolveMapViewModel } from '@/utils/mapViewModel'
import { resolveMicrohabitatPeriod } from '@/router/spatialPageContext'
import { createExportFilename, downloadCsv } from '@/utils/resultExport'

interface LayerTogglePayload {
  layerId: string
  visible: boolean
}

type MicrohabitatAttributionPeriod = QuarterNumber | 'annual'

const attributionQuarters: QuarterNumber[] = [1, 2, 3, 4]
const spatialContext = useSpatialContextStore()
const { selectedRegionId, selectedQuarterId, selectedGridId, layerVisibility } = storeToRefs(spatialContext)
const initialPeriod = resolveMicrohabitatPeriod(
  Number(selectedQuarterId.value.slice(0, 4)),
  Number(selectedQuarterId.value.slice(-1)) as QuarterNumber,
)
const attributionQuarter = computed<QuarterNumber>({
  get: () => Number(selectedQuarterId.value.slice(-1)) as QuarterNumber,
  set: (quarter) => spatialContext.setQuarterId(`${selectedQuarterId.value.slice(0, 4)}-Q${quarter}` as QuarterId),
})
const hotspotYear = ref(initialPeriod.hotspotYear)
const hotspotQuarter = ref<QuarterNumber>(initialPeriod.hotspotQuarter)
const mapMode = ref<MicrohabitatMapMode>('quarter')
const attributionPeriod = computed<MicrohabitatAttributionPeriod>({
  get: () => mapMode.value === 'annual' ? 'annual' : attributionQuarter.value,
  set: (period) => {
    if (period === 'annual') {
      mapMode.value = 'annual'
      return
    }
    mapMode.value = 'quarter'
    attributionQuarter.value = period
  },
})
const analysisRevision = ref(0)
const refreshing = ref(false)
let refreshTimer: number | undefined

const { data: page, status, message, source, execute } =
  useAdapterResource<MicrohabitatQueryVM, MicrohabitatPageVM>(dataAdapter.loadMicrohabitat)
const { data: scenePage, execute: executeScene } =
  useAdapterResource<RiskSceneQueryVM, RiskScenePageVM>(dataAdapter.loadRiskScene)

const regionModel = computed<RegionId>({
  get: () => selectedRegionId.value,
  set: (value) => spatialContext.setRegionId(value),
})
const gridModel = computed<string | null>({
  get: () => selectedGridId.value,
  set: (value) => spatialContext.selectGrid(value),
})
const regionLabel = computed(
  () => spatialContext.regionOptions.find((option) => option.id === selectedRegionId.value)?.label ?? '广州市',
)
const isFutureOutlookContext = computed(() => selectedQuarterId.value.startsWith('2026-'))
// 2026 只有风险展望和静态微生境背景；M4 的季度归因模型不适用于未来展望，避免把历史 SHAP 误接到 2026。
const isHistoricalAttributionContext = computed(() => !isFutureOutlookContext.value)
const quarterOptionLabel = (quarter: QuarterNumber) =>
  isFutureOutlookContext.value ? `Q${quarter} 静态背景` : `Q${quarter} 环境归因`
const map = computed(() => {
  const mapView = mapMode.value === 'annual'
    ? page.value?.annualMap ?? page.value?.map ?? null
    : page.value?.map ?? null
  return resolveMapViewModel(
    mapView,
    status.value,
    message.value,
    source.value,
    layerVisibility.value,
  )
})
const selectedGrid = computed(
  () => page.value?.grids.find((grid) => grid.id === selectedGridId.value) ?? null,
)
const mapSubtitle = computed(
  () => mapMode.value === 'annual'
    ? `${regionLabel.value} · Rmax（全年） · ${map.value.grids.length.toLocaleString('zh-CN')} 个原始监测网格`
    : `${regionLabel.value} · Q${attributionQuarter.value} · ${map.value.grids.length.toLocaleString('zh-CN')} 个主导贡献特征网格`,
)
const EMPTY_DISTRICT_BOUNDARIES: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [],
}
const districtBoundaries = computed(
  () => scenePage.value?.districtBoundaries ?? EMPTY_DISTRICT_BOUNDARIES,
)

/**
 * SHAP 只按季度模型加载；历史热点比较单独带 year + quarter。
 * 二者在同一查询对象中明确分离，避免用户切换热点年份时误以为重新训练了逐年 SHAP。
 */
async function loadMicrohabitatPage() {
  const result = await execute({
    regionId: selectedRegionId.value,
    year: Number(selectedQuarterId.value.slice(0, 4)),
    attributionQuarter: attributionQuarter.value,
    hotspotYear: hotspotYear.value,
    hotspotQuarter: hotspotQuarter.value,
    revision: analysisRevision.value,
  })
  if (!result) return

  spatialContext.registerLayerGroups(result.map.layerGroups)
  spatialContext.reconcileSelectedGrid(
    result.map.grids.map((grid: MockGridCellVM) => grid.id),
    result.map.defaultSelectedGridId,
  )
  if (!result.hotspotYears.includes(hotspotYear.value)) {
    hotspotYear.value = result.hotspotYears.at(-1) ?? 2025
  }
}

function selectGrid(gridId: string) {
  spatialContext.selectGrid(gridId)
}

async function loadDistrictBoundaries() {
  await executeScene({
    year: Number(selectedQuarterId.value.slice(0, 4)),
    quarter: attributionQuarter.value,
    regionId: selectedRegionId.value,
  })
}

function toggleLayer(payload: LayerTogglePayload) {
  spatialContext.setLayerVisibility(payload.layerId, payload.visible)
}

function refreshAnalysis() {
  if (refreshing.value) return
  refreshing.value = true
  window.clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(async () => {
    analysisRevision.value += 1
    await loadMicrohabitatPage()
    refreshing.value = false
    if (status.value === 'ready') ElMessage.success('正式环境归因数据已刷新')
  }, 450)
}

function exportExplanation() {
  if (!page.value) return ElMessage.warning('当前没有可导出的微生境画像')
  const year = Number(selectedQuarterId.value.slice(0, 4))
  const rows = page.value.grids.map((grid) => ({
    year, quarter: attributionQuarter.value, grid_id: grid.id, district: grid.district,
    ...Object.fromEntries(grid.profile.map((item) => [item.key, item.value])),
  }))
  const profileColumns = [...new Set(page.value.grids.flatMap((grid) => grid.profile.map((item) => item.key)))]
  downloadCsv(['year', 'quarter', 'grid_id', 'district', ...profileColumns], rows,
    createExportFilename('microhabitat', { year, quarter: attributionQuarter.value, regionId: selectedRegionId.value, gridId: selectedGridId.value }))
  ElMessage.success(`已导出 ${rows.length} 条静态微生境画像${year === 2026 ? '（不含环境归因）' : ''}`)
}

watch(
  [selectedRegionId, attributionQuarter, hotspotYear, hotspotQuarter],
  () => void loadMicrohabitatPage(),
  { immediate: true },
)

watch(
  [selectedRegionId, selectedQuarterId],
  () => void loadDistrictBoundaries(),
  { immediate: true },
)

watch(selectedQuarterId, (quarterId) => {
  const period = resolveMicrohabitatPeriod(
    Number(quarterId.slice(0, 4)),
    Number(quarterId.slice(-1)) as QuarterNumber,
  )
  hotspotYear.value = period.hotspotYear
  hotspotQuarter.value = period.hotspotQuarter
}, { flush: 'sync' })

onBeforeUnmount(() => window.clearTimeout(refreshTimer))
</script>

<template>
  <div class="microhabitat-page">
    <header class="page-header">
      <div class="page-header__title">
        <h1>微生境解释</h1>
      </div>

      <div class="micro-controls">
        <el-select v-model="regionModel" aria-label="选择行政区域" class="region-select">
          <el-option v-for="region in spatialContext.regionOptions" :key="region.id" :label="region.label" :value="region.id" />
        </el-select>
        <el-select v-model="attributionPeriod" aria-label="选择环境归因季度或全年" class="quarter-select">
          <el-option v-for="quarter in attributionQuarters" :key="quarter" :label="quarterOptionLabel(quarter)" :value="quarter" />
          <el-option label="全年" value="annual" />
        </el-select>
        <el-select v-model="gridModel" filterable aria-label="搜索或选择网格" class="grid-select" placeholder="搜索网格编号">
          <el-option v-for="grid in page?.grids ?? []" :key="grid.id" :label="`${grid.id} · ${grid.district}`" :value="grid.id" />
        </el-select>
        <el-button type="primary" :loading="refreshing" @click="refreshAnalysis">
          <el-icon v-if="!refreshing"><Refresh /></el-icon>{{ refreshing ? '刷新中' : '刷新数据' }}
        </el-button>
        <el-button @click="exportExplanation"><el-icon><Download /></el-icon>导出解释</el-button>
      </div>
    </header>

    <div v-if="isHistoricalAttributionContext" class="primary-layout" data-layout="55-45">
      <MicrohabitatMapPanel
        :map="map"
        :selected-grid-id="selectedGridId"
        :map-mode="mapMode"
        :subtitle="mapSubtitle"
        :district-boundaries="districtBoundaries"
        @select-grid="selectGrid"
        @toggle-layer="toggleLayer"
        @retry="loadMicrohabitatPage"
      />
      <RiskExplanationCard :grid="selectedGrid" :quarter="attributionQuarter" />
    </div>
    <section v-else class="future-background-card surface-card" aria-label="2026 静态微生境背景">
      <strong>2026 风险展望下的静态微生境背景</strong>
    </section>

    <MicrohabitatContributionPanel
      v-if="isHistoricalAttributionContext"
      :local-items="selectedGrid?.localAttribution ?? []"
      :global-items="page?.globalAttribution ?? []"
    />

    <MicrohabitatCompositionPanel
      :profile-items="selectedGrid?.profile ?? []"
      :district-items="selectedGrid?.districtComparison ?? []"
      :district="selectedGrid?.district ?? '--'"
      :hotspot-items="page?.hotspotComparison ?? []"
      :hotspot-year="hotspotYear"
      :hotspot-quarter="hotspotQuarter"
      :hotspot-years="page?.hotspotYears ?? []"
      @update:hotspot-year="hotspotYear = $event"
      @update:hotspot-quarter="hotspotQuarter = $event"
    />

  </div>
</template>

<style scoped>
.microhabitat-page { min-width: 0; }
.page-header { display: flex; min-width: 0; align-items: flex-end; justify-content: space-between; gap: var(--space-6); }
.page-header__title { flex: 0 1 auto; min-width: 320px; }
.page-header__title h1 { margin-top: 6px; color: var(--color-text-primary); font-size: clamp(25px, 2vw, 32px); font-weight: 700; line-height: 1.25; }
.micro-controls { display: flex; min-width: 0; flex: 0 1 auto; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: var(--space-2); }
.micro-controls .el-button { min-height: 36px; margin-left: 0; }
.region-select { width: 116px; }
.quarter-select { width: 142px; }
.grid-select { width: 208px; }
.primary-layout { display: grid; min-width: 0; grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); align-items: stretch; gap: var(--space-4); margin-top: var(--space-4); }
.future-background-card { display: grid; gap: 6px; margin-top: var(--space-3); padding: var(--space-5); border-radius: var(--radius-md); }
.future-background-card strong { color: var(--color-primary-dark); font-size: 14px; }

@media (max-width: 1500px) {
  .page-header { align-items: flex-start; flex-direction: column; }
  .micro-controls { width: 100%; justify-content: flex-start; }
}

@media (max-width: 1080px) {
  .primary-layout { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 760px) {
  .page-header__title { min-width: 0; }
  .region-select,
  .quarter-select,
  .grid-select { min-width: 0; flex: 1 1 140px; width: auto; }
  .micro-controls .el-button { flex: 1 1 130px; }
}
</style>
