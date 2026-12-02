import type {
  ProcessedDataCatalogDto,
  ProcessedDataCatalogManifestDto,
  ProcessedDataDictionaryEntryDto,
  ProcessedDataQualityCheckDto,
} from '@/types/processedDataCatalog'

export type ProcessedDataCatalogAssetLoader = (url: string) => Promise<unknown>

function defaultAssetLoader(url: string): Promise<unknown> {
  return fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`processed data catalog request failed: ${response.status}`)
    return response.json() as Promise<unknown>
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isManifest(value: unknown): value is ProcessedDataCatalogManifestDto {
  return isRecord(value)
    && value.schemaVersion === 'mosquitoai_processed_data_catalog_v1'
    && typeof value.catalogFile === 'string'
    && typeof value.dictionaryFile === 'string'
    && typeof value.qualityFile === 'string'
}

function isCatalog(value: unknown): value is ProcessedDataCatalogDto {
  return isRecord(value)
    && value.schemaVersion === 'mosquitoai_processed_data_catalog_v1'
    && typeof value.generatedAt === 'string'
    && isRecord(value.summary)
    && Array.isArray(value.resources)
    && Array.isArray(value.capabilities)
}

function joinAssetUrl(manifestUrl: string, assetFile: string): string {
  const slashIndex = manifestUrl.lastIndexOf('/')
  const baseUrl = slashIndex >= 0 ? manifestUrl.slice(0, slashIndex + 1) : ''
  return `${baseUrl}${assetFile.replace(/^\/+/, '')}`
}

/**
 * 只加载当前 Data Center 的四个轻量元数据资产，并缓存成功结果。
 * 缺失或结构错误直接抛出，由 useAdapterResource 展示 error，不回退 mock。
 */
export function createProcessedDataCatalogRepository(
  manifestUrl: string,
  assetLoader: ProcessedDataCatalogAssetLoader = defaultAssetLoader,
) {
  let cached: ProcessedDataCatalogDto | null = null
  let pending: Promise<ProcessedDataCatalogDto> | null = null

  async function load(): Promise<ProcessedDataCatalogDto> {
    if (cached) return cached
    if (pending) return pending

    pending = (async () => {
      const manifestPayload = await assetLoader(manifestUrl)
      if (!isManifest(manifestPayload)) {
        throw new Error('processed data catalog manifest is invalid')
      }

      const [catalogPayload, dictionaryPayload, qualityPayload] = await Promise.all([
        assetLoader(joinAssetUrl(manifestUrl, manifestPayload.catalogFile)),
        assetLoader(joinAssetUrl(manifestUrl, manifestPayload.dictionaryFile)),
        assetLoader(joinAssetUrl(manifestUrl, manifestPayload.qualityFile)),
      ])

      if (!isCatalog(catalogPayload)) {
        throw new Error('processed data catalog payload is invalid')
      }
      if (!Array.isArray(dictionaryPayload) || !Array.isArray(qualityPayload)) {
        throw new Error('processed data catalog dictionary or quality payload is invalid')
      }

      const result: ProcessedDataCatalogDto = {
        ...catalogPayload,
        dictionary: dictionaryPayload as ProcessedDataDictionaryEntryDto[],
        qualityChecks: qualityPayload as ProcessedDataQualityCheckDto[],
      }
      cached = result
      return result
    })()

    try {
      return await pending
    } finally {
      pending = null
    }
  }

  return { load }
}
