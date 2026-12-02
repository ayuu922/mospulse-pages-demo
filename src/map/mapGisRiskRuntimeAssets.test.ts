/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('MapGIS Runtime正式geometry契约', () => {
  it('唯一grid-base资产包含7,866个具有唯一grid_id的真实多边形', () => {
    const assetPath = resolve(process.cwd(), 'public/processed-data/risk/grid-base.geojson')
    const payload = JSON.parse(readFileSync(assetPath, 'utf8')) as {
      type: string
      features: Array<{ properties?: { grid_id?: string }; geometry?: { type?: string } }>
    }
    const gridIds = payload.features.map((feature) => feature.properties?.grid_id)

    expect(payload.type).toBe('FeatureCollection')
    expect(payload.features).toHaveLength(7_866)
    expect(new Set(gridIds).size).toBe(7_866)
    expect(gridIds.every((gridId) => /^R\d{3}_C\d{3}$/.test(gridId ?? ''))).toBe(true)
    expect(payload.features.every((feature) => ['Polygon', 'MultiPolygon'].includes(feature.geometry?.type ?? ''))).toBe(true)
  })
})
