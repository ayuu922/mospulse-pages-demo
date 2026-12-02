import type { DecisionPriorityKey } from './processedDecision'
import type { GiStarClass, LisaCluster } from './processedHotspot'
import type { QuarterNumber, RegionId } from './viewModels/common'
import type { GridGeometryCollectionVM, RiskLevelVM } from './viewModels/map'
import type { SceneDistrictBoundaryCollectionVM, ScenePoiTypeVM } from './viewModels/riskScene'

export interface ProcessedSceneRegion {
  id: RegionId
  label: string
  districtCode: string | null
}

export interface ProcessedSceneManifest {
  schemaVersion: 'mosquitoai_processed_scene_v1'
  gridCount: number
  periodCount: number
  districtCount: number
  poiCount: number
  poiTypeCounts: Record<'school' | 'hospital' | 'market', number>
  availableYears: number[]
  availableQuarters: QuarterNumber[]
  regions: ProcessedSceneRegion[]
  geometryFile: string
  periodFiles: Record<string, string>
  poiFile: string
  districtBoundaryFile: string
  generatedFrom: Record<string, string>
}

/** 构建期仅裁剪正式事实，不在浏览器重新执行风险、热点或优先级规则。 */
export interface ProcessedSceneGridRecord {
  year: number
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  grid_id: string
  wgs84_lon: number
  wgs84_lat: number
  district: string
  district_code: string
  risk_value: number
  risk_level_code: RiskLevelVM
  risk_source: 'historical_reconstruction' | 'future_outlook'
  hotspot_class: GiStarClass
  is_formal_hotspot: boolean
  lisa_cluster: LisaCluster
  population_count: number
  candidate_priority_key: DecisionPriorityKey
  candidate_priority_label: string
}

export interface ProcessedScenePoiRecord {
  poi_id: string
  poi_type: ScenePoiTypeVM
  name: string | null
  wgs84_lon: number
  wgs84_lat: number
  district_code: string
  grid_id: string
}

export interface ProcessedScenePoiCatalog {
  manifest: ProcessedSceneManifest
  pois: ProcessedScenePoiRecord[]
}

export interface ProcessedSceneDataset {
  manifest: ProcessedSceneManifest
  geometry: GridGeometryCollectionVM
  records: ProcessedSceneGridRecord[]
  gridById: Map<string, ProcessedSceneGridRecord>
  pois: ProcessedScenePoiRecord[]
  districtBoundaries: SceneDistrictBoundaryCollectionVM
}
