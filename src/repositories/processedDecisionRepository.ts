import type {
  ProcessedAttributionContext,
  ProcessedDecisionDataset,
  ProcessedDecisionDistrictSummary,
  ProcessedDecisionGridRecord,
  ProcessedDecisionManifest,
  ProcessedMicrohabitatContext,
} from '@/types/processedDecision'

export type ProcessedDecisionJsonLoader = (url: string) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`processed 决策数据加载失败：${response.status} ${response.statusText}`)
  return response.json() as Promise<unknown>
}

function siblingUrl(manifestUrl: string, filename: string) {
  if (filename.startsWith('/')) return filename
  return `${manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1)}${filename}`
}

function parseManifest(payload: unknown): ProcessedDecisionManifest {
  if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_decision_v1') {
    throw new Error('processed 决策清单格式不正确')
  }
  if (payload.rulesetVersion !== 'competition_mvp_candidate_v1') {
    throw new Error('processed 决策规则版本不正确')
  }
  return payload as unknown as ProcessedDecisionManifest
}

function decodeCompactTable<TRecord extends object>(payload: unknown): TRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error('processed 决策紧凑表格式不正确')
  }
  const columns = payload.columns
  if (!columns.every((column) => typeof column === 'string')) throw new Error('processed 决策列名无效')
  return payload.rows.map((row, index) => {
    if (!Array.isArray(row) || row.length !== columns.length) {
      throw new Error(`processed 决策紧凑表第 ${index + 1} 行列数不一致`)
    }
    return Object.fromEntries(columns.map((column, columnIndex) => [column, row[columnIndex]])) as TRecord
  })
}

/**
 * M5 Repository 将缓存限制在 manifest、知识目录和已经访问的时间片。
 * 2026 不请求 attribution 文件，避免把历史季度环境归因错误嫁接到未来展望。
 */
export function createProcessedDecisionRepository(
  manifestUrl: string,
  jsonLoader: ProcessedDecisionJsonLoader = fetchJson,
) {
  const cache = new Map<string, Promise<unknown>>()

  function loadCached(url: string) {
    const existing = cache.get(url)
    if (existing) return existing
    const pending = jsonLoader(url).catch((error: unknown) => {
      cache.delete(url)
      throw error
    })
    cache.set(url, pending)
    return pending
  }

  async function loadManifest() {
    return parseManifest(await loadCached(manifestUrl))
  }

  async function loadDataset(year: number, quarter: number): Promise<ProcessedDecisionDataset> {
    const manifest = await loadManifest()
    const periodKey = `${year}-Q${quarter}`
    const gridFile = manifest.gridFiles[periodKey]
    const districtFile = manifest.districtFiles[periodKey]
    if (!gridFile || !districtFile) throw new Error(`processed 决策清单缺少 ${periodKey}`)
    const baseLoads = [
      loadCached(siblingUrl(manifestUrl, gridFile)),
      loadCached(siblingUrl(manifestUrl, districtFile)),
      loadCached(siblingUrl(manifestUrl, manifest.microhabitatFile)),
      loadCached(siblingUrl(manifestUrl, manifest.rulesFile)),
      loadCached(siblingUrl(manifestUrl, manifest.knowledgeFile)),
    ] as const
    const attributionFile = year <= 2025 ? manifest.attributionFiles[String(quarter)] : undefined
    if (year <= 2025 && !attributionFile) throw new Error(`processed 决策清单缺少 Q${quarter} attribution`)
    const [gridPayload, districtPayload, microPayload, rulesPayload, knowledgePayload, attributionPayload] = await Promise.all([
      ...baseLoads,
      attributionFile ? loadCached(siblingUrl(manifestUrl, attributionFile)) : Promise.resolve(null),
    ])
    const records = decodeCompactTable<ProcessedDecisionGridRecord>(gridPayload)
    const districtSummaries = decodeCompactTable<ProcessedDecisionDistrictSummary>(districtPayload)
    const microhabitat = decodeCompactTable<ProcessedMicrohabitatContext>(microPayload)
    const attribution = attributionPayload
      ? decodeCompactTable<ProcessedAttributionContext>(attributionPayload)
      : []
    if (records.some((record) => record.year !== year || record.quarter !== quarter)) {
      throw new Error(`${periodKey} 决策分片发生时间串片`)
    }
    return {
      manifest,
      records,
      gridById: new Map(records.map((record) => [record.grid_id, record])),
      districtSummaries,
      microhabitatByGrid: new Map(microhabitat.map((record) => [record.grid_id, record])),
      attributionByGrid: new Map(attribution.map((record) => [record.grid_id, record])),
      rules: isRecord(rulesPayload) ? rulesPayload : {},
      knowledge: isRecord(knowledgePayload) ? knowledgePayload : {},
    }
  }

  return { loadManifest, loadDataset }
}
