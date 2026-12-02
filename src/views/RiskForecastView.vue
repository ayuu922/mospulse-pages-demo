<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Download, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { dataAdapter } from '@/adapters'
import ForecastTrendChart from '@/charts/ForecastTrendChart.vue'
import RiskLevelDistributionChart from '@/charts/RiskLevelDistributionChart.vue'
import GridDetailDrawer from '@/components/map/GridDetailDrawer.vue'
import ForecastMapPanel from '@/components/risk-forecast/ForecastMapPanel.vue'
import ForecastMetricCard from '@/components/risk-forecast/ForecastMetricCard.vue'
import ForecastTopRegions from '@/components/risk-forecast/ForecastTopRegions.vue'
import GridDetailPanel from '@/components/risk-forecast/GridDetailPanel.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { riskOperationalLayerGroups } from '@/config/mapGisRuntime'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type {
  QuarterId,
  QuarterNumber,
  RegionId,
} from '@/types/viewModels/common'
import type { GridDetailVM, MockGridCellVM } from '@/types/viewModels/map'
import type {
  RiskDataModeVM,
  RiskMetricVM,
  RiskForecastPageVM,
  RiskForecastQueryVM,
  RiskGridDetailQueryVM,
} from '@/types/viewModels/riskForecast'
import type { RiskScenePageVM, SceneQueryVM } from '@/types/viewModels/riskScene'
import { createMapStatus, resolveMapViewModel } from '@/utils/mapViewModel'
import { createExportFilename, downloadCsv } from '@/utils/resultExport'
import {
  getRiskModeYearOptions,
  normalizeRiskModeQuarterId,
  resolveRiskDataModeForYear,
} from '@/utils/riskForecastMode'

interface LayerTogglePayload {
  layerId: string
  visible: boolean
}

const spatialContext = useSpatialContextStore()
const {
  selectedRegionId,
  selectedQuarterId,
  selectedGridId,
  layerVisibility,
} = storeToRefs(spatialContext)
// M8.3业务图层仍登记到既有layerVisibility，不在地图组件内复制第二份可见性状态。
spatialContext.registerLayerGroups(riskOperationalLayerGroups)
const initialYear = Number(selectedQuarterId.value.slice(0, 4))
const dataMode = ref<RiskDataModeVM>(resolveRiskDataModeForYear(initialYear))
const detailDrawerVisible = ref(false)

const {
  data: page,
  status,
  message,
  source,
  execute: executePage,
} = useAdapterResource<RiskForecastQueryVM, RiskForecastPageVM>(
  dataAdapter.loadRiskForecast,
)
const {
  data: selectedDetail,
  execute: executeDetail,
  reset: resetDetail,
} = useAdapterResource<RiskGridDetailQueryVM, GridDetailVM>(
  dataAdapter.loadRiskGridDetail,
)
const {
  data: gisContext,
  status: gisStatus,
  message: gisMessage,
  source: gisSource,
  execute: executeGisContext,
} = useAdapterResource<SceneQueryVM, RiskScenePageVM>(
  (query) => dataAdapter.loadRiskScene(query),
)

