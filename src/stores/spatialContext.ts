import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  defaultQuarterId,
  defaultRegionId,
  quarterOptionsVM,
  regionOptionsVM,
} from '@/config/dataSource'
import type { QuarterId, RegionId } from '@/types/viewModels/common'
import type { MapLayerGroupVM } from '@/types/viewModels/map'

export interface PreserveSelectedGridOptions {
  preserveSelectedGrid?: boolean
}

/**
 * 仅保存跨页面空间上下文。分析模式、对比季度、街景点等页面私有状态不放在这里，
 * 避免一个页面的操作意外污染其他业务模块。
 */
export const useSpatialContextStore = defineStore('spatialContext', () => {
  const selectedRegionId = ref<RegionId>(defaultRegionId)
  const selectedQuarterId = ref<QuarterId>(defaultQuarterId)
  const selectedGridId = ref<string | null>(null)
  const layerVisibility = ref<Record<string, boolean>>({})

  const selectedRegion = computed(
    () => regionOptionsVM.find((option) => option.id === selectedRegionId.value) ?? regionOptionsVM[0],
  )
  const selectedQuarter = computed(
    () =>
      quarterOptionsVM.find((option) => option.id === selectedQuarterId.value) ??
      quarterOptionsVM[0],
  )

  function clearSelectedGrid() {
    selectedGridId.value = null
  }

  function setRegionId(regionId: RegionId, options: PreserveSelectedGridOptions = {}) {
    if (selectedRegionId.value === regionId) return
    selectedRegionId.value = regionId
    if (!options.preserveSelectedGrid) clearSelectedGrid()
  }

  function setQuarterId(quarterId: QuarterId, options: PreserveSelectedGridOptions = {}) {
    if (selectedQuarterId.value === quarterId) return
    selectedQuarterId.value = quarterId
    if (!options.preserveSelectedGrid) clearSelectedGrid()
  }

  /** 区域和季度需要同时切换时使用原子入口，只清理一次旧网格选择。 */
  function setSpatialContext(regionId: RegionId, quarterId: QuarterId) {
    const changed =
      selectedRegionId.value !== regionId || selectedQuarterId.value !== quarterId
    selectedRegionId.value = regionId
    selectedQuarterId.value = quarterId
    if (changed) clearSelectedGrid()
  }

  function selectGrid(gridId: string | null) {
    selectedGridId.value = gridId
  }

  /**
   * 数据刷新后校验跨页网格选择；不存在时回退到 Adapter 推荐网格，
   * 防止区域或季度变化后详情仍显示旧时间片属性。
   */
  function reconcileSelectedGrid(
    validGridIds: readonly string[],
    preferredGridId: string | null = null,
  ) {
    const validIds = new Set(validGridIds)
    if (selectedGridId.value && validIds.has(selectedGridId.value)) return
    if (preferredGridId && validIds.has(preferredGridId)) {
      selectedGridId.value = preferredGridId
      return
    }
    selectedGridId.value = validGridIds[0] ?? null
  }

  function registerLayerGroups(groups: readonly MapLayerGroupVM[]) {
    groups.forEach((group) => {
      group.layers.forEach((layer) => {
        if (!(layer.id in layerVisibility.value)) {
          layerVisibility.value[layer.id] = layer.visible
        }
      })
    })
  }

  function setLayerVisibility(layerId: string, visible: boolean) {
    layerVisibility.value[layerId] = visible
  }

  function toggleLayer(layerId: string) {
    layerVisibility.value[layerId] = !(layerVisibility.value[layerId] ?? false)
  }

  function resetSpatialContext() {
    selectedRegionId.value = defaultRegionId
    selectedQuarterId.value = defaultQuarterId
    selectedGridId.value = null
    layerVisibility.value = {}
  }

  return {
    regionOptions: regionOptionsVM,
    quarterOptions: quarterOptionsVM,
    selectedRegionId,
    selectedQuarterId,
    selectedRegion,
    selectedQuarter,
    selectedGridId,
    layerVisibility,
    setRegionId,
    setQuarterId,
    setSpatialContext,
    selectGrid,
    reconcileSelectedGrid,
    registerLayerGroups,
    setLayerVisibility,
    toggleLayer,
    resetSpatialContext,
  }
})
