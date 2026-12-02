<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Document, InfoFilled, Loading, Refresh, Search } from '@element-plus/icons-vue'
import { dataAdapter as activeDataAdapter } from '@/adapters'
import { useAdapterResource } from '@/composables/useAdapterResource'
import type { DataCenterPageVM, DataCenterResourceVM } from '@/types/viewModels/dataCenter'

type CenterTab = 'resources' | 'dictionary' | 'quality' | 'capabilities'

const activeTab = ref<CenterTab>('resources')
const searchKeyword = ref('')
const selectedCategory = ref('')
const selectedResource = ref<DataCenterResourceVM | null>(null)
const resourceDrawerVisible = ref(false)
const drawerMode = ref<'details' | 'fields'>('details')

const {
  data: pageData,
  status: adapterStatus,
  message: adapterMessage,
  execute: loadDataCenter,
} = useAdapterResource<void, DataCenterPageVM>(() => activeDataAdapter.loadDataCenter())

const filteredResources = computed(() => {
  const keyword = searchKeyword.value.trim().toLocaleLowerCase()
  return (pageData.value?.resources ?? []).filter((resource) => {
    const matchesKeyword = !keyword
      || resource.name.toLocaleLowerCase().includes(keyword)
      || resource.description.toLocaleLowerCase().includes(keyword)
      || resource.id.toLocaleLowerCase().includes(keyword)
    const matchesCategory = !selectedCategory.value || resource.category === selectedCategory.value
    return matchesKeyword && matchesCategory
  })
})

const adapterStateTitle = computed(() =>
  adapterStatus.value === 'offline' ? '数据资源目录当前离线' : '数据资源目录加载失败',
)

const qualityPassCount = computed(
  () => pageData.value?.qualitySummary.filter((item) => item.status === 'PASS').length ?? 0,
)
const qualityFailCount = computed(
  () => (pageData.value?.qualitySummary.length ?? 0) - qualityPassCount.value,
)

function qualityStatusLabel(status: string) {
  return status === 'PASS' ? '通过' : '未通过'
}

function openResource(resource: DataCenterResourceVM, mode: 'details' | 'fields') {
  selectedResource.value = resource
  drawerMode.value = mode
  resourceDrawerVisible.value = true
}

function resetFilters() {
  searchKeyword.value = ''
  selectedCategory.value = ''
}

onMounted(() => {
  void loadDataCenter()
})
</script>