const regionModel = computed<RegionId>({
  get: () => selectedRegionId.value,
  set: (value) => spatialContext.setRegionId(value),
})
const yearOptions = computed(() => getRiskModeYearOptions(dataMode.value))
const quarterNumberOptions: QuarterNumber[] = [1, 2, 3, 4]
const selectedYear = computed<number>({
  get: () => Number(selectedQuarterId.value.slice(0, 4)),
  set: (year) => {
    spatialContext.setQuarterId(`${year}-Q${selectedQuarterNumber.value}` as QuarterId)
  },
})
const selectedQuarterNumber = computed<QuarterNumber>({
  get: () => Number(selectedQuarterId.value.at(-1)) as QuarterNumber,
  set: (quarter) => {
    spatialContext.setQuarterId(`${selectedYear.value}-Q${quarter}` as QuarterId)
  },
})
const regionOptions = computed(() => page.value?.regionOptions ?? spatialContext.regionOptions)
const regionLabel = computed(
  () =>
    spatialContext.regionOptions.find(
      (option) => option.id === selectedRegionId.value,
    )?.label ?? '广州市',
)
const map = computed(() =>
  resolveMapViewModel(
    page.value?.map ?? null,
    status.value,
    message.value,
    source.value,
    layerVisibility.value,
    { preserveLayerData: true },
  ),
)
const gisMapStatus = computed(() => {
  if (gisStatus.value === 'idle' || gisStatus.value === 'ready') return null
  const baseStatus = createMapStatus(gisStatus.value, gisMessage.value, gisSource.value)
  return {
    ...baseStatus,
    title: gisStatus.value === 'loading'
      ? '正在加载地图辅助信息'
      : gisStatus.value === 'error'
        ? '地图辅助信息加载失败'
        : gisStatus.value === 'offline'
          ? '地图辅助信息暂不可用'
          : '暂无地图辅助信息',
    description: baseStatus.description ?? (
      ['empty', 'error', 'offline'].includes(gisStatus.value)
        ? '风险格网仍可使用，区县边界、热点与 POI 可能暂不可用。'
        : undefined
    ),
  }
})
const analysisMetrics = computed<RiskMetricVM[]>(() => {
  const currentPage = page.value
  if (!currentPage) return []

  const existingMetrics = new Map(currentPage.metrics.map((metric) => [metric.id, metric]))
  const averageRmax = existingMetrics.get('average-rmax')
  const maximumRmax = existingMetrics.get('maximum-rmax')
  if (!averageRmax || !maximumRmax) {
    throw new Error('风险分析页面缺少平均或最高 Rmax 指标')
  }

  const levelTwoToFourCount = currentPage.map.grids.filter(
    (grid) => grid.riskLevel !== undefined && grid.riskLevel >= 2 && grid.riskLevel <= 4,
  ).length

  return [
    { id: 'grid-count', label: '网格总数', value: String(currentPage.map.grids.length), unit: '个', tone: 'primary', icon: 'monitoring' },
    { id: 'average-rmax', label: '平均 Rmax', value: averageRmax.value, tone: 'primary', icon: 'average' },
    { id: 'maximum-rmax', label: '最高 Rmax', value: maximumRmax.value, tone: 'warning', icon: 'maximum' },
    { id: 'risk-level-2-to-4-count', label: 'Ⅱ–Ⅳ级网格', value: String(levelTwoToFourCount), unit: '个', tone: 'danger', icon: 'high-risk' },
  ]
})
async function loadRiskPage() {
  const result = await executePage({
    regionId: selectedRegionId.value,
    quarterId: selectedQuarterId.value,
    displayMode: 'risk-level',
    dataMode: dataMode.value,
  })
  if (!result) return

  spatialContext.registerLayerGroups(result.map.layerGroups)
  spatialContext.reconcileSelectedGrid(
    result.map.grids.map((grid: MockGridCellVM) => grid.id),
    result.map.defaultSelectedGridId,
  )
}

async function loadGridDetail(gridId: string | null) {
  resetDetail()
  if (!gridId) return
  await executeDetail({
    regionId: selectedRegionId.value,
    quarterId: selectedQuarterId.value,
    gridId,
    dataMode: dataMode.value,
  })
}

async function loadGisContext() {
  await executeGisContext({
    year: selectedYear.value,
    quarter: selectedQuarterNumber.value,
    regionId: selectedRegionId.value,
  })
}

function selectGrid(gridId: string) {
  spatialContext.selectGrid(gridId)
  // 窄屏不再把长详情堆在地图下方，点选后改用公共抽屉保持地图操作空间。
  if (window.matchMedia('(max-width: 1080px)').matches) {
    detailDrawerVisible.value = true
  }
}

function toggleLayer(payload: LayerTogglePayload) {
  spatialContext.setLayerVisibility(payload.layerId, payload.visible)
}

