<script setup lang="ts">
import { computed } from 'vue'
import type { GridDetailVM } from '@/types/viewModels/map'
import type { DetailGroupVM, DetailItemVM } from '@/types/viewModels/common'
import { Aim, LocationInformation } from '@element-plus/icons-vue'

const props = defineProps<{
  detail: GridDetailVM | null
}>()

function findDetailItem(groups: readonly DetailGroupVM[], id: string): DetailItemVM | undefined {
  for (const group of groups) {
    const item = group.items.find((candidate) => candidate.id === id)
    if (item) return item
  }
  return undefined
}

const primaryDetailIds = ['grid-id', 'district', 'year', 'quarter', 'risk-level', 'rmax'] as const
const primaryLabelOverrides: Partial<Record<(typeof primaryDetailIds)[number], string>> = {
  'grid-id': '网格编号',
}

const detailLabelOverrides: Record<string, string> = {
  'point-count': '监测点数量',
  'temperature': '平均气温',
  'relative-humidity': '平均相对湿度',
  'precipitation': '月均降水量',
  'fvc': '植被覆盖度',
  'population-count': '网格人口（2023）',
  'population-density': '人口密度',
  'access-distance': '距最近道路',
  'access-cost': '道路可达时间',
  'road-length': '网格道路长度',
  'road-density': '道路密度',
  'ground-impervious': '不透水地面',
  'ground-permeable': '透水地面',
  'infrastructure-light': '轻型基础设施',
  'shelters': '遮蔽物',
  'structure-general': '一般建筑结构',
  'structure-high-risk': '高风险建筑结构',
  'vegetation-high': '高层植被',
  'vegetation-low': '低层植被',
  'waste-containers': '垃圾容器',
  'water-accumulated': '积水',
  'water-artificial': '人工水体',
  'water-natural': '自然水体',
}

const detailUnitOverrides: Record<string, string> = {
  'mm/month': '毫米/月',
  'person/grid': '人/网格',
  'person/km²': '人/平方公里',
  'km/km²': '公里/平方公里',
  'access-distance': '米',
  'access-cost': '小时',
  'road-length': '公里',
}

function toDisplayDetailItem(item: DetailItemVM): DetailItemVM {
  return {
    ...item,
    label: detailLabelOverrides[item.id] ?? item.label,
    unit: item.unit
      ? detailUnitOverrides[item.id] ?? detailUnitOverrides[item.unit] ?? item.unit
      : item.unit,
  }
}

function getPrimaryDetailFacts(detail: GridDetailVM | null): DetailItemVM[] {
  if (!detail) return []
  return primaryDetailIds
    .map((id) => findDetailItem(detail.groups, id))
    .filter((item): item is DetailItemVM => Boolean(item))
    .map((item) => toDisplayDetailItem({
      ...item,
      label: primaryLabelOverrides[item.id as (typeof primaryDetailIds)[number]] ?? item.label,
    }))
}

function getSecondaryDetailGroups(detail: GridDetailVM | null): DetailGroupVM[] {
  if (!detail) return []
  const primaryIds = new Set(primaryDetailIds)
  return detail.groups
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => !primaryIds.has(item.id as (typeof primaryDetailIds)[number]))
        .map(toDisplayDetailItem),
    }))
    .filter((group) => group.items.length > 0)
}

const primaryFacts = computed(() => getPrimaryDetailFacts(props.detail))
const secondaryGroups = computed(() => getSecondaryDetailGroups(props.detail))
</script>

<template>
  <aside class="grid-detail surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">网格数据详情</h2>
      </div>
      <el-icon class="grid-detail__heading-icon"><Aim /></el-icon>
    </div>

    <div v-if="props.detail" class="grid-detail__body">
      <div class="grid-identity">
        <div class="grid-identity__icon">
          <el-icon><LocationInformation /></el-icon>
        </div>
        <div>
          <strong>{{ props.detail.title }}</strong>
        </div>
        <div v-if="props.detail.badges.length" class="grid-badges">
          <i
            v-for="badge in props.detail.badges"
            :key="badge.id"
            :class="`badge--${badge.tone}`"
          >
            {{ badge.label }}
          </i>
        </div>
      </div>

      <dl class="grid-detail__primary-facts" aria-label="网格关键结果">
        <div
          v-for="item in primaryFacts"
          :key="item.id"
          :data-primary-detail-fact="item.id"
        >
          <dt class="grid-detail__primary-label">{{ item.label }}</dt>
          <dd class="numeric grid-detail__primary-value">
            {{ item.value }}<small v-if="item.unit">{{ item.unit }}</small>
          </dd>
        </div>
      </dl>

      <!-- 保留 detail.groups 中未提升到主事实区的全部分析字段。 -->
      <section
        v-for="group in secondaryGroups"
        :key="group.id"
        :data-secondary-detail-group="group.id"
      >
        <h3>{{ group.title }}</h3>
        <dl class="detail-list">
          <div v-for="item in group.items" :key="item.id">
            <dt>{{ item.label }}</dt>
            <dd
              class="numeric"
              :class="{ 'numeric--strong': item.emphasis }"
            >
              {{ item.value }}<small v-if="item.unit">{{ item.unit }}</small>
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <el-empty v-else description="当前时间片没有可选网格" :image-size="76" />
  </aside>
