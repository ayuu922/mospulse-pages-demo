import { describe, expect, it } from 'vitest'
import { resolveConfiguredDataSource } from './dataSource'

describe('resolveConfiguredDataSource', () => {
  it('默认使用 processed，并保留 mock 与 api 显式切换', () => {
    expect(resolveConfiguredDataSource(undefined)).toBe('processed')
    expect(resolveConfiguredDataSource('processed')).toBe('processed')
    expect(resolveConfiguredDataSource('mock')).toBe('mock')
    expect(resolveConfiguredDataSource('api')).toBe('api')
    expect(resolveConfiguredDataSource('unexpected')).toBe('processed')
  })
})
