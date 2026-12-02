import { describe, expect, it } from 'vitest'
import type {
  ProcessedHistoricalRiskDataset,
  ProcessedFutureRiskDataset,
} from '@/types/processedRisk'
import type { GridGeometryCollectionVM, MapViewModel } from '@/types/viewModels/map'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'
import {
  createFormalSceneGridCollection,
  createRiskHotspotCollection,
  createRiskForecastGridCollection,
  createScenePoiCollection,
  createRuntimeGridCollection,
  filterRuntimeGridCollection,
  getRmaxVisualHeight,
  getRiskExtrusionHeight,
  type MapGisRuntimeGridCollection,
} from './mapGisRiskRuntimeModel'

const geometry: GridGeometryCollectionVM = {
  type: 'FeatureCollection' as const,
  features: [
    {
      id: 'R001_C001',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]],
      },
    },
  ],
}

const feature = {
  grid_id: 'R001_C001', quarter: 3 as const, grid_row: 1, grid_col: 1,
  wgs84_lon: 113.005, wgs84_lat: 23.005, district: '南沙区', district_code: '440115',
  area_km2: 1, temperature: 28, relative_humidity: 75, precipitation: 180, fvc: 42,
  population_count: 1200, population_density_km2: 1200,
  ground_impervious: 1, ground_permeable: 1, infrastructure_light: 1, shelters: 1,
  structure_general: 1, structure_high_risk: 1, vegetation_high: 1, vegetation_low: 1,
  waste_containers: 1, water_accumulated: 1, water_artificial: 1, water_natural: 1,
  road_length_km: 1, road_density_km2: 1, access_distance_m: 1, access_cost: 1,
  poi_school_count: 1, poi_hospital_count: 1, poi_park_count: 1, poi_market_count: 1,
  poi_square_count: 1, poi_total_count: 5,
}

const manifest = {
  regions: [
    { id: 'guangzhou' as const, label: '广州市', districtCode: null },
    { id: 'district-440115' as const, label: '南沙区', districtCode: '440115' },
  ],
} as ProcessedHistoricalRiskDataset['manifest']

describe('mapGisRiskRuntimeModel', () => {
  it.each([
    [1, 80],
    [2, 180],
    [3, 360],
    [4, 640],
  ] as const)('把风险等级 %s 映射为透明固定展示高度 %s', (level, expected) => {
    expect(getRiskExtrusionHeight(level)).toBe(expected)
  })

  it('将历史重建 DTO 映射为 MapGIS GeoJSON，且不修改原 riskValue', () => {
    const record = {
      year: 2025, quarter: 3 as const, grid_row: 1, grid_col: 1, grid_id: 'R001_C001',
      wgs84_lon: 113.005, wgs84_lat: 23.005, risk_score_reconstructed: 3.25,
      risk_level_code: 4 as const, risk_level: 'IV', risk_level_name: '高度风险',
      risk_source: 'historical_reconstruction' as const, value_source: 'observed' as const,
      classification_version: 'gzcdc_rmax_v1' as const,
      reconstruction_version: 'monitoring_constrained_reconstruction_v1' as const,
    }
    const dataset = {
      mode: 'historical-reconstruction' as const,
      manifest,
      geometry,
      features: [feature],
      reconstructions: [record],
      yearReconstructions: { 1: [], 2: [], 3: [record], 4: [] },
    } satisfies ProcessedHistoricalRiskDataset

    const collection = createRuntimeGridCollection(dataset)

    expect(collection.features[0]).toMatchObject({
      id: 'R001_C001',
      properties: {
        gridId: 'R001_C001', district: '南沙区', districtCode: '440115',
        riskValue: 3.25, riskLevel: 4, riskSource: 'historical_reconstruction',
        extrusionHeight: 640,
      },
    })
    expect(record.risk_score_reconstructed).toBe(3.25)
    expect(collection.features[0]?.properties).not.toHaveProperty('formalHotspot')
  })

  it('保留2026 future_outlook语义且不引入环境归因字段', () => {
    const record = {
      year: 2026 as const, quarter: 3 as const, grid_row: 1, grid_col: 1,
      grid_id: 'R001_C001', wgs84_lon: 113.005, wgs84_lat: 23.005,
      risk_score_outlook: 1.5, risk_level_code: 2 as const, risk_level: 'II',
      risk_level_name: '低度风险', risk_source: 'future_outlook' as const,
      classification_version: 'gzcdc_rmax_v1' as const,
      model_version: 'future_historical_median_v1' as const,
    }
    const dataset = {
      mode: 'future-outlook' as const,
      manifest,
      geometry,
      features: [feature],
      outlooks: [record],
      yearOutlooks: { 1: [], 2: [], 3: [record], 4: [] },
    } satisfies ProcessedFutureRiskDataset

    const properties = createRuntimeGridCollection(dataset).features[0]?.properties

    expect(properties?.riskSource).toBe('future_outlook')
    expect(properties).not.toHaveProperty('shap')
    expect(properties).not.toHaveProperty('attribution')
  })

  it('按正式districtCode筛选真实子集而不改变全量集合', () => {
    const collection: MapGisRuntimeGridCollection = {
      type: 'FeatureCollection' as const,
      features: [
        { id: 'R001_C001', type: 'Feature' as const, geometry: geometry.features[0]!.geometry, properties: { gridId: 'R001_C001', district: '南沙区', districtCode: '440115', riskValue: 1, riskLevel: 1 as const, riskSource: 'historical_reconstruction' as const, extrusionHeight: 80 } },
        { id: 'R001_C002', type: 'Feature' as const, geometry: geometry.features[0]!.geometry, properties: { gridId: 'R001_C002', district: '番禺区', districtCode: '440113', riskValue: 2, riskLevel: 2 as const, riskSource: 'historical_reconstruction' as const, extrusionHeight: 180 } },
      ],
    }

    expect(filterRuntimeGridCollection(collection, '440115').features.map((item) => item.id)).toEqual(['R001_C001'])
    expect(collection.features).toHaveLength(2)
  })
})

