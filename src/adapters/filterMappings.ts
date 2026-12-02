import { quarterOptionsVM, regionOptionsVM } from '@/config/dataSource'
import type { DecisionQuarter, DecisionRegion } from '@/types/aiDecision'
import type { ForecastQuarter, ForecastRegion } from '@/types/riskForecast'
import type { HotspotQuarter, HotspotRegion } from '@/types/hotspotAnalysis'
import type { MicrohabitatQuarter, MicrohabitatRegion } from '@/types/microhabitat'
import type { SceneQuarter, SceneRegion } from '@/types/riskScene'
import type { QuarterId, RegionId } from '@/types/viewModels/common'

export function getRegionLabel(regionId: RegionId) {
  return regionOptionsVM.find((option) => option.id === regionId)?.label ?? '广州市'
}

export function getQuarterLabel(quarterId: QuarterId) {
  return quarterOptionsVM.find((option) => option.id === quarterId)?.label ?? '2025 Q3'
}

export function toForecastRegion(regionId: RegionId): ForecastRegion {
  return getRegionLabel(regionId) as ForecastRegion
}

export function toHotspotRegion(regionId: RegionId): HotspotRegion {
  return getRegionLabel(regionId) as HotspotRegion
}

export function toMicrohabitatRegion(regionId: RegionId): MicrohabitatRegion {
  return getRegionLabel(regionId) as MicrohabitatRegion
}

export function toDecisionRegion(regionId: RegionId): DecisionRegion {
  return getRegionLabel(regionId) as DecisionRegion
}

export function toSceneRegion(regionId: RegionId): SceneRegion {
  return getRegionLabel(regionId) as SceneRegion
}

export function toForecastQuarter(quarterId: QuarterId): ForecastQuarter {
  return getQuarterLabel(quarterId) as ForecastQuarter
}

export function toHotspotQuarter(quarterId: QuarterId): HotspotQuarter {
  return getQuarterLabel(quarterId) as HotspotQuarter
}

export function toMicrohabitatQuarter(quarterId: QuarterId): MicrohabitatQuarter {
  return getQuarterLabel(quarterId) as MicrohabitatQuarter
}

export function toDecisionQuarter(quarterId: QuarterId): DecisionQuarter {
  return getQuarterLabel(quarterId) as DecisionQuarter
}

export function toSceneQuarter(quarterId: QuarterId): SceneQuarter {
  return getQuarterLabel(quarterId) as SceneQuarter
}
