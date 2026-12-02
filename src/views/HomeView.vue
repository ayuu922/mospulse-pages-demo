<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Download, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { dataAdapter } from '@/adapters'
import MetricCard from '@/components/dashboard/MetricCard.vue'
import DashboardGridSummary from '@/components/dashboard/DashboardGridSummary.vue'
import DashboardPoiSummary from '@/components/dashboard/DashboardPoiSummary.vue'
import DashboardMapPanel from '@/components/dashboard/DashboardMapPanel.vue'
import RiskRankingCard from '@/components/dashboard/RiskRankingCard.vue'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { useSpatialContextStore } from '@/stores/spatialContext'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'
import type { DashboardMetric } from '@/types/dashboard'
import type { QuarterId, QuarterNumber, RegionId } from '@/types/viewModels/common'
import type { DashboardGridVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import { createExportFilename, downloadBlob } from '@/utils/resultExport'

const spatialContext = useSpatialContextStore()
const isPagesDemo = import.meta.env.MODE === 'pages-demo'
const dashboardResource = useAdapterResource(dataAdapter.loadDashboard)
const poiCatalogResource = useAdapterResource(dataAdapter.loadDashboardPoiCatalog)
const yearOptions = [2022, 2023, 2024, 2025, 2026] as const
const quarterOptions = [1, 2, 3, 4] as const

const selectedYear = computed(() => spatialContext.selectedQuarter!.year)
const selectedQuarter = computed(() => spatialContext.selectedQuarter!.quarter)
const page = computed(() => dashboardResource.data.value)
const selectedGrid = computed(
  () =>
    page.value?.map.grids.find((grid) => grid.gridId === spatialContext.selectedGridId) ?? null,
)
const selectedPoi = ref<DashboardPoiVM | null>(null)
const poiLocateError = ref<string | null>(null)
let poiSelectionEpoch = 0
let pendingPoi: DashboardPoiVM | null = null
let poiLocateScheduled = false
const dashboardMap = ref<InstanceType<typeof DashboardMapPanel> | null>(null)

const metrics = computed<DashboardMetric[]>(() => {
  if (!page.value) return []
  const { kpis } = page.value
  return [
    {
      id: 'high-risk-grid-count', label: 'Ⅳ级风险网格',
      value: kpis.highRiskGridCount.toLocaleString('zh-CN'),
      note: '当前区域', change: '个',
      tone: 'danger', icon: 'warning', sparkline: [kpis.highRiskGridCount],
    },
    {
      id: 'persistent-hotspot-count',
      label: isPagesDemo ? '正式热点网格' : '持续正式热点',
      value: kpis.persistentHotspotCount.toLocaleString('zh-CN'),
      note: isPagesDemo ? '当前季度 H95 / H99' : 'H95 / H99 连续热点', change: '个',
      tone: 'danger', icon: 'hotspot', sparkline: [kpis.persistentHotspotCount],
    },
    {
      id: 'hotspot-exposed-population', label: '正式热点暴露人口',
      value: (kpis.formalHotspotExposedPopulation / 10_000).toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      note: '正式热点覆盖范围', change: '万人',
      tone: 'primary', icon: 'population', sparkline: [kpis.formalHotspotExposedPopulation],
    },
    {
      id: 'high-priority-inspection-count',
      label: isPagesDemo ? '中高风险网格' : '高优先候选核查',
      value: (
        isPagesDemo
          ? page.value.map.grids.filter((grid) => grid.riskLevel >= 3).length
          : page.value.insight.highPriorityGridCount
      ).toLocaleString('zh-CN'),
      note: isPagesDemo ? '历史重建 · Ⅲ—Ⅳ级' : '当前区域', change: '个',
      tone: 'primary', icon: 'trend', sparkline: [page.value.insight.highPriorityGridCount],
    },
  ]
})

function updateYear(year: number) {
  spatialContext.setQuarterId(`${year}-Q${selectedQuarter.value}` as QuarterId)
}

function updateQuarter(quarter: QuarterNumber) {
  spatialContext.setQuarterId(`${selectedYear.value}-Q${quarter}` as QuarterId, { preserveSelectedGrid: true })
}

function updateRegion(regionId: RegionId) {
  spatialContext.setRegionId(regionId, { preserveSelectedGrid: true })
}

function clearSelectedPoi() {
  selectedPoi.value = null
  poiLocateError.value = null
}

function queuePoiLocation() {
  if (poiLocateScheduled) return
  poiLocateScheduled = true
  void Promise.resolve().then(async () => {
    poiLocateScheduled = false
    const poi = pendingPoi
    pendingPoi = null
    if (!poi) return
    const epoch = ++poiSelectionEpoch
    try {
      const located = await dashboardMap.value?.locateGrid(poi.gridId)
      if (epoch !== poiSelectionEpoch) return
      if (!located) poiLocateError.value = `无法定位 POI 所属网格 ${poi.gridId}`
    } catch (error) {
      if (epoch !== poiSelectionEpoch) return
      poiLocateError.value = error instanceof Error ? error.message : 'POI 所属网格定位失败'
    }
  }).catch((error: unknown) => {
    poiLocateScheduled = false
    poiLocateError.value = error instanceof Error ? error.message : 'POI 所属网格定位失败'
  })
}

function selectPoi(poi: DashboardPoiVM) {
  const validGridIds = new Set(page.value?.map.grids.map((grid) => grid.gridId) ?? [])
  if (!validGridIds.has(poi.gridId)) {
    poiLocateError.value = `POI 所属网格 ${poi.gridId} 不在当前地图数据中`
    return
  }
  poiLocateError.value = null
  selectedPoi.value = poi
  spatialContext.selectGrid(poi.gridId)
  pendingPoi = poi
  queuePoiLocation()
}

async function loadDashboardPage() {
  const currentQuarter = spatialContext.selectedQuarter
  if (!currentQuarter) throw new Error('共享空间状态缺少有效年份季度')
  const loadedPage = await dashboardResource.execute({
    year: currentQuarter.year,
    quarter: currentQuarter.quarter,
    regionId: spatialContext.selectedRegionId,
    gridId: spatialContext.selectedGridId ?? undefined,
  })
  if (!loadedPage) return

  // 首页不复制网格有效性规则，统一让共享 Store 清理跨时片残留选择。
  // 首页初始状态保持“未选中”；仅当已有跨页 grid_id 时才校验，避免自动高亮造成误读。
  if (spatialContext.selectedGridId) {
    const validGridIds = loadedPage.map.grids.map((grid: DashboardGridVM) => grid.gridId)
    spatialContext.reconcileSelectedGrid(validGridIds)
    if (selectedPoi.value && !validGridIds.includes(selectedPoi.value.gridId)) clearSelectedPoi()
  }
  if (selectedPoi.value && spatialContext.selectedRegionId !== 'guangzhou' && selectedPoi.value.districtId !== spatialContext.selectedRegionId) {
    clearSelectedPoi()
  }
}

async function loadPoiCatalog() {
  await poiCatalogResource.execute(undefined)
}

function selectGrid(gridId: string) {
  // 地图点击和地址定位共用此入口，跨页上下文只保存一个 selectedGridId。
  spatialContext.selectGrid(gridId)
  if (selectedPoi.value?.gridId !== gridId) clearSelectedPoi()
}

function spatialRoute(path: string) {
  return buildSpatialRoute(path, spatialContextFromStore(spatialContext))
}

watch(
  () => [spatialContext.selectedRegionId, spatialContext.selectedQuarterId] as const,
  () => {
    void loadDashboardPage()
    if (!isPagesDemo) void loadPoiCatalog()
  },
  { immediate: true },
)

async function saveMapImage() {
  try {
    const blob = await dashboardMap.value?.capturePng()
    if (!blob) throw new Error('首页地图尚未就绪')
    downloadBlob(blob, createExportFilename('dashboard-map', { year: selectedYear.value, quarter: selectedQuarter.value, regionId: spatialContext.selectedRegionId, gridId: spatialContext.selectedGridId }, 'png'))
    ElMessage.success('当前地图图片已保存')
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : '地图图片保存失败')
  }
}
</script>

