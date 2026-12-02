<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Download, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { dataAdapter } from '@/adapters'
import ExposureStatisticsChart from '@/charts/ExposureStatisticsChart.vue'
import HotspotDistributionChart from '@/charts/HotspotDistributionChart.vue'
import HotspotTrendChart from '@/charts/HotspotTrendChart.vue'
import HotspotGridDetail from '@/components/hotspot-analysis/HotspotGridDetail.vue'
import HotspotMapPanel from '@/components/hotspot-analysis/HotspotMapPanel.vue'
import HotspotMetricCard from '@/components/hotspot-analysis/HotspotMetricCard.vue'
import HotspotTopTen from '@/components/hotspot-analysis/HotspotTopTen.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { QuarterId, QuarterNumber, RegionId } from '@/types/viewModels/common'
import type {
  HotspotAnalysisModeVM,
  HotspotGridVM,
  HotspotPageVM,
  HotspotQueryVM,
} from '@/types/viewModels/hotspot'
import type { MockGridCellVM } from '@/types/viewModels/map'
import type {
  RiskScenePageVM,
  RiskSceneQueryVM,
  SceneDistrictBoundaryCollectionVM,
} from '@/types/viewModels/riskScene'
import { resolveMapViewModel } from '@/utils/mapViewModel'
import { createExportFilename, downloadCsv, isFormalHotspotClass } from '@/utils/resultExport'

/**
 * 热点分析页只组合正式空间统计 ViewModel。CSV 字段、显著性分类和暴露口径均由
 * repository / mapper 消化，避免页面在 Gi*、LISA 与热点变化模式间复制统计规则。
 */
interface LayerTogglePayload {
  layerId: string
  visible: boolean
}

const modeOptions: Array<{ value: HotspotAnalysisModeVM; label: string }> = [
  { value: 'gi-star', label: 'Gi* 热点分析' },
  { value: 'lisa', label: 'LISA 聚类' },
  { value: 'migration', label: '热点变化' },
]
const yearOptions = [2022, 2023, 2024, 2025, 2026]
const quarterOptions: QuarterNumber[] = [1, 2, 3, 4]
const EMPTY_DISTRICT_BOUNDARIES: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [],
}

const spatialContext = useSpatialContextStore()
const { selectedRegionId, selectedQuarterId, selectedGridId, layerVisibility } =
  storeToRefs(spatialContext)
const analysisMode = ref<HotspotAnalysisModeVM>('gi-star')
const refreshing = ref(false)

const {
  data: page,
  status,
  message,
  source,
  execute,
} = useAdapterResource<HotspotQueryVM, HotspotPageVM>(dataAdapter.loadHotspotAnalysis)
const {
  data: scenePage,
  execute: executeScene,
} = useAdapterResource<RiskSceneQueryVM, RiskScenePageVM>(dataAdapter.loadRiskScene)

const regionModel = computed<RegionId>({
  get: () => selectedRegionId.value,
  set: (value) => spatialContext.setRegionId(value),
})

const selectedYear = computed<number>({
  get: () => Number(selectedQuarterId.value.slice(0, 4)),
  set: (year) => spatialContext.setQuarterId(`${year}-Q${selectedQuarter.value}` as QuarterId),
})

const selectedQuarter = computed<QuarterNumber>({
  get: () => Number(selectedQuarterId.value.match(/Q([1-4])$/)?.[1] ?? 1) as QuarterNumber,
  set: (quarter) => spatialContext.setQuarterId(`${selectedYear.value}-Q${quarter}` as QuarterId),
})

const map = computed(() =>
  resolveMapViewModel(
    page.value?.map ?? null,
    status.value,
    message.value,
    source.value,
    layerVisibility.value,
  ),
)
const selectedGrid = computed(
  () => page.value?.grids.find((grid) => grid.id === selectedGridId.value) ?? null,
)
const districtBoundaries = computed(
  () => scenePage.value?.districtBoundaries ?? EMPTY_DISTRICT_BOUNDARIES,
)
const topRegions = computed(() => page.value?.topRegions ?? [])

