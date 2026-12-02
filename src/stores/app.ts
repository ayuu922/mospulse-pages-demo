import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { QuarterOption } from '@/types/dashboard'

export const useAppStore = defineStore('app', () => {
  const selectedRegion = ref('广州市')
  const selectedQuarter = ref<QuarterOption>('2025 Q2')

  function setRegion(region: string) {
    selectedRegion.value = region
  }

  function setQuarter(quarter: QuarterOption) {
    selectedQuarter.value = quarter
  }

  return { selectedRegion, selectedQuarter, setRegion, setQuarter }
})
