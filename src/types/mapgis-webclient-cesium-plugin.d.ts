declare module '@mapgis/webclient-common' {
  interface FeatureOptions {
    geometry: Point | Polygon | MultiPolygon
    symbol?: TextSymbol | SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol | PolygonSymbol3D
  }

  export class Edges3D {
    constructor(options: { color?: Color; size?: number })
    color?: Color
    size?: number
  }

  export class FillSymbol3DLayer {
    constructor(options: { material: ColorMaterial })
    material: ColorMaterial
  }

  export class MultiPolygon {
    constructor(options: { coordinates: number[][][][]; spatialReference?: SpatialReference })
    coordinates: number[][][][]
  }

  export class ColorMaterial {
    constructor(options: { color: Color })
    color: Color
  }

  export class ExtrudeSymbol3DLayer {
    constructor(options: { material: ColorMaterial; size: number; edges?: Edges3D })
    material: ColorMaterial
    size: number
    edges?: Edges3D
  }

  export class PolygonSymbol3D {
    constructor(options: { symbolLayers: Array<FillSymbol3DLayer | ExtrudeSymbol3DLayer> })
    symbolLayers: Array<FillSymbol3DLayer | ExtrudeSymbol3DLayer>
  }
}

declare module '@mapgis/webclient-cesium-plugin' {
  import type { Map, Point } from '@mapgis/webclient-common'

  interface SceneViewOptions {
    viewId: string
    map: Map
    center?: Point
    zoom?: number
    heading?: number
    tilt?: number
    [key: string]: unknown
  }

  export interface SceneViewPointerEvent {
    x?: number
    y?: number
    mapPoint?: unknown
  }

  export interface SceneViewHitGraphic {
    id?: string | number
    attributes?: Record<string, unknown>
  }

  export interface SceneViewHitTestResult {
    layer?: unknown
    graphic?: SceneViewHitGraphic
    mapPoint?: unknown
  }

  export class SceneView {
    constructor(options: SceneViewOptions)
    readonly map: Map
    loaded?: boolean
    on(event: string, handler: (event?: SceneViewPointerEvent) => void): this
    off(event: string, handler: (event?: SceneViewPointerEvent) => void): this
    hitTest(screenPoint: { x: number; y: number }): Promise<SceneViewHitTestResult[]> | SceneViewHitTestResult[]
    goTo(target: unknown, options?: unknown): Promise<unknown>
    destroy(): void
  }
}
