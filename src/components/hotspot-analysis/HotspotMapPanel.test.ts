import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import panelSource from './HotspotMapPanel.vue?raw'

const runtimePath = resolve(__dirname, 'MapGisWebClientHotspotRuntime.vue')

describe('HotspotMapPanel MapGIS 底图契约', () => {
  it('由单一 MapGIS runtime 同时承载底图、热点格网、区县边界和选中高亮', () => {
    expect(panelSource).toContain('MapGisWebClientHotspotRuntime')
    expect(panelSource).toContain('@select-grid="emit(\'select-grid\', $event)"')
    expect(panelSource).toContain(':grid-collection="hotspotGridCollection"')
    expect(panelSource).toContain(':district-boundaries="districtBoundaries"')
    expect(panelSource).toContain(':selected-grid-id="selectedGridId"')
    expect(panelSource).toContain(':tools="toolbarTools"')
    expect(panelSource).toContain('区县边界')
    expect(panelSource).not.toContain('createHotspotLabelCollection')
    expect(panelSource).not.toContain(':label-collection=')
    expect(panelSource).not.toContain('GeoJsonGridRenderer')
    expect(panelSource).not.toContain('MockGridRenderer')
    expect(panelSource).not.toContain('const zoom = ref')
    expect(panelSource).not.toContain('zoom-in')
  })

  it('热点 runtime 采用风险分析页相同的生命周期、图层替换和命中契约', () => {
    expect(existsSync(runtimePath)).toBe(true)
    if (!existsSync(runtimePath)) return

    const runtimeSource = readFileSync(runtimePath, 'utf8')
    expect(runtimeSource).toContain(':id="viewId"')
    expect(runtimeSource).toContain('createMapGisWebClientRuntime')
    expect(runtimeSource).toContain('resolveMapGisWebClientConfig')
    expect(runtimeSource).toContain('createOperationalLayers')
    expect(runtimeSource).toContain('createHotspotGridLayer')
    expect(runtimeSource).toContain('createSelectedHotspotGridLayer')
    expect(runtimeSource).toContain('replaceOperationalLayer')
    expect(runtimeSource).toContain('hitTest')
    expect(runtimeSource).toContain('runtime?.destroy()')
  })
})
