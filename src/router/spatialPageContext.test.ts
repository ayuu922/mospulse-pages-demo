import { describe, expect, it } from 'vitest'
import {
  resolveAiScopeFromSpatialContext,
  resolveMicrohabitatPeriod,
} from './spatialPageContext'

describe('spatialPageContext', () => {
  it('微生境只把共享年份作为导航上下文，2026仍读取历史季度归因背景', () => {
    expect(resolveMicrohabitatPeriod(2024, 2)).toEqual({
      attributionQuarter: 2,
      hotspotYear: 2024,
      hotspotQuarter: 2,
      futureOutlook: false,
    })
    expect(resolveMicrohabitatPeriod(2026, 3)).toEqual({
      attributionQuarter: 3,
      hotspotYear: 2025,
      hotspotQuarter: 3,
      futureOutlook: true,
    })
  })

  it('AI只在存在合法网格时进入grid scope，否则保留既有scope', () => {
    expect(resolveAiScopeFromSpatialContext('R098_C041', 'district')).toBe('grid')
    expect(resolveAiScopeFromSpatialContext(null, 'district')).toBe('district')
    expect(resolveAiScopeFromSpatialContext(null, 'grid')).toBe('grid')
  })
})
