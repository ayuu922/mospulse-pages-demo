declare module '@mapgis/webclient-common' {
  export class MultiPolygon {
    constructor(options: { coordinates: number[][][][]; spatialReference?: SpatialReference })
  }

  export class ColorMaterial {
    constructor(options: { color: Color })
  }

  export class ExtrudeSymbol3DLayer {
    constructor(options: { material: ColorMaterial; size: number })
  }

  export class PolygonSymbol3D {
    constructor(options: { symbolLayers: ExtrudeSymbol3DLayer[] })
  }
}

declare module '@mapgis/webclient-cesium-plugin' {
  export class SceneView {
    constructor(options: Record<string, unknown>)
    on(eventType: string, handler: (event: { x: number; y: number }) => void): unknown
    off(eventType: string, handler: (event: { x: number; y: number }) => void): unknown
    hitTest(screenPoint: { x: number; y: number }): Promise<unknown[]>
    goTo(target: unknown, options?: unknown): Promise<unknown>
    destroy(): void
  }
}

declare module '@mapgis/cesium' {
  const Cesium: Record<string, unknown>
  export = Cesium
}
