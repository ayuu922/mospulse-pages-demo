import { describe, expect, it } from 'vitest'
import { buildCsv, createExportFilename, isFormalHotspotClass } from './resultExport'

describe('resultExport', () => {
  it('生成含BOM且能安全转义逗号、引号和换行的CSV', () => {
    const csv = buildCsv(['grid_id', '说明'], [{ grid_id: 'R001_C001', 说明: '热点,"核查"\n现场' }])
    expect(csv).toBe('\uFEFFgrid_id,说明\r\nR001_C001,"热点,""核查""\n现场"')
  })

  it('文件名只包含规范化空间上下文而不包含地址原文', () => {
    expect(createExportFilename('risk', { year: 2025, quarter: 3, regionId: 'guangzhou', gridId: 'R098_C041' }))
      .toBe('mosquitoai-risk-2025-q3-guangzhou-R098_C041.csv')
  })

  it('H90只用于展示而不是正式热点', () => {
    expect(isFormalHotspotClass('hotspot_99')).toBe(true)
    expect(isFormalHotspotClass('hotspot_95')).toBe(true)
    expect(isFormalHotspotClass('hotspot_90')).toBe(false)
  })
})