<template>
  <div class="dashboard-page">
    <header class="dashboard-header">
      <h1>{{ page?.regionLabel ?? spatialContext.selectedRegion.label }}蚊媒风险态势</h1>

      <div class="dashboard-header__filters">
        <el-select
          v-if="!isPagesDemo"
          :model-value="spatialContext.selectedRegionId"
          aria-label="选择区域"
          class="region-select"
          @update:model-value="updateRegion"
        >
          <el-option
            v-for="region in spatialContext.regionOptions"
            :key="region.id"
            :label="region.label"
            :value="region.id"
          />
        </el-select>
        <el-select
          v-if="!isPagesDemo"
          :model-value="selectedYear"
          aria-label="选择年份"
          class="year-select"
          @update:model-value="updateYear"
        >
          <el-option v-for="year in yearOptions" :key="year" :label="`${year}年`" :value="year" />
        </el-select>
        <el-select
          :model-value="selectedQuarter"
          aria-label="选择季度"
          class="quarter-select"
          @update:model-value="updateQuarter"
        >
          <el-option v-for="quarter in quarterOptions" :key="quarter" :label="`Q${quarter}`" :value="quarter" />
        </el-select>
        <el-tooltip v-if="!isPagesDemo" content="保存当前时间、区域与网格专题地图" placement="bottom">
          <el-button class="export-button" @click="saveMapImage">
            <el-icon><Download /></el-icon>
            保存地图图片
          </el-button>
        </el-tooltip>
      </div>
    </header>

    <div v-if="dashboardResource.status.value === 'loading'" class="dashboard-state" role="status">
      <el-icon class="is-loading"><Refresh /></el-icon>
      <span>{{ isPagesDemo ? '正在加载天河区精选季度处理数据…' : '正在汇总当前时间片的正式风险、热点与决策事实…' }}</span>
    </div>
    <div
      v-else-if="dashboardResource.status.value !== 'ready'"
      class="dashboard-state dashboard-state--blocking"
      :role="dashboardResource.status.value === 'error' ? 'alert' : 'status'"
    >
      <strong>{{ dashboardResource.status.value === 'empty' ? '当前筛选暂无首页数据' : '首页数据暂不可用' }}</strong>
      <span>{{ dashboardResource.message.value ?? '请稍后重试，或切换其他年份、季度与区域。' }}</span>
      <el-button v-if="dashboardResource.status.value === 'error'" @click="loadDashboardPage">重新加载</el-button>
    </div>

    <template v-if="page && dashboardResource.status.value === 'ready'">
      <div
        v-if="poiCatalogResource.status.value === 'error' || poiCatalogResource.status.value === 'offline'"
        class="dashboard-poi-state dashboard-poi-state--error"
        role="alert"
      >
        <span>场所目录加载失败：{{ poiCatalogResource.message.value ?? '请稍后重试' }}</span>
        <el-button @click="loadPoiCatalog">重试场所目录</el-button>
      </div>
      <div v-if="poiLocateError" class="dashboard-poi-state dashboard-poi-state--error" role="alert">
        {{ poiLocateError }}
      </div>

      <div class="dashboard-grid dashboard-grid--map" data-primary-landmark="risk-map">
        <DashboardMapPanel
          ref="dashboardMap"
          :map="page.map"
          :period-label="page.periodLabel"
          :selected-grid-id="spatialContext.selectedGridId"
          :selected-poi="selectedPoi"
          :poi-catalog="poiCatalogResource.data.value"
          :poi-status="poiCatalogResource.status.value"
          :poi-message="poiCatalogResource.message.value"
          :region-id="spatialContext.selectedRegionId"
          @select-grid="selectGrid"
          @select-poi="selectPoi"
          @clear-poi="clearSelectedPoi"
          @retry-poi="loadPoiCatalog"
        />
        <aside class="dashboard-grid__side surface-card" data-home-overview-rail aria-label="风险摘要与区县排行">
          <section class="dashboard-side-section dashboard-side-summary" aria-labelledby="dashboard-overview-title">
            <div class="dashboard-section-heading">
              <h2 id="dashboard-overview-title">关键风险指标</h2>
            </div>
            <div class="metrics-grid" data-metric-layout="four-column" aria-label="核心风险指标">
              <MetricCard v-for="metric in metrics" :key="metric.id" :metric="metric" />
            </div>
          </section>
          <section v-if="selectedPoi" class="dashboard-side-section" data-home-poi-context="true" aria-label="场所与网格上下文">
            <DashboardPoiSummary
              :poi="selectedPoi"
            />
          </section>
          <section class="dashboard-side-section" aria-label="当前选中网格风险摘要">
            <DashboardGridSummary
              :grid="selectedGrid"
              :year="selectedYear"
              :quarter="selectedQuarter"
              :period-label="page.periodLabel"
              :to="isPagesDemo ? null : spatialRoute('/risk')"
              :show-priority="!isPagesDemo"
            />
          </section>
          <section class="dashboard-side-section" aria-label="热点暴露区县排行">
            <RiskRankingCard
              :regions="page.ranking.slice(0, 3)"
              :title="isPagesDemo ? '天河区热点暴露' : undefined"
            />
          </section>
        </aside>
      </div>

    </template>
  </div>
