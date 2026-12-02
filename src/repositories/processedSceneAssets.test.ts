/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

function readCompact(path: string): Array<Record<string, unknown>> {
  const payload = readJson(path) as { columns: string[]; rows: unknown[][] }
  return payload.rows.map((row) => Object.fromEntries(
    payload.columns.map((column, index) => [column, row[index]]),
  ))
}

describe('M7.2正式Scene资产', () => {
  const sceneRoot = resolve(process.cwd(), 'public/processed-data/scene')

  it('包含20个当前时间片分片且每期7,866格', () => {
    const manifest = readJson(resolve(sceneRoot, 'manifest.json')) as { periodFiles: Record<string, string> }
    expect(Object.keys(manifest.periodFiles)).toHaveLength(20)
    for (const filename of Object.values(manifest.periodFiles)) {
      const payload = readJson(resolve(sceneRoot, filename)) as { rows: unknown[][] }
      expect(payload.rows).toHaveLength(7_866)
    }
  })

  it('POI只包含学校、医院、市场且坐标与gridId合法', () => {
    const payload = readJson(resolve(sceneRoot, 'poi.json')) as { columns: string[]; rows: unknown[][] }
    const poiTypeIndex = payload.columns.indexOf('poi_type')
    const lonIndex = payload.columns.indexOf('wgs84_lon')
    const latIndex = payload.columns.indexOf('wgs84_lat')
    const gridIdIndex = payload.columns.indexOf('grid_id')
    const districtCodeIndex = payload.columns.indexOf('district_code')
    expect([poiTypeIndex, lonIndex, latIndex, gridIdIndex, districtCodeIndex].every((index) => index >= 0)).toBe(true)
    expect(payload.rows).toHaveLength(11_820)
    expect(payload.rows.every((row) => ['school', 'hospital', 'market'].includes(String(row[poiTypeIndex])))).toBe(true)
    expect(payload.rows.every((row) => Number.isFinite(Number(row[lonIndex])) && Number.isFinite(Number(row[latIndex])))).toBe(true)
    expect(payload.rows.every((row) => /^R\d{3}_C\d{3}$/.test(String(row[gridIdIndex])))).toBe(true)
    const formalDistrictCodes = new Set(['440103', '440104', '440105', '440106', '440111', '440112', '440113', '440114', '440115', '440117', '440118'])
    expect(payload.rows.every((row) => formalDistrictCodes.has(String(row[districtCodeIndex]).trim()))).toBe(true)
    expect(payload.rows.reduce<Record<string, number>>((counts, row) => {
      const poiType = String(row[poiTypeIndex])
      counts[poiType] = (counts[poiType] ?? 0) + 1
      return counts
    }, {})).toEqual({ school: 7_983, hospital: 1_807, market: 2_030 })
  })

  it('区县边界为11个正式WGS84 Polygon/MultiPolygon', () => {
    const payload = readJson(resolve(sceneRoot, 'district-boundaries.geojson')) as {
      features: Array<{ properties: { districtId: string }; geometry: { type: string } }>
    }
    expect(payload.features).toHaveLength(11)
    expect(new Set(payload.features.map((feature) => feature.properties.districtId)).size).toBe(11)
    expect(payload.features.every((feature) => ['Polygon', 'MultiPolygon'].includes(feature.geometry.type))).toBe(true)
  })

  it.each([
    { period: '2025-q3', riskFile: 'historical-reconstruction/2025-q3.json' },
    { period: '2026-q2', riskFile: 'future-outlook/2026-q2.json' },
  ])('$period逐格保持M2风险与M3空间统计正式事实', ({ period, riskFile }) => {
    const sceneRows = readCompact(resolve(sceneRoot, `period/${period}.json`))
    const riskRows = readCompact(resolve(process.cwd(), `public/processed-data/risk/${riskFile}`))
    const gistarRows = readCompact(resolve(process.cwd(), `public/processed-data/hotspot/gistar/${period}.json`))
    const lisaRows = readCompact(resolve(process.cwd(), `public/processed-data/hotspot/lisa/${period}.json`))
    const riskByGrid = new Map(riskRows.map((row) => [String(row.grid_id), row]))
    const gistarByGrid = new Map(gistarRows.map((row) => [String(row.grid_id), row]))
    const lisaByGrid = new Map(lisaRows.map((row) => [String(row.grid_id), row]))

    expect(sceneRows).toHaveLength(7_866)
    for (const scene of sceneRows) {
      const gridId = String(scene.grid_id)
      const risk = riskByGrid.get(gridId)
      const gistar = gistarByGrid.get(gridId)
      const lisa = lisaByGrid.get(gridId)
      const riskValue = risk?.risk_score_reconstructed ?? risk?.risk_score_outlook
      expect(Number(scene.risk_value)).toBeCloseTo(Number(riskValue), 12)
      expect(scene.risk_level_code).toBe(risk?.risk_level_code)
      expect(scene.hotspot_class).toBe(gistar?.hotspot_class)
      expect(scene.lisa_cluster).toBe(lisa?.lisa_cluster)
      expect(scene.is_formal_hotspot).toBe(
        gistar?.hotspot_class === 'hotspot_99' || gistar?.hotspot_class === 'hotspot_95',
      )
    }
  })
})