<template>
  <div class="data-center-page">
    <header class="page-header">
      <h1>{{ pageData?.title ?? '数据资源与质量中心' }}</h1>
      <div class="page-header__actions">
        <el-button
          :loading="adapterStatus === 'loading' && !pageData"
          @click="loadDataCenter()"
        >
          <el-icon v-if="!(adapterStatus === 'loading' && !pageData)"><Refresh /></el-icon>
          刷新目录
        </el-button>
      </div>
    </header>

    <div
      v-if="adapterStatus === 'loading' && !pageData"
      class="page-resource-state page-resource-state--loading"
      role="status"
    >
      <el-icon class="is-loading"><Loading /></el-icon>
      <div>
        <strong>正在读取正式数据目录</strong>
        <span>正在加载资源摘要、字段字典和质量校验信息。</span>
      </div>
    </div>

    <el-empty
      v-else-if="adapterStatus === 'empty'"
      class="page-resource-state"
      description="当前没有可展示的数据目录"
      :image-size="80"
    />

    <el-alert
      v-else-if="adapterStatus === 'error' || adapterStatus === 'offline'"
      class="page-resource-alert"
      :type="adapterStatus === 'offline' ? 'warning' : 'error'"
      :title="adapterStateTitle"
      :description="adapterMessage ?? '请检查正式数据目录资产是否已生成。'"
      show-icon
      :closable="false"
    >
      <template #default>
        <el-button size="small" @click="loadDataCenter()">重新加载</el-button>
      </template>
    </el-alert>

    <template v-if="pageData">
      <section class="summary-grid" aria-label="正式数据目录摘要">
        <article class="summary-card">
          <span>资源项</span>
          <strong>{{ pageData.summary.resourceCount.toLocaleString() }}</strong>
        </article>
        <article class="summary-card">
          <span>记录总量</span>
          <strong>{{ pageData.summary.totalRecords.toLocaleString() }}</strong>
        </article>
        <article class="summary-card">
          <span>统一网格</span>
          <strong>{{ pageData.summary.gridCount.toLocaleString() }}</strong>
        </article>
        <article class="summary-card summary-card--quality">
          <span>质量校验</span>
          <strong>{{ qualityPassCount }} 通过 · {{ qualityFailCount }} 未通过</strong>
        </article>
      </section>

      <section class="center-workspace surface-card">
        <el-tabs v-model="activeTab" class="center-tabs">
          <el-tab-pane name="resources">
            <template #label><span>资源目录</span><em>{{ filteredResources.length }}</em></template>
            <div class="resource-toolbar">
              <div class="resource-filters">
                <el-input v-model="searchKeyword" clearable placeholder="搜索资源名称或说明" class="name-filter">
                  <template #prefix><el-icon><Search /></el-icon></template>
                </el-input>
                <el-select v-model="selectedCategory" clearable placeholder="全部类别" class="category-filter">
                  <el-option
                    v-for="group in pageData.categoryOptions"
                    :key="group.id"
                    :label="group.label"
                    :value="group.id"
                  />
                </el-select>
                <el-button text @click="resetFilters">清除筛选</el-button>
              </div>
              <span class="resource-count">共 {{ filteredResources.length }} 项</span>
            </div>

            <div class="resource-table">
              <el-table :data="filteredResources" row-key="id" table-layout="fixed" scrollbar-always-on>
                <el-table-column label="资源名称" min-width="245" fixed="left">
                  <template #default="{ row }: { row: DataCenterResourceVM }">
                    <div class="resource-name"><strong>{{ row.name }}</strong><small>{{ row.description }}</small></div>
                  </template>
                </el-table-column>
                <el-table-column prop="categoryLabel" label="类别" width="118" />
                <el-table-column prop="dataRoleLabel" label="数据角色" width="112" />
                <el-table-column prop="timeRange" label="时间范围" width="185" />
                <el-table-column label="记录数" width="105" align="right">
                  <template #default="{ row }: { row: DataCenterResourceVM }">{{ row.recordCount.toLocaleString() }}</template>
                </el-table-column>
                <el-table-column label="质量" width="88">
                  <template #default="{ row }: { row: DataCenterResourceVM }">
                    <el-tag :type="row.qualityStatus === 'PASS' ? 'success' : 'danger'" effect="light" round>
                      {{ qualityStatusLabel(row.qualityStatus) }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="查看" width="138" fixed="right">
                  <template #default="{ row }: { row: DataCenterResourceVM }">
                    <el-button link type="primary" @click="openResource(row, 'details')">
                      <el-icon><InfoFilled /></el-icon>详情
                    </el-button>
                    <el-button link type="primary" @click="openResource(row, 'fields')">
                      <el-icon><Document /></el-icon>字段
                    </el-button>
                  </template>
                </el-table-column>
                <template #empty><el-empty description="没有符合筛选条件的资源" :image-size="72" /></template>
              </el-table>
            </div>
          </el-tab-pane>

          <el-tab-pane name="dictionary">
            <template #label><span>字段字典</span><em>{{ pageData.dataDictionary.length }}</em></template>
            <el-table :data="pageData.dataDictionary" row-key="dataset-field" table-layout="fixed" class="dictionary-table">
              <el-table-column prop="dataset" label="数据集" width="210" />
              <el-table-column prop="field" label="字段" width="190" />
              <el-table-column prop="displayName" label="中文名称" width="180" />
              <el-table-column prop="dataType" label="类型" width="105" />
              <el-table-column prop="unit" label="单位" width="125" />
              <el-table-column prop="temporalRole" label="时间角色" width="180" />
              <el-table-column prop="description" label="业务含义" min-width="330" />
            </el-table>
          </el-tab-pane>

          <el-tab-pane name="quality">
            <template #label><span>质量校验</span><em>{{ pageData.qualitySummary.length }}</em></template>
            <div class="quality-panel">
              <el-table :data="pageData.qualitySummary" row-key="id" table-layout="fixed">
                <el-table-column prop="label" label="检查项" width="220" />
                <el-table-column label="状态" width="110">
                  <template #default="{ row }">
                    <el-tag :type="row.status === 'PASS' ? 'success' : 'danger'" effect="light" round>{{ qualityStatusLabel(row.status) }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="detail" label="结果" min-width="360" />
                <el-table-column prop="source" label="依据" width="270" />
              </el-table>
            </div>
          </el-tab-pane>

          <el-tab-pane name="capabilities">
            <template #label><span>能力边界</span><em>{{ pageData.systemCapabilities.length }}</em></template>
            <div class="capability-grid">
              <article v-for="capability in pageData.systemCapabilities" :key="capability.id" class="capability-card">
                <div class="capability-card__head">
                  <strong>{{ capability.label }}</strong>
                  <el-tag
                    :type="capability.status === 'enabled' ? 'success' : capability.status === 'not_configured' ? 'warning' : 'info'"
                    effect="light"
                    round
                  >{{ capability.statusLabel }}</el-tag>
                </div>
                <p>{{ capability.detail }}</p>
              </article>
            </div>
          </el-tab-pane>
        </el-tabs>
      </section>
    </template>

    <el-drawer v-model="resourceDrawerVisible" :title="`${drawerMode === 'details' ? '资源详情' : '字段字典'}${selectedResource ? ` · ${selectedResource.name}` : ''}`" size="min(92vw, 620px)" destroy-on-close>
      <template v-if="selectedResource">
        <div v-if="drawerMode === 'details'" class="resource-detail">
          <p>{{ selectedResource.description }}</p>
          <el-descriptions :column="1" border>
            <el-descriptions-item label="数据类别">{{ selectedResource.categoryLabel }}</el-descriptions-item>
            <el-descriptions-item label="数据角色">{{ selectedResource.dataRoleLabel }}</el-descriptions-item>
            <el-descriptions-item label="时间角色">{{ selectedResource.timeRoleLabel }}</el-descriptions-item>
            <el-descriptions-item label="时间范围">{{ selectedResource.timeRange }}</el-descriptions-item>
            <el-descriptions-item label="空间范围">{{ selectedResource.spatialScope }}</el-descriptions-item>
            <el-descriptions-item label="记录数">{{ selectedResource.recordCount.toLocaleString() }}</el-descriptions-item>
            <el-descriptions-item label="主键">{{ selectedResource.primaryKeyLabel }}</el-descriptions-item>
            <el-descriptions-item label="格式">{{ selectedResource.format }}</el-descriptions-item>
            <el-descriptions-item label="来源">{{ selectedResource.source }}</el-descriptions-item>
            <el-descriptions-item label="使用页面">{{ selectedResource.usedBy.join('、') }}</el-descriptions-item>
            <el-descriptions-item label="质量状态">{{ qualityStatusLabel(selectedResource.qualityStatus) }}</el-descriptions-item>
          </el-descriptions>
          <div v-if="selectedResource.limitations.length" class="limitations">
            <strong>限制说明</strong>
            <ul><li v-for="limitation in selectedResource.limitations" :key="limitation">{{ limitation }}</li></ul>
          </div>
        </div>
        <el-table v-else :data="selectedResource.fields" row-key="field" border table-layout="fixed">
          <el-table-column prop="field" label="字段" width="165" />
          <el-table-column prop="displayName" label="中文名称" width="145" />
          <el-table-column prop="dataType" label="类型" width="100" />
          <el-table-column prop="unit" label="单位" width="100" />
          <el-table-column prop="description" label="业务含义" min-width="260" />
        </el-table>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
.data-center-page { min-width: 0; }
.page-header { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: var(--space-6); }
.page-header h1 { color: var(--color-text-primary); font-family: Georgia, 'Noto Serif SC', serif; font-size: clamp(25px, 2.2vw, 34px); font-weight: 500; line-height: 1.2; }
.page-header__actions { display: flex; flex: 0 0 auto; align-items: center; gap: var(--space-2); }
.page-resource-state { display: grid; min-height: 210px; place-items: center; margin-top: var(--space-3); border: 1px solid var(--color-border-light); border-radius: var(--radius-md); background: rgba(255, 254, 250, 0.72); }
.page-resource-state--loading { grid-template-columns: auto minmax(0, 320px); align-content: center; justify-content: center; gap: var(--space-3); color: var(--color-primary); }
.page-resource-state--loading > .el-icon { font-size: 24px; }
.page-resource-state--loading > div { display: grid; gap: 4px; }
.page-resource-state--loading strong { color: var(--color-text-primary); font-size: 13px; }
.page-resource-state--loading span { color: var(--color-text-secondary); font-size: 10px; line-height: 1.6; }
.page-resource-alert { margin-top: var(--space-3); }
.summary-grid { display: grid; min-width: 0; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-3); margin-top: var(--space-3); }
.summary-card { display: grid; min-height: 88px; align-content: center; gap: 6px; padding: 14px 16px; border: 1px solid var(--color-border-light); border-radius: var(--radius-md); background: rgba(255, 254, 250, 0.78); }
.summary-card span { color: var(--color-text-secondary); font-size: 12px; }
.summary-card strong { color: var(--color-primary-dark); font-family: var(--font-family-numeric); font-size: 24px; line-height: 1.1; }
.summary-card--quality strong { font-size: 17px; }
.summary-card--quality strong { color: #2d9070; }
.center-workspace { min-width: 0; margin-top: var(--space-3); padding: var(--space-4) var(--space-5) var(--space-5); border-radius: var(--radius-md); }
.center-tabs :deep(.el-tabs__header) { margin-bottom: var(--space-4); }
.center-tabs :deep(.el-tabs__item) { display: inline-flex; align-items: center; gap: 7px; height: 42px; color: var(--color-text-regular); font-size: 13px; }
.center-tabs :deep(.el-tabs__item.is-active) { color: var(--color-primary); font-weight: 700; }
.center-tabs :deep(.el-tabs__active-bar) { background: var(--color-primary); }
.center-tabs :deep(.el-tabs__item em) { display: inline-grid; min-width: 20px; height: 20px; place-items: center; padding: 0 5px; border-radius: 999px; color: var(--color-text-secondary); background: #eef3f1; font-family: var(--font-family-numeric); font-size: 10px; font-style: normal; }
.resource-toolbar { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: var(--space-4); padding: 2px 0 var(--space-4); }
.resource-filters { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
.name-filter { width: 270px; }
.category-filter { width: 165px; }
.resource-count { color: var(--color-text-secondary); font-family: var(--font-family-numeric); font-size: 11px; white-space: nowrap; }
.resource-table { min-width: 0; overflow: hidden; border: 1px solid var(--color-border-light); border-radius: var(--radius-md); }
.resource-table :deep(.el-table), .dictionary-table :deep(.el-table) { --el-table-border-color: var(--color-border-light); --el-table-header-bg-color: #f1f6f4; --el-table-row-hover-bg-color: #f5faf8; color: var(--color-text-regular); }
.resource-table :deep(.el-table th.el-table__cell), .dictionary-table :deep(.el-table th.el-table__cell) { color: var(--color-text-secondary); font-size: 11px; font-weight: 600; }
.resource-table :deep(.el-table td.el-table__cell), .dictionary-table :deep(.el-table td.el-table__cell) { height: 58px; font-size: 12px; }
.resource-name { display: grid; min-width: 0; }
.resource-name strong { overflow: hidden; color: var(--color-text-primary); font-size: 12px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.resource-name small { overflow: hidden; margin-top: 3px; color: var(--color-text-secondary); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.resource-table :deep(.el-tag), .quality-panel :deep(.el-tag) { min-width: 50px; justify-content: center; border: 0; font-size: 10px; }
.quality-panel { display: grid; gap: var(--space-3); }
.capability-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
.capability-card { display: grid; gap: 9px; min-height: 108px; padding: 15px; border: 1px solid var(--color-border-light); border-radius: var(--radius-md); background: rgba(255, 254, 250, 0.78); }
.capability-card__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.capability-card__head strong { color: var(--color-text-primary); font-size: 12px; }
.capability-card p { margin: 0; color: var(--color-text-secondary); font-size: 11px; line-height: 1.6; }
.resource-detail > p { margin-bottom: var(--space-4); color: var(--color-text-secondary); font-size: 12px; line-height: 1.7; }
.limitations { margin-top: var(--space-4); padding: 12px 14px; border-radius: var(--radius-sm); background: #fff8ed; }
.limitations strong { color: #996117; font-size: 12px; }
.limitations ul { margin: 7px 0 0 18px; padding: 0; color: #7d6a4d; font-size: 11px; line-height: 1.7; }
@media (max-width: 1200px) { .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .capability-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) { .page-header { align-items: flex-start; flex-direction: column; } .center-workspace { padding: var(--space-3); } .resource-toolbar { align-items: stretch; flex-direction: column; } .resource-filters { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .name-filter { width: auto; grid-column: 1 / -1; } .category-filter { width: auto; } .resource-count { align-self: flex-end; } }
@media (max-width: 520px) { .summary-grid, .capability-grid { grid-template-columns: minmax(0, 1fr); } .center-tabs :deep(.el-tabs__nav-wrap) { overflow-x: auto; } .center-tabs :deep(.el-tabs__nav) { white-space: nowrap; } }
</style>