</template>

<style scoped>
.dashboard-page { min-width: 0; }
.dashboard-header { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: var(--space-6); }
.dashboard-header h1 { font-family: Georgia, 'Noto Serif SC', serif; font-size: clamp(25px, 2.2vw, 34px); font-weight: 500; line-height: 1.2; }
.dashboard-header__filters { display: flex; flex: 0 0 auto; align-items: center; gap: var(--space-2); }
.region-select { width: 126px; }
.year-select { width: 102px; }
.quarter-select { width: 88px; }
.export-button { min-height: 34px; color: var(--color-primary-dark); border-color: var(--color-border); background: var(--color-surface); }
.dashboard-state { display: flex; min-height: 72px; align-items: center; justify-content: center; gap: 8px; margin-top: var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-md); color: var(--color-text-secondary); background: var(--color-surface); }
.dashboard-state--blocking { min-height: 240px; flex-direction: column; }
.dashboard-state--blocking strong { color: var(--color-text-primary); }
.dashboard-side-summary { min-width: 0; }
.dashboard-section-heading { margin-bottom: var(--space-2); }
.dashboard-section-heading h2 { font-size: 16px; font-weight: 700; }
.metrics-grid { display: grid; min-width: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.dashboard-grid { display: grid; min-width: 0; grid-template-columns: minmax(0, 1.25fr) minmax(420px, .9fr); gap: var(--space-3); margin-top: var(--space-3); }
.dashboard-grid--map { margin-top: var(--space-4); }
.dashboard-grid__side { display: flex; min-width: 0; flex-direction: column; gap: 0; overflow: hidden; }
.dashboard-side-section { min-width: 0; padding: var(--space-4); }
.dashboard-grid__side > .dashboard-side-section + .dashboard-side-section { border-top: 1px solid var(--color-border-light); }
.dashboard-poi-state { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: var(--space-3); padding: 8px 11px; border: 1px solid #ecd7a0; border-radius: var(--radius-sm); color: #7d5a1a; background: #fff8e6; font-size: 11px; }
.dashboard-poi-state--error { border-color: #e4b3ad; color: #8a3d36; background: #fff5f3; }
@media (max-width: 1360px) {
  .dashboard-grid { grid-template-columns: minmax(0, 1.25fr) minmax(400px, .9fr); }
}
@media (max-width: 980px) {
  .dashboard-header { align-items: flex-start; flex-direction: column; }
  .dashboard-header__filters { width: 100%; flex-wrap: wrap; }
  .dashboard-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 600px) {
  .metrics-grid { grid-template-columns: minmax(0, 1fr); }
  .region-select, .year-select, .quarter-select { min-width: 0; flex: 1 1 96px; width: auto; }
  .export-button { flex: 1 1 100%; }
}
</style>