async function loadHotspotPage() {
  const result = await execute({
    regionId: selectedRegionId.value,
    quarterId: selectedQuarterId.value,
    analysisMode: analysisMode.value,
  })
  if (!result) return

  spatialContext.registerLayerGroups(result.map.layerGroups)
  spatialContext.reconcileSelectedGrid(
    result.map.grids.map((grid: MockGridCellVM) => grid.id),
    result.map.defaultSelectedGridId,
  )
}

async function loadDistrictBoundaries() {
  await executeScene({
    year: selectedYear.value,
    quarter: selectedQuarter.value,
    regionId: selectedRegionId.value,
  })
}

function selectGrid(grid: HotspotGridVM | string) {
  spatialContext.selectGrid(typeof grid === 'string' ? grid : grid.id)
}

function selectRegion(regionId: string) {
  spatialContext.setRegionId(regionId as RegionId)
}

function toggleLayer(payload: LayerTogglePayload) {
  spatialContext.setLayerVisibility(payload.layerId, payload.visible)
}

async function refreshResults() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await loadHotspotPage()
    if (status.value === 'ready') ElMessage.success('正式热点分析结果已刷新')
  } finally {
    refreshing.value = false
  }
}

function exportResult() {
  if (!page.value) return ElMessage.warning('当前没有可导出的正式热点结果')
  const [yearText, quarterText] = selectedQuarterId.value.split('-Q')
  const rows = page.value.grids.map((grid) => ({
    year: Number(yearText), quarter: Number(quarterText), grid_id: grid.id, district: grid.district,
    risk_value: grid.riskValue, gi_zscore: grid.giZScore ?? grid.zScore, gi_pvalue: grid.giPValue ?? grid.pValue,
    gistar_class: grid.giClass ?? '', formal_hotspot: isFormalHotspotClass(grid.giClass), lisa_cluster: grid.lisaCluster ?? '',
    exposed_population: grid.exposedPopulation, poi_total: grid.poi.total ?? 0,
  }))
  const columns = ['year', 'quarter', 'grid_id', 'district', 'risk_value', 'gi_zscore', 'gi_pvalue', 'gistar_class', 'formal_hotspot', 'lisa_cluster', 'exposed_population', 'poi_total']
  downloadCsv(columns, rows, createExportFilename('hotspot', { year: Number(yearText), quarter: Number(quarterText), regionId: selectedRegionId.value, gridId: selectedGridId.value }))
  ElMessage.success(`已导出 ${rows.length} 条当前热点结果`)
}

// 热点统计按模式切片；区县边界沿用风险场景正式资产并独立竞态保护，避免复制边界数据。
watch([selectedRegionId, selectedQuarterId], () => {
  void loadHotspotPage()
  void loadDistrictBoundaries()
}, {
  immediate: true,
})
watch(analysisMode, () => void loadHotspotPage())
</script>