async function refreshData() {
  await Promise.all([loadRiskPage(), loadGisContext()])
  await loadGridDetail(selectedGridId.value)
  if (status.value === 'ready') {
    const label = dataMode.value === 'monitoring'
      ? '实际监测风险数据'
      : dataMode.value === 'historical-reconstruction'
        ? '历史重建数据'
        : '2026风险展望数据'
    ElMessage.success(`${label}已刷新`)
  }
}

function selectDataMode(mode: RiskDataModeVM) {
  if (dataMode.value === mode) return
  // 三种模式拥有不同年份范围和 Top 网格，先同步模式与时间，再清理旧选择，避免短暂加载无效组合。
  dataMode.value = mode
  const normalizedQuarterId = normalizeRiskModeQuarterId(mode, selectedQuarterId.value)
  if (normalizedQuarterId !== selectedQuarterId.value) {
    spatialContext.setSpatialContext(selectedRegionId.value, normalizedQuarterId)
  } else {
    spatialContext.selectGrid(null)
  }
}

function exportResult() {
  if (!page.value) return ElMessage.warning('当前没有可导出的正式风险结果')
  const [yearText, quarterText] = selectedQuarterId.value.split('-Q')
  const rows = page.value.map.grids.map((grid) => Object.fromEntries([
    ['year', Number(yearText)], ['quarter', Number(quarterText)], ['grid_id', grid.id],
    ['district', grid.tooltip.find((item) => item.id === 'district')?.value ?? ''],
    ['risk_value', grid.value?.value ?? ''],
    ['risk_level', grid.tooltip.find((item) => item.id === 'level')?.value ?? ''],
    ['value_source', dataMode.value === 'future-outlook' ? 'future_outlook' : dataMode.value === 'monitoring' ? 'observed' : 'historical_reconstruction'],
  ]))
  downloadCsv(['year', 'quarter', 'grid_id', 'district', 'risk_value', 'risk_level', 'value_source'], rows,
    createExportFilename('risk', { year: Number(yearText), quarter: Number(quarterText), regionId: selectedRegionId.value, gridId: selectedGridId.value }))
  ElMessage.success(`已导出 ${rows.length} 条当前风险结果`)
}

watch(selectedYear, (year) => {
  // 深链/前进后退跨越 2025↔2026 时同步正式展示口径；历史期内仍允许用户显式查看监测风险。
  if (year === 2026 || dataMode.value === 'future-outlook') {
    dataMode.value = resolveRiskDataModeForYear(year)
  }
}, { flush: 'sync' })

watch(
  [selectedRegionId, selectedQuarterId, dataMode],
  () => void loadRiskPage(),
  { immediate: true },
)
watch(
  [selectedRegionId, selectedQuarterId],
  () => void loadGisContext(),
  { immediate: true },
)
watch(
  [selectedGridId, selectedRegionId, selectedQuarterId, dataMode],
  ([gridId]) => void loadGridDetail(gridId),
  { immediate: true },
)
</script>

