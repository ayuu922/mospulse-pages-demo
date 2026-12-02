<script setup lang="ts">
import { RefreshRight } from '@element-plus/icons-vue'
import type {
  MapServiceEntryVM,
  ServiceHealthStatusVM,
} from '@/types/viewModels/dataManagement'

defineProps<{
  services: MapServiceEntryVM[]
  checkingServiceId: string | null
}>()

defineEmits<{
  healthCheck: [service: MapServiceEntryVM]
}>()

type TagType = 'success' | 'warning' | 'danger' | 'info' | 'primary'

const healthMeta: Record<ServiceHealthStatusVM, { label: string; type: TagType }> = {
  healthy: { label: '健康', type: 'success' },
  checking: { label: '待检查', type: 'warning' },
  unavailable: { label: '未接入', type: 'info' },
}
</script>

<template>
  <div class="service-table">
    <el-table :data="services" row-key="id" table-layout="fixed" scrollbar-always-on>
      <el-table-column label="服务名称" min-width="230" fixed="left">
        <template #default="{ row }: { row: MapServiceEntryVM }">
          <div class="service-name"><strong>{{ row.name }}</strong><small>{{ row.endpointLabel }}</small></div>
        </template>
      </el-table-column>
      <el-table-column prop="serviceType" label="服务类型" width="120" />
      <el-table-column prop="layerCount" label="图层数" width="90" />
      <el-table-column label="健康状态" width="110">
        <template #default="{ row }: { row: MapServiceEntryVM }">
          <el-tag :type="healthMeta[row.healthStatus].type" effect="light" round>
            {{ healthMeta[row.healthStatus].label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="updatedAt" label="更新时间" width="170" />
      <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }: { row: MapServiceEntryVM }">
          <el-button
            link
            type="primary"
            :loading="checkingServiceId === row.id"
            @click="$emit('healthCheck', row)"
          >
            <el-icon v-if="checkingServiceId !== row.id"><RefreshRight /></el-icon>
            健康检查
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped>
.service-table {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
}

.service-table :deep(.el-table) {
  --el-table-border-color: var(--color-border-light);
  --el-table-header-bg-color: #f1f6f4;
  --el-table-row-hover-bg-color: #f5faf8;
  color: var(--color-text-regular);
}

.service-table :deep(.el-table th.el-table__cell) {
  color: var(--color-text-secondary);
  font-size: 11px;
}

.service-table :deep(.el-table td.el-table__cell) {
  height: 62px;
  font-size: 12px;
}

.service-name {
  display: grid;
}

.service-name strong {
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 700;
}

.service-name small {
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 10px;
}

.service-table :deep(.el-tag) {
  min-width: 58px;
  justify-content: center;
  border: 0;
  font-size: 10px;
}

.service-table .el-button {
  font-size: 11px;
}

.service-table .el-icon {
  margin-right: 3px;
}
</style>
