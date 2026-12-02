import { describe, expect, it, vi } from 'vitest'
import { createProcessedDataCatalogRepository } from './processedDataCatalogRepository'

const payload = {
  schemaVersion: 'mosquitoai_processed_data_catalog_v1',
  generatedAt: '2026-08-15T00:00:00.000Z',
  summary: { resourceCount: 0, totalRecords: 0, gridCount: 0, districtCount: 0, qualityPassCount: 0, qualityFailCount: 0 },
  resources: [], qualityChecks: [], dictionary: [], capabilities: [],
}

describe('processedDataCatalogRepository', () => {
  it('loads the four small catalog assets once and caches the assembled DTO', async () => {
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url.endsWith('/manifest.json')) return { schemaVersion: payload.schemaVersion, catalogFile: 'catalog.json', dictionaryFile: 'dictionary.json', qualityFile: 'quality.json' }
      if (url.endsWith('/catalog.json')) return payload
      if (url.endsWith('/dictionary.json')) return []
      return []
    })
    const repository = createProcessedDataCatalogRepository('/processed-data/data-center/manifest.json', loader)

    await repository.load()
    await repository.load()

    expect(loader).toHaveBeenCalledTimes(4)
    expect(loader).toHaveBeenCalledWith('/processed-data/data-center/manifest.json')
    expect(loader).toHaveBeenCalledWith('/processed-data/data-center/catalog.json')
  })

  it('rejects a missing or malformed catalog instead of falling back to mock data', async () => {
    const loader = vi.fn<() => Promise<unknown>>(async () => ({ bad: true }))
    const repository = createProcessedDataCatalogRepository('/processed-data/data-center/manifest.json', loader)

    await expect(repository.load()).rejects.toThrow('processed data catalog')
    expect(loader).toHaveBeenCalledTimes(1)
  })
})