<template>
  <div class="hotspot-analysis-page">
    <header class="page-header">
      <div class="page-header__title">
        <h1>风险热点分析中心</h1>
      </div>

      <div class="analysis-controls">
        <el-select v-model="regionModel" aria-label="选择行政区域" class="region-select">
          <el-option
            v-for="region in spatialContext.regionOptions"
            :key="region.id"
            :label="region.label"
            :value="region.id"
          />
        </el-select>
        <el-select v-model="selectedYear" aria-label="选择年份" class="year-select">
          <el-option v-for="year in yearOptions" :key="year" :label="`${year} 年`" :value="year" />
        </el-select>
        <el-select v-model="selectedQuarter" aria-label="选择季度" class="quarter-select">
          <el-option
            v-for="quarter in quarterOptions"
            :key="quarter"
            :label="`Q${quarter}`"
            :value="quarter"
          />
        </el-select>
        <el-select v-model="analysisMode" aria-label="选择分析方法" class="method-select">
          <el-option
            v-for="method in modeOptions"
            :key="method.value"
            :label="method.label"
            :value="method.value"
          />
        </el-select>
        <el-button type="primary" :loading="refreshing" @click="refreshResults">
          <el-icon v-if="!refreshing"><Refresh /></el-icon>刷新结果
        </el-button>
        <el-button @click="exportResult"><el-icon><Download /></el-icon>导出结果</el-button>
      </div>
    </header>

    <div class="hotspot-workspace">
      <HotspotMapPanel
        v-model:mode="analysisMode"
        :map="map"
        :selected-grid-id="selectedGridId"
        :centroid-change="page?.centroidChange"
        :district-boundaries="districtBoundaries"
        @select-grid="selectGrid"
        @toggle-layer="toggleLayer"
        @retry="loadHotspotPage"
      />
      <div class="hotspot-summary">
        <section
          class="hotspot-summary__module hotspot-overview surface-card"
          data-hotspot-summary-module="overview"
          aria-label="热点概览"
        >
          <div class="card-heading">
            <h2 class="card-title">热点概览</h2>
          </div>
          <div class="hotspot-metrics">
            <HotspotMetricCard
              v-for="metric in page?.metrics ?? []"
              :key="metric.id"
              :metric="metric"
            />
          </div>
        </section>
        <HotspotTopTen
          class="hotspot-summary__top-regions"
          :regions="topRegions"
          @select-region="selectRegion"
        />
      </div>
      <HotspotGridDetail :grid="selectedGrid" />
    </div>

    <section v-if="page" class="charts-grid" aria-label="热点分析统计图表">
      <HotspotDistributionChart :items="page.distribution" :mode="analysisMode" />
      <HotspotTrendChart :points="page.trend" :mode="analysisMode" />
      <ExposureStatisticsChart class="exposure-chart" :items="page.exposure" />
    </section>

  </div>
</template>

<style scoped>
.hotspot-analysis-page { min-width: 0; }

.page-header {
  display: flex;
  min-width: 0;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-6);
}

.page-header__title { flex: 0 1 auto; min-width: 300px; }
.page-header__title h1 { margin-top: 0; color: var(--color-text-primary); font-size: clamp(25px, 2vw, 32px); font-weight: 700; line-height: 1.25; }

.analysis-controls {
  display: flex;
  min-width: 0;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.analysis-controls .el-button { min-height: 36px; margin-left: 0; }
.region-select { width: 112px; }
.year-select { width: 108px; }
.quarter-select { width: 88px; }
.method-select { width: 142px; }

.hotspot-workspace {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 5fr) minmax(0, 2fr) minmax(0, 3fr);
  align-items: stretch;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.hotspot-summary {
  display: grid;
  min-width: 0;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  grid-template-rows: minmax(0, 44fr) minmax(0, 56fr);
  gap: var(--space-4);
}

.hotspot-summary__module {
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
}

.hotspot-overview {
  display: grid;
  min-height: 0;
  grid-template-rows: auto minmax(0, 1fr);
  padding: var(--space-4) var(--space-5);
}

.hotspot-metrics {
  display: grid;
  min-width: 0;
  grid-template-rows: repeat(4, minmax(0, 1fr));
  align-content: stretch;
  min-height: 0;
}

.hotspot-summary__top-regions {
  height: 100%;
}

.charts-grid {
  display: grid;
  min-width: 0;
  grid-template-columns: 0.9fr 1.25fr 1fr;
  align-items: stretch;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

@media (max-width: 1500px) {
  .page-header { align-items: flex-start; flex-direction: column; }
  .analysis-controls { width: 100%; justify-content: flex-start; }
  .charts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .exposure-chart { grid-column: 1 / -1; }
}

@media (max-width: 1080px) {
  .hotspot-workspace { grid-template-columns: minmax(0, 1fr); }
  .hotspot-summary {
    height: auto;
    grid-template-rows: auto auto;
  }
  .hotspot-summary__top-regions { height: auto; }
}

@media (max-width: 680px) {
  .page-header__title { min-width: 0; }
  .region-select, .year-select, .quarter-select, .method-select { min-width: 0; flex: 1 1 120px; width: auto; }
  .analysis-controls .el-button { flex: 1 1 130px; }
  .charts-grid { grid-template-columns: minmax(0, 1fr); }
  .exposure-chart { grid-column: auto; }
}
</style>
