/**
 * @deprecated 旧版风险 CSV 专用 Store。当前页面时间、区域和选中网格由共享空间状态管理，
 * 页面数据通过 DataAdapter 获取，以免后续切换 FastAPI 时重写组件。
 */
import { ref } from 'vue'
import { defineStore } from 'pinia'
import {
  getAvailableQuarters,
  getAvailableYears,
  getRiskRecords,
  loadMosquitoRiskData,
} from '@/services/mosquitoRiskService'
import type { MosquitoRiskQuarter, MosquitoRiskRecord } from '@/types/mosquitoRisk'

export const useRiskForecastStore = defineStore('riskForecast', () => {
  const selectedYear = ref<number | null>(null)
  const selectedQuarter = ref<MosquitoRiskQuarter | null>(null)
  const selectedGridId = ref<string | null>(null)
  const records = ref<MosquitoRiskRecord[]>([])
  const yearRecords = ref<MosquitoRiskRecord[]>([])
  const availableYears = ref<number[]>([])
  const availableQuarters = ref<MosquitoRiskQuarter[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const initialized = ref(false)
  let selectionRequestId = 0

  function chooseDefaultQuarter(quarters: MosquitoRiskQuarter[]) {
    return quarters.includes(3) ? 3 : (quarters.at(-1) ?? null)
  }

  function keepOrSelectHighestRisk(nextRecords: MosquitoRiskRecord[]) {
    const selectedStillExists = nextRecords.some(
      (record) => record.grid_id === selectedGridId.value,
    )
    if (selectedStillExists) return

    selectedGridId.value = [...nextRecords].sort(
      (first, second) => second.risk_score_max - first.risk_score_max,
    )[0]?.grid_id ?? null
  }

  /**
   * 年份和季度切换统一走这一入口，确保地图、图表与详情使用同一时间片。
   * requestId 用于丢弃快速连续切换产生的旧结果，避免晚返回的数据覆盖新选择。
   */
  async function syncSelection(year: number, requestedQuarter?: MosquitoRiskQuarter | null) {
    const requestId = ++selectionRequestId
    loading.value = true
    error.value = null

    try {
      const quarters = await getAvailableQuarters(year)
      if (quarters.length === 0) throw new Error(`${year} 年没有可用季度数据`)

      const quarter =
        requestedQuarter && quarters.includes(requestedQuarter)
          ? requestedQuarter
          : chooseDefaultQuarter(quarters)
      if (!quarter) throw new Error(`${year} 年没有可用季度数据`)

      const [nextRecords, ...quarterGroups] = await Promise.all([
        getRiskRecords(year, quarter),
        ...quarters.map((availableQuarter) => getRiskRecords(year, availableQuarter)),
      ])
      if (requestId !== selectionRequestId) return

      selectedYear.value = year
      selectedQuarter.value = quarter
      availableQuarters.value = quarters
      records.value = nextRecords
      yearRecords.value = quarterGroups.flat()
      keepOrSelectHighestRisk(nextRecords)
    } catch (caughtError: unknown) {
      if (requestId !== selectionRequestId) return
      records.value = []
      yearRecords.value = []
      selectedGridId.value = null
      error.value = caughtError instanceof Error ? caughtError.message : '风险数据加载失败'
    } finally {
      if (requestId === selectionRequestId) loading.value = false
    }
  }

  async function initialize() {
    if (initialized.value && !error.value) return
    loading.value = true
    error.value = null

    try {
      await loadMosquitoRiskData()
      const years = await getAvailableYears()
      if (years.length === 0) throw new Error('CSV 中没有可用年份')
      availableYears.value = years
      await syncSelection(years.at(-1) ?? years[0] ?? 0, 3)
      initialized.value = true
    } catch (caughtError: unknown) {
      error.value = caughtError instanceof Error ? caughtError.message : '风险数据初始化失败'
      loading.value = false
    }
  }

  async function setYear(year: number) {
    await syncSelection(year, selectedQuarter.value)
  }

  async function setQuarter(quarter: MosquitoRiskQuarter) {
    if (selectedYear.value === null) return
    await syncSelection(selectedYear.value, quarter)
  }

  async function refresh() {
    if (selectedYear.value === null) return initialize()
    return syncSelection(selectedYear.value, selectedQuarter.value)
  }

  function selectGrid(gridId: string) {
    if (records.value.some((record) => record.grid_id === gridId)) {
      selectedGridId.value = gridId
    }
  }

  return {
    selectedYear,
    selectedQuarter,
    selectedGridId,
    records,
    yearRecords,
    availableYears,
    availableQuarters,
    loading,
    error,
    initialize,
    setYear,
    setQuarter,
    refresh,
    selectGrid,
  }
})
