<script setup lang="ts">
import type {
  ProcessingTaskStatusVM,
  ProcessingTaskVM,
} from '@/types/viewModels/dataManagement'

defineProps<{
  tasks: ProcessingTaskVM[]
}>()

type TagType = 'success' | 'warning' | 'danger' | 'info' | 'primary'

const statusMeta: Record<ProcessingTaskStatusVM, { label: string; type: TagType }> = {
  completed: { label: '已完成', type: 'success' },
  running: { label: '运行中', type: 'primary' },
  queued: { label: '排队中', type: 'info' },
  failed: { label: '失败', type: 'danger' },
}
</script>

<template>
  <div class="task-table">
    <el-table :data="tasks" row-key="id" table-layout="fixed" scrollbar-always-on>
      <el-table-column label="任务名称" min-width="220" fixed="left">
        <template #default="{ row }: { row: ProcessingTaskVM }">
          <div class="task-name"><strong>{{ row.name }}</strong><small>{{ row.resourceName }}</small></div>
        </template>
      </el-table-column>
      <el-table-column label="进度" min-width="240">
        <template #default="{ row }: { row: ProcessingTaskVM }">
          <el-progress
            :percentage="row.progress"
            :status="row.status === 'failed' ? 'exception' : row.status === 'completed' ? 'success' : undefined"
            :stroke-width="7"
          />
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }: { row: ProcessingTaskVM }">
          <el-tag :type="statusMeta[row.status].type" effect="light" round>
            {{ statusMeta[row.status].label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="startedAt" label="开始时间" width="160" />
      <el-table-column prop="updatedAt" label="更新时间" width="160" />
    </el-table>
  </div>
</template>

<style scoped>
.task-table {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
}

.task-table :deep(.el-table) {
  --el-table-border-color: var(--color-border-light);
  --el-table-header-bg-color: #f1f6f4;
  --el-table-row-hover-bg-color: #f5faf8;
  color: var(--color-text-regular);
}

.task-table :deep(.el-table th.el-table__cell) {
  color: var(--color-text-secondary);
  font-size: 11px;
}

.task-table :deep(.el-table td.el-table__cell) {
  height: 62px;
  font-size: 12px;
}

.task-name {
  display: grid;
}

.task-name strong {
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 700;
}

.task-name small {
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 10px;
}

.task-table :deep(.el-progress__text) {
  min-width: 38px;
  font-family: var(--font-family-numeric);
  font-size: 11px !important;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.task-table :deep(.el-tag) {
  min-width: 58px;
  justify-content: center;
  border: 0;
  font-size: 10px;
}
</style>