<template>
  <div class="risk-forecast-page">
    <header class="page-header">
      <h1>蚊媒风险分析</h1>
      <section
        class="risk-toolbar"
        data-risk-toolbar-placement="header"
        aria-label="风险分析筛选与操作"
      >
        <div class="risk-toolbar__filters">
          <div class="risk-toolbar__group" data-risk-toolbar-group="scope" aria-label="空间范围">
            <span class="risk-toolbar__label">区域</span>
            <el-select
              v-model="regionModel"
              aria-label="选择行政区域"
              class="region-select"
              :disabled="status === 'loading'"
            >
              <el-option
                v-for="region in regionOptions"
                :key="region.id"
                :label="region.label"
                :value="region.id"
              />
            </el-select>
            <span class="risk-toolbar__label">年份</span>
            <el-select
              v-model="selectedYear"
              aria-label="选择年份"
              class="year-select"
              :disabled="status === 'loading' || dataMode === 'future-outlook'"
            >
              <el-option
                v-for="year in yearOptions"
                :key="year"
                :label="`${year} 年`"
                :value="year"
              />
            </el-select>
            <span class="risk-toolbar__label">季度</span>
            <el-select
              v-model="selectedQuarterNumber"
              aria-label="选择季度"
              class="forecast-quarter-select"
              data-risk-quarter-select
              :disabled="status === 'loading'"
            >
              <el-option
                v-for="quarter in quarterNumberOptions"
                :key="quarter"
                :label="`Q${quarter}`"
                :value="quarter"
              />
            </el-select>
          </div>
          <div class="risk-toolbar__group risk-toolbar__group--separated" data-risk-toolbar-group="data-mode" aria-label="数据模式">
            <div class="result-mode" aria-label="结果类型">
              <button
                type="button"
                :class="{ 'is-active': dataMode === 'monitoring' }"
                @click="selectDataMode('monitoring')"
              >
                监测风险
              </button>
              <button
                type="button"
                :class="{ 'is-active': dataMode === 'historical-reconstruction' }"
                @click="selectDataMode('historical-reconstruction')"
              >
                历史重建
              </button>
              <button
                type="button"
                :class="{ 'is-active': dataMode === 'future-outlook' }"
                @click="selectDataMode('future-outlook')"
              >
                2026风险展望
              </button>
            </div>
          </div>
        </div>
        <div class="risk-toolbar__group risk-toolbar__group--separated" data-risk-toolbar-group="actions" aria-label="操作">
          <div class="risk-toolbar__actions">
            <el-button
              type="primary"
              :loading="status === 'loading'"
              @click="refreshData"
            >
              <el-icon v-if="status !== 'loading'"><Refresh /></el-icon>
              刷新数据
            </el-button>
            <el-button @click="exportResult">
              <el-icon><Download /></el-icon>
              导出结果
            </el-button>
          </div>
        </div>
      </section>
    </header>

    <div class="forecast-content">
      <!-- MapPanel跨筛选加载保持挂载，Runtime只清空/替换source，不重复创建Map。 -->
      <div class="map-layout" data-risk-workbench-ratio="55-45">
        <ForecastMapPanel
          :map="map"
          :data-mode="dataMode"
          :gis-context="gisContext"
          :auxiliary-status="gisMapStatus"
          :layer-visibility="layerVisibility"
          :selected-grid-id="selectedGridId"
          @select-grid="selectGrid"
          @toggle-layer="toggleLayer"
          @retry="refreshData"
        />
        <aside class="risk-detail-column" aria-label="网格分析详情">
          <section
            v-if="page"
            class="forecast-metrics forecast-metrics--sidebar"
            aria-label="风险分析核心指标：网格总数、平均 Rmax、最高 Rmax、Ⅱ–Ⅳ级网格"
          >
            <ForecastMetricCard
              v-for="metric in analysisMetrics"
              :key="metric.id"
              :data-risk-metric-id="metric.id"
              :metric="metric"
            />
          </section>
          <GridDetailPanel class="desktop-grid-detail" :detail="selectedDetail" />
        </aside>
      </div>

      <section v-if="page" class="risk-evidence">
        <div class="statistics-grid">
          <RiskLevelDistributionChart :items="page.distribution" :data-mode="dataMode" />
          <ForecastTrendChart
            :points="page.trend"
            :context-label="regionLabel"
            :data-mode="dataMode"
          />
          <ForecastTopRegions
            :regions="page.topRegions"
            :title="page.topListTitle"
          />
        </div>
      </section>
    </div>

    <GridDetailDrawer
      v-model="detailDrawerVisible"
      :detail="selectedDetail"
      :status="map.status"
      @retry="loadRiskPage"
    />
  </div>
</template>

<style scoped>
.risk-forecast-page {
  min-width: 0;
}

.page-header {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-5);
}

