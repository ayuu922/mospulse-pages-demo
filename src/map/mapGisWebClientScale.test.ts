import { describe, expect, it } from 'vitest'
import {
  calculateHorizontalDistanceMeters,
  createMapScaleReadout,
} from './mapGisWebClientScale'

describe('MapGIS WebClient 比例尺计算', () => {
  it('把真实屏幕对应的地理距离归一化为可读的米制刻度', () => {
    const readout = createMapScaleReadout(
      [113, 23],
      [113.005, 23],
      100,
    )

    expect(readout).not.toBeNull()
    expect(readout?.label).toBe('500 m')
    expect(readout?.widthPx).toBeGreaterThan(90)
    expect(readout?.widthPx).toBeLessThanOrEqual(100)
  })

  it('在公里级距离使用真实的公里刻度并保留目标宽度比例', () => {
    const first: readonly [number, number] = [113, 23]
    const second: readonly [number, number] = [113.1, 23]
    const rawDistance = calculateHorizontalDistanceMeters(first, second)
    const readout = createMapScaleReadout(first, second, 100)

    expect(rawDistance).toBeGreaterThan(10_000)
    expect(readout?.label).toBe('10 km')
    expect(readout?.widthPx).toBeGreaterThan(90)
    expect(readout?.widthPx).toBeLessThanOrEqual(100)
  })

  it('拒绝无效坐标、零距离和无效屏幕宽度', () => {
    expect(createMapScaleReadout([113, 23], [113, 23], 100)).toBeNull()
    expect(createMapScaleReadout([Number.NaN, 23], [113, 23], 100)).toBeNull()
    expect(createMapScaleReadout([113, 23], [113.01, 23], 0)).toBeNull()
  })
})
