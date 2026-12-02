<script setup lang="ts">
import { computed } from 'vue'
import { Aim, LocationInformation } from '@element-plus/icons-vue'
import type {
  GiStarClassVM,
  HotspotGridVM,
  LisaClusterCodeVM,
} from '@/types/viewModels/hotspot'

const props = defineProps<{
  grid: HotspotGridVM | null
}>()

const giLabels: Record<GiStarClassVM, string> = {
  hotspot_99: '热点 99%',
  hotspot_95: '热点 95%',
  hotspot_90: '热点 90%',
  not_significant: '不显著',
  coldspot_90: '冷点 90%',
  coldspot_95: '冷点 95%',
  coldspot_99: '冷点 99%',
}

const lisaLabels: Record<LisaClusterCodeVM, string> = {
  HH: '高值—高值聚集',
  LL: '低值—低值聚集',
  HL: '高值空间离群',
  LH: '低值空间离群',
  NS: '不显著',
}

const mode = computed(() => props.grid?.analysisMode ?? 'gi-star')
const categoryLabel = computed(() => {
  if (!props.grid) return '未选择'
  if (mode.value === 'lisa') {
    return props.grid.lisaCluster ? lisaLabels[props.grid.lisaCluster] : '不显著'
  }
  return props.grid.giClass ? giLabels[props.grid.giClass] : '不显著'
})
</script>

<template>
  <aside class="hotspot-detail surface-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">热点网格详情</h2>
      </div>
      <el-icon class="heading-icon"><Aim /></el-icon>
    </div>

    <template v-if="grid">
      <div class="grid-identity">
        <div class="identity-icon"><el-icon><LocationInformation /></el-icon></div>
        <div><span>网格编号</span><strong>{{ grid.id }}</strong></div>
        <i>{{ categoryLabel }}</i>
      </div>

      <dl class="detail-list">
        <div><dt>所属区域</dt><dd>{{ grid.district }}</dd></div>
        <div><dt>时间片</dt><dd class="numeric">{{ grid.year }} Q{{ grid.quarter }}</dd></div>
        <div><dt>风险来源</dt><dd>{{ grid.riskSourceLabel ?? '前端演示' }}</dd></div>
        <div><dt>当前风险值</dt><dd class="numeric numeric--strong">{{ grid.riskValue.toFixed(2) }}</dd></div>
        <template v-if="mode === 'lisa'">
          <div><dt>Local Moran I</dt><dd class="numeric">{{ grid.localMoranI?.toFixed(4) ?? '—' }}</dd></div>
          <div><dt>LISA p-value</dt><dd class="numeric">{{ grid.lisaPValue?.toFixed(3) ?? '—' }}</dd></div>
          <div><dt>LISA z-score</dt><dd class="numeric">{{ grid.lisaZScore?.toFixed(3) ?? '—' }}</dd></div>
          <div><dt>LISA 类型</dt><dd>{{ categoryLabel }}</dd></div>
        </template>
        <template v-else>
          <div><dt>Gi* Z-score</dt><dd class="numeric">{{ grid.giZScore?.toFixed(3) ?? '—' }}</dd></div>
          <div><dt>Gi* p-value</dt><dd class="numeric">{{ grid.giPValue?.toFixed(4) ?? '—' }}</dd></div>
          <div><dt>Gi* 类型</dt><dd>{{ categoryLabel }}</dd></div>
        </template>
        <div><dt>网格人口</dt><dd class="numeric">{{ grid.exposedPopulation.toLocaleString('zh-CN') }} 人</dd></div>
      </dl>

      <div class="poi-section">
        <span>重点暴露对象</span>
        <div class="poi-grid">
          <p><strong>{{ grid.poi.schools }}</strong><small>学校</small></p>
          <p><strong>{{ grid.poi.hospitals }}</strong><small>医院</small></p>
          <p><strong>{{ grid.poi.parks }}</strong><small>公园</small></p>
          <p><strong>{{ grid.poi.markets }}</strong><small>市场</small></p>
          <p><strong>{{ grid.poi.squares ?? 0 }}</strong><small>广场</small></p>
          <p><strong>{{ grid.poi.total ?? 0 }}</strong><small>POI 总数</small></p>
        </div>
      </div>

    </template>

    <el-empty v-else description="请选择一个热点网格" :image-size="76" />
  </aside>
</template>

<style scoped>
.hotspot-detail {
  min-width: 0;
  padding: var(--space-5);
  border-radius: var(--radius-md);
}

.heading-icon { color: var(--color-primary); font-size: 22px; }

.grid-identity {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-4);
  padding: var(--space-3);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  background: #f6faf8;
}

.identity-icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 9px;
  color: var(--color-primary);
  background: var(--color-primary-soft);
}

.grid-identity > div:nth-child(2) { display: grid; min-width: 0; }
.grid-identity span { color: var(--color-text-secondary); font-size: 12px; }

.grid-identity strong {
  overflow: hidden;
  margin-top: 2px;
  color: var(--color-text-primary);
  font-family: var(--font-family-numeric);
  font-size: 13px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.grid-identity i {
  padding: 4px 7px;
  border-radius: 999px;
  color: #c84740;
  background: #fee9e7;
  font-size: 12px;
  font-style: normal;
  white-space: nowrap;
}

.detail-list { display: grid; margin: var(--space-3) 0 0; }

.detail-list > div {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  align-items: start;
  gap: var(--space-3);
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border-light);
}

.detail-list dt { color: var(--color-text-secondary); font-size: 12px; }

.detail-list dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-primary);
  font-size: 12px;
  text-align: right;
}

.numeric {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.numeric--strong {
  color: var(--color-primary) !important;
  font-size: 16px !important;
  font-weight: 700;
}

.poi-section { margin-top: var(--space-3); }
.poi-section > span { color: var(--color-text-secondary); font-size: 12px; }

.poi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: var(--space-2);
}

.poi-grid p {
  display: grid;
  place-items: center;
  gap: 2px;
  margin: 0;
  padding: 7px 2px;
  border-radius: 7px;
  background: var(--color-primary-pale);
}

.poi-grid strong,
.poi-grid small {
  font-family: var(--font-family-numeric);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.poi-grid strong { color: var(--color-primary-dark); font-size: 13px; }
.poi-grid small { color: var(--color-text-secondary); font-size: 12px; }
</style>
