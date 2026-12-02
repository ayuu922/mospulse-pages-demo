import type { ProcessedReportDataset, ProcessedReportGridRecord, ProcessedReportManifest, ProcessedReportRegionRecord } from '@/types/processedReport'
import type { QuarterNumber, RegionId } from '@/types/viewModels/common'

export type ProcessedReportJsonLoader = (url: string) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`成果简报数据加载失败：${response.status}`)
  return response.json() as Promise<unknown>
}

function siblingUrl(manifestUrl: string, file: string) {
  return file.startsWith('/') ? file : `${manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1)}${file}`
}

function decode<T extends object>(payload: unknown): T[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) throw new Error('成果简报紧凑表格式不正确')
  const columns = payload.columns
  if (!columns.every((column) => typeof column === 'string')) throw new Error('成果简报列名无效')
  return payload.rows.map((row) => {
    if (!Array.isArray(row) || row.length !== columns.length) throw new Error('成果简报紧凑表列数不一致')
    return Object.fromEntries(columns.map((column, index) => [column, row[index]])) as T
  })
}

export function createProcessedReportRepository(manifestUrl: string, loader: ProcessedReportJsonLoader = fetchJson) {
  const cache = new Map<string, Promise<unknown>>()
  const load = (url: string) => {
    const cached = cache.get(url)
    if (cached) return cached
    const pending = loader(url).catch((error: unknown) => { cache.delete(url); throw error })
    cache.set(url, pending)
    return pending
  }

  async function loadManifest() {
    const payload = await load(manifestUrl)
    if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_report_v1') throw new Error('成果简报清单格式不正确')
    return payload as unknown as ProcessedReportManifest
  }

  async function loadDataset(query: { year: number; quarter: QuarterNumber; regionId: RegionId; gridId?: string | null }): Promise<ProcessedReportDataset> {
      const manifest = await loadManifest()
      const period = `${query.year}-Q${query.quarter}`
      const regionFile = manifest.regionFiles[period]
      if (!regionFile) throw new Error(`成果简报缺少 ${period} 区域分片`)
      const indexUrl = siblingUrl(manifestUrl, manifest.gridIndexFile)
      const [indexPayload, regionPayload] = await Promise.all([load(indexUrl), load(siblingUrl(manifestUrl, regionFile))])
      const regions = decode<ProcessedReportRegionRecord>(regionPayload)
      let selectedGrid: ProcessedReportGridRecord | null = null
      if (query.gridId) {
        if (!isRecord(indexPayload)) throw new Error('成果简报网格索引格式不正确')
        const gridIndexEntry = indexPayload[query.gridId]
        if (!isRecord(gridIndexEntry)) throw new Error(`未找到网格 ${query.gridId}`)
        const districtCode = String(gridIndexEntry.district_code)
        const gridFile = manifest.gridFiles[period]?.[districtCode]
        if (!gridFile) throw new Error(`成果简报缺少 ${period}/${districtCode} 网格分片`)
        selectedGrid = decode<ProcessedReportGridRecord>(await load(siblingUrl(manifestUrl, gridFile))).find((row) => row.grid_id === query.gridId) ?? null
        if (!selectedGrid) throw new Error(`当前时间片未找到网格 ${query.gridId}`)
        if (query.year === 2026 && selectedGrid.attribution != null) throw new Error('2026成果简报不得包含环境归因')
      }
    return { regions, selectedGrid }
  }
  return { loadManifest, load: loadDataset, loadDataset }
}