describe('formal Risk Scene runtime model', () => {
  const page = {
    semantics: { periodType: 'historical_reconstruction', periodLabel: '历史风险重建', sourceNote: 'test' },
    regionOptions: [],
    gridGeometry: {
      ...geometry,
      features: [
        geometry.features[0]!,
        { id: 'R001_C002', geometry: geometry.features[0]!.geometry },
      ],
    },
    grids: [
      {
        gridId: 'R001_C001', row: 1, column: 1, longitude: 113.005, latitude: 23.005,
        districtId: 'district-440115', districtName: '南沙区', riskValue: 4.6, riskLevel: 4,
        gistarClass: 'not_significant', formalHotspot: false, lisaCluster: 'NS',
        candidatePriority: { key: 'high_priority_inspection', label: '高优先级核查', officialDisposition: false },
      },
      {
        gridId: 'R001_C002', row: 1, column: 2, longitude: 113.015, latitude: 23.005,
        districtId: 'district-440113', districtName: '番禺区', riskValue: 2.4, riskLevel: 3,
        gistarClass: 'hotspot_95', formalHotspot: true, lisaCluster: 'HH',
        candidatePriority: { key: 'focused_attention', label: '重点关注', officialDisposition: false },
      },
    ],
    hotspotSummary: { formalHotspotCount: 1, h99Count: 0, h95Count: 1, formalHotspotExposedPopulation: 100 },
    selectedGrid: null,
    pois: [
      { poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113.005, latitude: 23.005, districtId: 'district-440115', gridId: 'R001_C001' },
    ],
    districtBoundaries: { type: 'FeatureCollection', features: [] },
  } satisfies RiskScenePageVM

  const hotspotRiskMap: MapViewModel = {
    grids: [{
      id: 'R001_C001', row: 1, column: 1, fillColor: '#ef6a62', riskLevel: 4,
      title: '测试网格', value: { label: 'Rmax', value: '2.750' }, tooltip: [],
    }],
    geometry: page.gridGeometry,
    labels: [],
    layerGroups: [],
    legend: { mode: 'discrete', items: [] },
    status: { status: 'ready' },
    defaultSelectedGridId: 'R001_C001',
  }

  it('合并正式geometry与Scene属性，Ⅳ级不会被推断为热点', () => {
    const runtime = createFormalSceneGridCollection(page)
    expect(runtime.features).toHaveLength(2)
    expect(runtime.features[0]?.properties).toMatchObject({
      riskValue: 4.6, riskLevelHeight: 640, formalHotspot: false,
      candidatePriorityLabel: '高优先级核查',
    })
    expect(runtime.features[1]?.properties).toMatchObject({ formalHotspot: true, gistarClass: 'hotspot_95' })
  })

  it('Rmax视觉高度单调且只裁剪视觉值，不修改正式riskValue', () => {
    expect(getRmaxVisualHeight(0.5)).toBeLessThan(getRmaxVisualHeight(2))
    expect(getRmaxVisualHeight(2)).toBeLessThan(getRmaxVisualHeight(20))
    const runtime = createFormalSceneGridCollection(page)
    expect(runtime.features[0]?.properties.riskValue).toBe(4.6)
    expect(runtime.features[0]?.properties.rmaxVisualHeight).toBeLessThanOrEqual(720)
  })

  it('POI转换为单一GeoJSON点源，保留正式三类类型', () => {
    const sourcePois = [
      { poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113.005, latitude: 23.005, districtId: 'district-440115', gridId: 'R001_C001' },
      { poiId: 'hospital:1', poiType: 'hospital', name: '医院', longitude: 113.015, latitude: 23.015, districtId: 'district-440113', gridId: 'R001_C002' },
      { poiId: 'market:1', poiType: 'market', name: '市场', longitude: 113.025, latitude: 23.025, districtId: 'district-440106', gridId: 'R001_C003' },
      { poiId: 'park:1', poiType: 'park', name: '公园', longitude: 113.035, latitude: 23.035, districtId: 'district-440106', gridId: 'R001_C004' },
      { poiId: 'poi:nan', poiType: 'school', name: '无效经度', longitude: Number.NaN, latitude: 23.045, districtId: 'district-440106', gridId: 'R001_C005' },
      { poiId: 'poi:infinity', poiType: 'hospital', name: '无效纬度', longitude: 113.045, latitude: Number.POSITIVE_INFINITY, districtId: 'district-440106', gridId: 'R001_C006' },
      { poiId: 'poi:outside', poiType: 'market', name: '越界坐标', longitude: 111, latitude: 23.055, districtId: 'district-440106', gridId: 'R001_C007' },
    ] as unknown as RiskScenePageVM['pois']
    const sourceSnapshot = JSON.stringify(sourcePois)

    const pois = createScenePoiCollection(sourcePois)

    expect(pois).toEqual({
      type: 'FeatureCollection',
      contentSignature: 'poi:3:8d8b8bc9',
      features: [
        {
          type: 'Feature', id: 'school:1',
          geometry: { type: 'Point', coordinates: [113.005, 23.005] },
          properties: { poiId: 'school:1', poiType: 'school', name: '学校', gridId: 'R001_C001', districtId: 'district-440115' },
        },
        {
          type: 'Feature', id: 'hospital:1',
          geometry: { type: 'Point', coordinates: [113.015, 23.015] },
          properties: { poiId: 'hospital:1', poiType: 'hospital', name: '医院', gridId: 'R001_C002', districtId: 'district-440113' },
        },
        {
          type: 'Feature', id: 'market:1',
          geometry: { type: 'Point', coordinates: [113.025, 23.025] },
          properties: { poiId: 'market:1', poiType: 'market', name: '市场', gridId: 'R001_C003', districtId: 'district-440106' },
        },
      ],
    })
    expect(JSON.stringify(sourcePois)).toBe(sourceSnapshot)
  })

  it('empty POI input returns a new empty FeatureCollection safely', () => {
    const sourcePois: RiskScenePageVM['pois'] = []
    const pois = createScenePoiCollection(sourcePois)

    expect(pois).toEqual({
      type: 'FeatureCollection',
      features: [],
      contentSignature: 'poi:0:811c9dc5',
    })
    expect(pois).not.toBe(sourcePois)
  })

  it('风险页保留当前监测值并只从Scene合并正式热点事实', () => {
    const riskMap: MapViewModel = {
      grids: [
        {
          id: 'R001_C001', row: 1, column: 1, fillColor: '#ef6a62', riskLevel: 4,
          title: '监测网格', value: { label: '观测 Rmax', value: '2.750' },
          tooltip: [{ id: 'district', label: '所属区县', value: '南沙区' }],
        },
        {
          id: 'R001_C002', row: 1, column: 2, fillColor: '#dfe7e4',
          title: '暂无监测', tooltip: [{ id: 'district', label: '所属区县', value: '番禺区' }],
        },
      ],
      geometry: page.gridGeometry,
      labels: [],
      layerGroups: [],
      legend: { mode: 'discrete', items: [] },
      status: { status: 'ready' },
      defaultSelectedGridId: 'R001_C001',
    }

    const runtime = createRiskForecastGridCollection(riskMap, 'monitoring', page)

    expect(runtime.features[0]?.properties).toMatchObject({
      riskValue: 2.75,
      riskLevel: 4,
      riskSource: 'monitoring',
      fillColor: '#ef6a62',
      formalHotspot: false,
    })
    expect(runtime.features[1]?.properties).toMatchObject({
      riskValue: null,
      riskLevel: null,
      fillColor: '#dfe7e4',
      formalHotspot: true,
      gistarClass: 'hotspot_95',
    })
    expect(page.grids[0]?.riskValue).toBe(4.6)
  })

  it('三种数据模式把各自的风险等级、颜色和来源提交为运行时属性', () => {
    const modeCases = [
      { mode: 'monitoring' as const, riskValue: 0.95, riskLevel: 1 as const, fillColor: '#63b8a5', riskSource: 'monitoring' as const },
      { mode: 'historical-reconstruction' as const, riskValue: 3, riskLevel: 3 as const, fillColor: '#e99b47', riskSource: 'historical_reconstruction' as const },
      { mode: 'future-outlook' as const, riskValue: 3.2, riskLevel: 4 as const, fillColor: '#ec625a', riskSource: 'future_outlook' as const },
    ]

    const collections = modeCases.map(({ mode, riskValue, riskLevel, fillColor }) =>
      createRiskForecastGridCollection({
        ...hotspotRiskMap,
        grids: [{
          ...hotspotRiskMap.grids[0]!,
          riskLevel,
          fillColor,
          value: { label: 'Rmax', value: String(riskValue) },
        }],
      }, mode, page),
    )

    expect(collections.map((collection) => collection.features[0]?.properties)).toMatchObject([
      { riskValue: 0.95, riskLevel: 1, riskSource: 'monitoring', fillColor: '#63b8a5' },
      { riskValue: 3, riskLevel: 3, riskSource: 'historical_reconstruction', fillColor: '#e99b47' },
      { riskValue: 3.2, riskLevel: 4, riskSource: 'future_outlook', fillColor: '#ec625a' },
    ])
  })

  it('只从既有gistarClass筛选H95/H99并保持输入风险集合不变', () => {
    const base = createRiskForecastGridCollection(hotspotRiskMap, 'monitoring', page)
    const firstFeature = base.features[0]!
    const source: MapGisRuntimeGridCollection = {
      type: 'FeatureCollection',
      features: [
        {
          ...firstFeature,
          id: 'H95',
          properties: {
            ...firstFeature.properties,
            gridId: 'H95',
            gistarClass: 'hotspot_95',
            formalHotspot: true,
          },
        },
        {
          ...firstFeature,
          id: 'H99',
          properties: {
            ...firstFeature.properties,
            gridId: 'H99',
            gistarClass: 'hotspot_99',
            formalHotspot: true,
          },
        },
        {
          ...firstFeature,
          id: 'H90',
          properties: {
            ...firstFeature.properties,
            gridId: 'H90',
            gistarClass: 'hotspot_90',
            formalHotspot: false,
          },
        },
        {
          ...firstFeature,
          id: 'C99',
          properties: {
            ...firstFeature.properties,
            gridId: 'C99',
            gistarClass: 'coldspot_99',
            formalHotspot: false,
          },
        },
        {
          ...firstFeature,
          id: 'UNKNOWN',
          properties: {
            ...firstFeature.properties,
            gridId: 'UNKNOWN',
            gistarClass: undefined,
            formalHotspot: false,
          },
        },
      ],
    }
    const snapshot = JSON.stringify(source)

    const hotspots = createRiskHotspotCollection(source)

    expect(hotspots).not.toBe(source)
    expect(hotspots.features).not.toBe(source.features)
    expect(hotspots.features.map((feature) => feature.id)).toEqual(['H95', 'H99'])
    expect(JSON.stringify(source)).toBe(snapshot)
  })

  it('缺少Scene热点事实时返回空热点集合且不从风险等级推断', () => {
    const riskCollection = createRiskForecastGridCollection(hotspotRiskMap, 'monitoring', null)

    expect(riskCollection.features.every((feature) => feature.properties.gistarClass === undefined)).toBe(true)
    expect(riskCollection.features.every((feature) => feature.properties.formalHotspot === undefined)).toBe(true)
    expect(createRiskHotspotCollection(riskCollection).features).toHaveLength(0)
  })
})
