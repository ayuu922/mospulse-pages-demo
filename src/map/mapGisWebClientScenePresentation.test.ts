import { describe, expect, it } from 'vitest'
import {
  SCENE_BASE_ZOOM,
  SCENE_INITIAL_TILT_DEGREES,
  SCENE_INITIAL_PITCH,
  SCENE_RMAX_DOMAIN_MAX,
  SCENE_RMAX_DOMAIN_MIN,
  SCENE_RMAX_MAX_HEIGHT,
  SCENE_SELECTED_ZOOM,
  SCENE_TARGET_LATITUDE_COMPENSATION_DEGREES,
  getSceneInitialView,
  getSceneRmaxExtrusionHeight,
} from './mapGisWebClientScenePresentation'

type TestFeature = {
  id: string
  geometry: {
    type: 'Polygon'
    coordinates: number[][][]
  }
}

function rectangle(id: string, xmin: number, ymin: number, xmax: number, ymax: number): TestFeature {
  return {
    id,
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [xmin, ymin],
        [xmax, ymin],
        [xmax, ymax],
        [xmin, ymax],
        [xmin, ymin],
      ]],
    },
  }
}

function collection(features: TestFeature[]) {
  return { type: 'FeatureCollection' as const, features }
}

describe('MapGIS WebClient Scene initial target', () => {
  it('uses a fixed 30 degree tilt and the measured south compensation', () => {
    expect(SCENE_INITIAL_TILT_DEGREES).toBe(30)
    expect(SCENE_INITIAL_PITCH).toBeCloseTo(-Math.PI / 6, 12)
    expect(SCENE_BASE_ZOOM).toBe(10)
    expect(SCENE_SELECTED_ZOOM).toBe(12)
    expect(SCENE_TARGET_LATITUDE_COMPENSATION_DEGREES).toBeCloseTo(0.3537964826125, 13)
  })

  it('keeps longitude and moves the collection target south by the measured compensation', () => {
    const result = getSceneInitialView(collection([
      rectangle('west', 112.9500192178, 22.5609155804, 113.5, 23.2475945778),
      rectangle('east', 113.5, 22.5609155804, 114.0542732812, 23.9342735752),
    ]), null)

    if (!result) throw new Error('expected a collection-centered initial view')
    expect(result.center[0]).toBeCloseTo(113.5021462495, 10)
    expect(result.center[1]).toBeCloseTo(22.8937980951875, 10)
    expect(result?.center).not.toEqual([113.275, 23.125])
    expect(result?.zoom).toBe(SCENE_BASE_ZOOM)
    expect(result).toHaveProperty('orientation', {
      heading: 0,
      pitch: -Math.PI / 6,
      roll: 0,
    })
  })

  it('uses the nearest valid grid center when the collection extent center is in a gap', () => {
    const result = getSceneInitialView(collection([
      rectangle('west', 0, 0, 1, 1),
      rectangle('east', 3, 0, 4, 1),
    ]), null)

    expect(result?.center[0]).toBeCloseTo(0.5, 10)
    expect(result?.center[1]).toBeCloseTo(0.1462035173875, 10)
    expect(result?.zoom).toBe(SCENE_BASE_ZOOM)
  })

  it('uses a valid selected grid center and the selected zoom preset', () => {
    const result = getSceneInitialView(collection([
      rectangle('grid-1', 0, 0, 1, 1),
      rectangle('grid-2', 10, 20, 12, 24),
    ]), 'grid-2')

    expect(result?.center[0]).toBeCloseTo(11, 10)
    expect(result?.center[1]).toBeCloseTo(21.6462035173875, 10)
    expect(result?.zoom).toBe(SCENE_SELECTED_ZOOM)
    expect(result).toHaveProperty('orientation', {
      heading: 0,
      pitch: -Math.PI / 6,
      roll: 0,
    })
  })

  it('falls back to the collection center for an invalid selected grid', () => {
    const result = getSceneInitialView(collection([
      rectangle('grid-1', 10, 20, 12, 24),
    ]), 'missing-grid')

    expect(result?.center[0]).toBeCloseTo(11, 10)
    expect(result?.center[1]).toBeCloseTo(21.6462035173875, 10)
    expect(result?.zoom).toBe(SCENE_BASE_ZOOM)
  })

  it('returns no initial target for an empty collection', () => {
    expect(getSceneInitialView(collection([]), null)).toBeNull()
  })
})

describe('MapGIS WebClient Scene Rmax height', () => {
  it('uses the fixed P99 domain and quadratic maximum height', () => {
    expect(SCENE_RMAX_DOMAIN_MIN).toBe(0)
    expect(SCENE_RMAX_DOMAIN_MAX).toBe(2.6131780982017516)
    expect(SCENE_RMAX_MAX_HEIGHT).toBe(2400)
  })

  it('maps the fixed-domain boundary and midpoint literals', () => {
    expect(getSceneRmaxExtrusionHeight(0)).toBe(0)
    expect(getSceneRmaxExtrusionHeight(1.3065890491008758)).toBe(600)
    expect(getSceneRmaxExtrusionHeight(2.6131780982017516)).toBe(2400)
    expect(getSceneRmaxExtrusionHeight(3.5)).toBe(2400)
  })

  it('uses safe zero for non-finite inputs', () => {
    expect(getSceneRmaxExtrusionHeight(Number.NaN)).toBe(0)
    expect(getSceneRmaxExtrusionHeight(Number.POSITIVE_INFINITY)).toBe(0)
    expect(getSceneRmaxExtrusionHeight(null)).toBe(0)
  })

  it('is strictly increasing inside the unclamped domain and non-decreasing at the cap', () => {
    expect(getSceneRmaxExtrusionHeight(0.6532945245504379)).toBe(150)
    expect(getSceneRmaxExtrusionHeight(1.9598835736513137)).toBe(1350)
    expect(getSceneRmaxExtrusionHeight(1.9598835736513137))
      .toBeGreaterThan(getSceneRmaxExtrusionHeight(0.6532945245504379))
    expect(getSceneRmaxExtrusionHeight(3)).toBe(getSceneRmaxExtrusionHeight(4))
  })
})
