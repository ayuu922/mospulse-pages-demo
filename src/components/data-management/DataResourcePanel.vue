<script setup lang="ts">
import { computed, reactive } from 'vue'
import { Connection, Document, MagicStick, Search, View } from '@element-plus/icons-vue'
import type {
  DataCategoryVM,
  DataResourceStatusVM,
  DataResourceVM,
  ResourceOperationVM,
} from '@/types/viewModels/dataManagement'

const props = defineProps<{
  resources: DataResourceVM[]
  categories: DataCategoryVM[]
}>()

const emit = defineEmits<{
  action: [operation: ResourceOperationVM, resource: DataResourceVM]
}>()

type StatusFilter = DataResourceStatusVM | ''
type TagType = 'success' | 'warning' | 'danger' | 'info' | 'primary'

const filters = reactive<{
  name: string
  category: DataCategoryVM | ''
  status: StatusFilter
}>({
  name: '',
  category: '',
  status: '',
})

const statusMeta: Record<DataResourceStatusVM, { label: string; type: TagType }> = {
  normal: { label: '正常', type: 'success' },
  processing: { label: '处理中', type: 'warning' },
  error: { label: '异常', type: 'danger' },
}

const statusOptions: Array<{ value: DataResourceStatusVM; label: string }> = [
  { value: 'normal', label: '正常' },
  { value: 'processing', label: '处理中' },
  { value: 'error', label: '异常' },
]

const filteredResources = computed(() => {
  const keyword = filters.name.trim().toLocaleLowerCase()

  return props.resources.filter((resource) => {
    const matchesName = !keyword || resource.name.toLocaleLowerCase().includes(keyword)
    const matchesCategory = !filters.category || resource.category === filters.category
    const matchesStatus = !filters.status || resource.status === filters.status
    return matchesName && matchesCategory && matchesStatus
  })
})
</script>

<template>
  <div class="resource-panel">
    <div class="resource-toolbar">
      <div class="resource-toolbar__filters">
        <el-input v-model="filters.name" clearable placeholder="搜索数据名称" class="name-filter">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="filters.category" clearable placeholder="全部类别" class="select-filter">
          <el-option
            v-for="category in categories"
            :key="category"
            :label="category"
            :value="category"
          />
        </el-select>
        <el-select v-model="filters.status" clearable placeholder="全部状态" class="select-filter">
          <el-option
            v-for="status in statusOptions"
            :key="status.value"
            :label="status.label"
            :value="status.value"
          />
        </el-select>
      </div>
      <span class="resource-toolbar__count">共 {{ filteredResources.length }} 项演示资源</span>
    </div>

    <div class="resource-table" aria-label="数据资源列表">
      <el-table :data="filteredResources" row-key="id" table-layout="fixed" scrollbar-always-on>
        <el-table-column label="数据名称" min-width="220" fixed="left">
          <template #default="{ row }: { row: DataResourceVM }">
            <div class="resource-name">
              <strong>{{ row.name }}</strong>
              <small>{{ row.description }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="类别" width="108" />
        <el-table-column prop="format" label="格式" width="112" />
        <el-table-column prop="timeScale" label="时间尺度" width="96" />
        <el-table-column prop="version" label="版本" width="112" />
        <el-table-column label="状态" width="96">
          <template #default="{ row }: { row: DataResourceVM }">
            <el-tag class="status-tag" :type="statusMeta[row.status].type" effect="light" round>
              {{ statusMeta[row.status].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="updatedAt" label="更新时间" width="156" />
        <el-table-column label="操作" width="232" fixed="right">
          <template #default="{ row }: { row: DataResourceVM }">
            <div class="row-actions">
              <el-button link type="primary" @click="emit('action', 'preview', row)">
                <el-icon><View /></el-icon>预览
              </el-button>
              <el-button link type="primary" @click="emit('action', 'details', row)">
                <el-icon><Document /></el-icon>详情
              </el-button>
              <el-button link type="primary" @click="emit('action', 'field-mapping', row)">
                <el-icon><MagicStick /></el-icon>字段映射
              </el-button>
              <el-button link type="primary" @click="emit('action', 'publish', row)">
                <el-icon><Connection /></el-icon>发布
              </el-button>
            </div>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="没有符合筛选条件的数据资源" :image-size="72" />
        </template>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.resource-panel {
  min-width: 0;
}

.resource-toolbar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: 2px 0 var(--space-4);
}

.resource-toolbar__filters {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.name-filter {
  width: 230px;
}

.select-filter {
  width: 142px;
}

.resource-toolbar__count {
  flex: 0 0 auto;
  color: var(--color-text-secondary);
  font-family: var(--font-family-numeric);
  font-size: 11px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.resource-table {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
}

.resource-table :deep(.el-table) {
  --el-table-border-color: var(--color-border-light);
  --el-table-header-bg-color: #f1f6f4;
  --el-table-row-hover-bg-color: #f5faf8;
  color: var(--color-text-regular);
}

.resource-table :deep(.el-table th.el-table__cell) {
  height: 44px;
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: 600;
}

.resource-table :deep(.el-table td.el-table__cell) {
  height: 58px;
  font-size: 12px;
}

.resource-name {
  display: grid;
  min-width: 0;
}

.resource-name strong {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-name small {
  overflow: hidden;
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-tag {
  min-width: 58px;
  justify-content: center;
  border: 0;
  font-size: 10px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}

.row-actions .el-button {
  margin-left: 0;
  padding-inline: 3px;
  font-size: 11px;
}

.row-actions .el-icon {
  margin-right: 2px;
}

@media (max-width: 760px) {
  .resource-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .resource-toolbar__filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .name-filter {
    width: auto;
    grid-column: 1 / -1;
  }

  .select-filter {
    width: auto;
  }

  .resource-toolbar__count {
    align-self: flex-end;
  }
}
</style>