.page-header h1 {
  color: var(--color-text-primary);
  font-family: Georgia, 'Noto Serif SC', serif;
  font-size: clamp(25px, 2.2vw, 34px);
  font-weight: 500;
  line-height: 1.2;
}

.risk-toolbar {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  margin-top: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.risk-toolbar__filters,
.risk-toolbar__actions {
  display: flex;
  min-width: 0;
  align-items: center;
  flex-wrap: nowrap;
  gap: var(--space-2);
}

.risk-toolbar__filters {
  flex: 0 1 auto;
  justify-content: flex-end;
}

.risk-toolbar__group {
  display: flex;
  min-width: 0;
  align-items: center;
  flex-wrap: nowrap;
  gap: var(--space-2);
}

.risk-toolbar__label {
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1;
  white-space: nowrap;
}

.risk-toolbar__group--separated {
  margin-left: 18px;
  padding-left: 18px;
  border-left: 1px solid var(--color-border);
}

.risk-toolbar__actions {
  flex: 0 0 auto;
  justify-content: flex-end;
}

.risk-toolbar__actions .el-button {
  min-height: 40px;
  margin-left: 0;
}

.region-select {
  width: 118px;
}

.year-select,
.forecast-quarter-select {
  width: 104px;
}

.result-mode {
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-sm);
  background: #eaf2ef;
}

.result-mode button {
  min-height: 34px;
  padding: 0 9px;
  border: 0;
  border-radius: 6px;
  color: var(--color-text-secondary);
  background: transparent;
  font-size: 14px;
  cursor: pointer;
}

.result-mode button.is-active {
  color: var(--color-primary-dark);
  background: white;
  box-shadow: 0 2px 7px rgba(27, 78, 71, 0.1);
  font-weight: 700;
}

.result-mode button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.risk-toolbar__group :deep(.el-select__wrapper) {
  min-height: 40px;
}

.risk-toolbar__group :deep(.el-select__selected-item),
.risk-toolbar__group :deep(.el-select__placeholder) {
  font-size: 14px;
}

.forecast-content {
  min-height: 220px;
}

.data-state {
  margin-top: var(--space-3);
}

.empty-state {
  min-height: 320px;
}

.forecast-metrics {
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.risk-detail-column {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 8px;
}

.forecast-metrics--sidebar :deep(.forecast-metric) {
  min-height: 72px;
  padding: 9px 8px;
  border-radius: 10px;
}

.forecast-metrics--sidebar :deep(.forecast-metric__content > span) {
  font-size: 14px;
  line-height: 1.25;
}

.forecast-metrics--sidebar :deep(.forecast-metric__content strong) {
  font-size: 21px;
}

.forecast-metrics--sidebar :deep(.forecast-metric__content em) {
  font-size: 14px;
}

.map-layout {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
  align-items: stretch;
  gap: var(--space-3);
  margin-top: var(--space-4);
}

.risk-evidence {
  margin-top: var(--space-3);
}

.statistics-grid {
  display: grid;
  min-width: 0;
  grid-template-columns: 0.9fr 1.25fr 1fr;
  align-items: stretch;
  gap: var(--space-3);
  margin-top: 0;
}

@media (max-width: 1500px) {
  .statistics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1280px) {
  .page-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .risk-toolbar {
    width: 100%;
    align-items: flex-start;
    flex-direction: column;
  }

  .risk-toolbar__filters,
  .risk-toolbar__actions {
    width: 100%;
    justify-content: flex-start;
  }

  .risk-toolbar__group--separated {
    margin-left: 0;
    padding-left: 0;
    border-left: 0;
  }
}

@media (max-width: 1080px) {
  .forecast-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .map-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .desktop-grid-detail {
    display: none;
  }
}

@media (max-width: 680px) {
  .region-select,
  .year-select,
  .forecast-quarter-select,
  .result-mode {
    min-width: 0;
    flex: 1 1 120px;
    width: auto;
  }

  .risk-toolbar__actions .el-button {
    flex: 1 1 130px;
  }

  .statistics-grid,
  .forecast-metrics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
