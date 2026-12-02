/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const assetRoot = resolve(process.cwd(), 'public/processed-data/data-center')

function readJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(assetRoot, filename), 'utf8')) as T
}

describe('processed data center assets', () => {
  it('contains the formal catalog manifest and resource counts', () => {
    const manifest = readJson<{ schemaVersion: string; catalogFile: string; dictionaryFile: string; qualityFile: string }>('manifest.json')
    const catalog = readJson<{ resources: Array<{ resourceId: string; recordCount: number; timeRole: string }>; summary: { gridCount: number; districtCount: number } }>('catalog.json')

    expect(manifest.schemaVersion).toBe('mosquitoai_processed_data_catalog_v1')
    expect(catalog.summary.gridCount).toBe(7866)
    expect(catalog.summary.districtCount).toBe(11)
    expect(catalog.resources.find((item) => item.resourceId === 'risk_reconstruction_grid_quarter')).toMatchObject({
      recordCount: 125856,
      timeRole: 'quarterly_historical',
    })
    expect(catalog.resources.find((item) => item.resourceId === 'risk_outlook_2026_quarter')).toMatchObject({
      recordCount: 31464,
      timeRole: 'future_outlook',
    })
  })

  it('uses official field names and never exposes absolute source paths', () => {
    const catalog = readJson<{ resources: Array<{ source: string; fields: Array<{ field: string }> }> }>('catalog.json')
    const dictionary = readJson<Array<{ field: string }>>('dictionary.json')
    const fields = [...dictionary, ...catalog.resources.flatMap((resource) => resource.fields)]

    expect(fields.some((field) => field.field === 'FCV')).toBe(false)
    expect(fields.some((field) => field.field === 'precip_sum')).toBe(false)
    expect(catalog.resources.every((resource) => !/^[A-Za-z]:[\\/]/.test(resource.source))).toBe(true)
  })
})
