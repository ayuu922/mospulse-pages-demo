import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '..', '..', 'public', 'processed-data', 'report')
const json = async (file: string) => JSON.parse(await readFile(resolve(root, file), 'utf8'))
const decode = (table: { columns: string[]; rows: unknown[][] }) => table.rows.map((row) => Object.fromEntries(table.columns.map((column, index) => [column, row[index]])))

describe('processed report assets', () => {
  it('提供20期、7866网格索引和220个区县轻量分片', async () => {
    const manifest = await json('manifest.json')
    const index = await json(manifest.gridIndexFile)
    expect(manifest.schemaVersion).toBe('mosquitoai_processed_report_v1')
    expect(Object.keys(manifest.regionFiles)).toHaveLength(20)
    expect(Object.values(manifest.gridFiles).flatMap((files) => Object.values(files as object))).toHaveLength(220)
    expect(Object.keys(index)).toHaveLength(7866)
  })

  it('2025Q3典型网格保留正式风险和Root结构化决策投影', async () => {
    const manifest = await json('manifest.json')
    const index = await json(manifest.gridIndexFile)
    const table = await json(manifest.gridFiles['2025-Q3'][index.R098_C041.district_code])
    const row = decode(table).find((item) => item.grid_id === 'R098_C041')
    expect(row).toMatchObject({ risk_source: 'historical_reconstruction', value_source: 'observed' })
    const priority = row?.decision_priority as { key: string }
    const actions = row?.actions as unknown[]
    expect(priority.key).toBe('high_priority_inspection')
    expect(actions.length).toBeGreaterThan(0)
    expect(row?.attribution).not.toBeNull()
  })

  it('2026Q2典型网格使用风险展望且不存在归因', async () => {
    const manifest = await json('manifest.json')
    const index = await json(manifest.gridIndexFile)
    const table = await json(manifest.gridFiles['2026-Q2'][index.R087_C036.district_code])
    const row = decode(table).find((item) => item.grid_id === 'R087_C036')
    expect(row).toMatchObject({ risk_source: 'future_outlook', value_source: null, attribution: null })
    expect(JSON.stringify(row)).not.toContain('shap_value')
  })
})
