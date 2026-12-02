import { describe, expect, it } from 'vitest'
import type {
  GlobalSearchCatalogEntry,
  GlobalSearchGridResult,
} from '@/types/globalSearch'
import {
  isCompleteGridQuery,
  normalizeGlobalQuery,
  normalizeGridQuery,
  searchGlobalCatalog,
} from './globalSearch'

const catalog: readonly GlobalSearchCatalogEntry[] = [
  {
    id: 'feature-risk-exact',
    kind: 'feature',
    title: '风险',
    description: '风险页面',
    aliases: ['风险'],
    stableOrder: 2,
    icon: 'risk',
    routePath: '/risk',
  },
  {
    id: 'metric-risk-prefix',
    kind: 'metric',
    title: '风险预测',
    description: '风险指标',
    aliases: ['风险预测'],
    stableOrder: 1,
    icon: 'risk',
    routePath: '/risk',
  },
  {
    id: 'district-risk',
    kind: 'district',
    title: '风险区县',
    description: '区县',
    aliases: ['风险区县'],
    stableOrder: 0,
    icon: 'district',
    regionId: 'district-440103',
  },
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `feature-extra-${index}`,
    kind: 'feature' as const,
    title: `风险附加${index}`,
    description: '附加功能',
    aliases: ['风险'],
    stableOrder: 20 + index,
    icon: 'risk',
    routePath: '/risk',
  })),
]

const gridResult: GlobalSearchGridResult = {
  id: 'grid:R087_C036',
  kind: 'grid',
  title: 'R087_C036',
  description: '荔湾区 · 2025 Q3',
  gridId: 'R087_C036',
  regionId: 'district-440103',
  regionName: '荔湾区',
  year: 2025,
  quarter: 3,
  stableOrder: 0,
}

describe('globalSearch pure matcher', () => {
  it('normalizes ordinary text and grid candidates without fuzzy matching', () => {
    expect(normalizeGlobalQuery('  ＡＩ\u3000 决策  ')).toBe('ai 决策')
    expect(normalizeGlobalQuery('  gI*  ')).toBe('Gi*')
    expect(normalizeGlobalQuery(' RMAX ')).toBe('rmax')
    expect(normalizeGridQuery(' r087 _ c036 ')).toBe('R087_C036')
    expect(normalizeGridQuery('R087-C036')).toBe('R087-C036')
    expect(normalizeGlobalQuery('')).toBe('')
  })

  it('recognizes only complete formal grid IDs', () => {
    expect(isCompleteGridQuery('R087_C036')).toBe(true)
    expect(isCompleteGridQuery(' r087 _ c036 ')).toBe(true)
    expect(isCompleteGridQuery('R087')).toBe(false)
    expect(isCompleteGridQuery('R87_C036')).toBe(false)
    expect(isCompleteGridQuery('R087-C036')).toBe(false)
    expect(isCompleteGridQuery('R087_C036_extra')).toBe(false)
  })

  it('ranks exact before prefix/contains, then uses category and stable order', () => {
    const groups = searchGlobalCatalog('风险', catalog)

    expect(groups.featureMetric.slice(0, 3).map((entry) => entry.id)).toEqual([
      'feature-risk-exact',
      'feature-extra-0',
      'feature-extra-1',
    ])
    expect(groups.district.map((entry) => entry.id)).toEqual(['district-risk'])
    expect(groups.grid).toEqual([])
    expect(groups.featureMetric.length + groups.district.length + groups.grid.length).toBe(8)
  })

  it('merges a validated grid only for its exact normalized query', () => {
    const groups = searchGlobalCatalog('r087_c036', catalog, gridResult)

    expect(groups.grid).toEqual([gridResult])
    expect(groups.featureMetric).toEqual([])
    expect(groups.district).toEqual([])
    expect(searchGlobalCatalog('R087', catalog, gridResult).grid).toEqual([])
  })

  it('is deterministic and does not access external services or DOM', () => {
    const first = searchGlobalCatalog('风险', catalog)
    const second = searchGlobalCatalog('风险', catalog)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
  })
})
