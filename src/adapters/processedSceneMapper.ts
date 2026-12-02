import type { ProcessedSceneDataset, ProcessedSceneGridRecord } from '@/types/processedScene'
import type { RegionId } from '@/types/viewModels/common'
import type {
  RiskScenePageVM,
  SceneGridVM,
  SceneQueryVM,
  SceneSelectedGridVM,
} from '@/types/viewModels/riskScene'

function districtRegionId(districtCode: string): RegionId {
  return `district-${districtCode}`
}

function mapGrid(record: ProcessedSceneGridRecord): SceneGridVM {
  return {
    gridId: record.grid_id,
    row: record.grid_row,
    column: record.grid_col,
    longitude: record.wgs84_lon,
    latitude: record.wgs84_lat,
    districtId: districtRegionId(record.district_code),
    districtName: record.district,
    riskValue: record.risk_value,
    riskLevel: record.risk_level_code,
    gistarClass: record.hotspot_class,
    formalHotspot: record.is_formal_hotspot,
    lisaCluster: record.lisa_cluster,
    candidatePriority: {
      key: record.candidate_priority_key,
      label: record.candidate_priority_label,
      officialDisposition: false,
    },
  }
}

function mapSelectedGrid(record: ProcessedSceneGridRecord): SceneSelectedGridVM {
  return {
    ...mapGrid(record),
  }
}

/**
 * Mapper只做DTO到页面语义的转换和区域裁剪。risk、Gi*、LISA、formal hotspot、
 * candidate priority均直接沿用Root正式事实，不在前端重新计算业务规则。
 */
export function createProcessedRiskScenePage(
  dataset: ProcessedSceneDataset,
  query: SceneQueryVM,
): RiskScenePageVM {
  const region = dataset.manifest.regions.find((item) => item.id === query.regionId)
  if (!region) throw new Error(`Scene清单不包含区域 ${query.regionId}`)
  const visibleRecords = region.districtCode === null
    ? dataset.records
    : dataset.records.filter((record) => record.district_code === region.districtCode)
  const visibleGridIds = new Set(visibleRecords.map((record) => record.grid_id))
  const formalHotspots = visibleRecords.filter((record) => record.is_formal_hotspot)
  const selectedRecord = query.gridId && visibleGridIds.has(query.gridId)
    ? dataset.gridById.get(query.gridId) ?? null
    : null
  const isFutureOutlook = query.year === 2026

  return {
    semantics: {
      periodType: isFutureOutlook ? 'future_outlook' : 'historical_reconstruction',
      periodLabel: isFutureOutlook ? '2026风险展望' : '历史风险重建',
      sourceNote: isFutureOutlook
        ? '基于2022—2025历史风险重建的季节性风险展望，仅用于预防性部署参考。'
        : '有监测网格保留实际监测Rmax，无监测网格使用GLM + GES-SC空间推演补齐。',
    },
    regionOptions: dataset.manifest.regions.map((item) => ({ id: item.id, label: item.label })),
    gridGeometry: dataset.geometry,
    grids: visibleRecords.map(mapGrid),
    hotspotSummary: {
      formalHotspotCount: formalHotspots.length,
      h99Count: formalHotspots.filter((record) => record.hotspot_class === 'hotspot_99').length,
      h95Count: formalHotspots.filter((record) => record.hotspot_class === 'hotspot_95').length,
      formalHotspotExposedPopulation: formalHotspots.reduce(
        (total, record) => total + record.population_count,
        0,
      ),
    },
    selectedGrid: selectedRecord ? mapSelectedGrid(selectedRecord) : null,
    pois: dataset.pois
      .filter((poi) => region.districtCode === null || poi.district_code === region.districtCode)
      .map((poi) => ({
        poiId: poi.poi_id,
        poiType: poi.poi_type,
        name: poi.name,
        longitude: poi.wgs84_lon,
        latitude: poi.wgs84_lat,
        districtId: districtRegionId(poi.district_code),
        gridId: poi.grid_id,
      })),
    districtBoundaries: dataset.districtBoundaries,
  }
}