</template>

<style scoped>
.grid-detail {
  display: flex;
  min-width: 0;
  min-height: 560px;
  max-height: 560px;
  flex-direction: column;
  overflow: hidden;
  padding: var(--space-5);
  border-radius: var(--radius-md);
}

.grid-detail__heading-icon {
  color: var(--color-primary);
  font-size: 22px;
}

/*
 * 详情字段明显多于地图可视高度，采用卡片内部滚动可避免 1366×900 下拉长地图同行，
 * 同时让右侧内容不会越过容器边界。
 */
.grid-detail__body {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  margin: var(--space-4) -5px 0 0;
  padding-right: 5px;
  scrollbar-color: rgba(8, 127, 114, 0.32) transparent;
  scrollbar-width: thin;
}

.grid-identity {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  background: #f6faf8;
}

.grid-identity__icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 9px;
  color: var(--color-primary);
  background: var(--color-primary-soft);
}

.grid-identity > div:nth-child(2) {
  display: grid;
  min-width: 0;
}

.grid-identity strong {
  overflow: hidden;
  margin-top: 2px;
  color: var(--color-text-primary);
  font-family: var(--font-family-numeric);
  font-size: 18px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-badges {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}

.grid-badges i {
  padding: 4px 7px;
  border-radius: 999px;
  font-size: 14px;
  font-style: normal;
  white-space: nowrap;
}

.grid-badges .badge--success {
  color: #19745f;
  background: #e4f3ee;
}

.grid-badges .badge--warning {
  color: #8b741c;
  background: #f8f1d4;
}

.grid-badges .badge--primary {
  color: #aa5a20;
  background: #fff0e3;
}

.grid-badges .badge--danger {
  color: #c84740;
  background: #fee9e7;
}

.grid-badges .badge--neutral {
  color: var(--color-text-regular);
  background: #eef2f0;
}

.grid-detail__primary-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 var(--space-4);
  margin: var(--space-4) 0 0;
  padding: var(--space-3) 0;
  border-top: 1px solid var(--color-border-light);
  border-bottom: 1px solid var(--color-border-light);
}

.grid-detail__primary-facts > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: var(--space-2);
  padding: 8px 0;
}

.grid-detail__primary-facts dt,
.grid-detail__primary-value {
  font-size: 14px;
  line-height: 1.4;
}

.grid-detail__primary-facts dt {
  color: var(--color-text-secondary);
  font-weight: 500;
}

.grid-detail__primary-value {
  margin: 0;
  color: var(--color-text-primary);
  font-weight: 600;
  text-align: right;
}

.grid-detail h3 {
  margin-top: var(--space-4);
  color: var(--color-text-primary);
  font-size: 18px;
}

.detail-list {
  display: grid;
  margin: var(--space-2) 0 0;
}

.detail-list > div {
  display: grid;
  grid-template-columns: 94px minmax(0, 1fr);
  align-items: start;
  gap: var(--space-3);
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border-light);
}

.detail-list dt {
  color: var(--color-text-secondary);
  font-size: 14px;
}

.detail-list dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-primary);
  font-size: 14px;
  text-align: right;
}

.numeric,
.environment-grid strong {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.numeric--strong {
  color: var(--color-primary) !important;
  font-size: 28px !important;
  font-weight: 700;
}

.numeric small,
.grid-detail__primary-value small {
  margin-left: 3px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: inherit;
  font-weight: inherit;
}

.environment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-top: var(--space-2);
}

.environment-grid > div {
  display: grid;
  min-width: 0;
  gap: 3px;
  padding: 8px;
  border: 1px solid var(--color-border-light);
  border-radius: 7px;
  background: #f7faf8;
}

.environment-grid span {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.environment-grid strong {
  color: var(--color-primary-dark);
  font-size: 14px;
}

@media (max-width: 1080px) {
  .grid-detail {
    min-height: 0;
    max-height: 520px;
  }
}
</style>
