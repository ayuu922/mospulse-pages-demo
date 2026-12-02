import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(__dirname, 'HotspotAnalysisView.vue'), 'utf8')

describe('HotspotAnalysisView formal district boundary contract', () => {
  it('loads existing RiskScene district boundaries and passes them to the hotspot map', () => {
    expect(source).toContain('dataAdapter.loadRiskScene')
    expect(source).toContain('districtBoundaries')
    expect(source).toContain(':district-boundaries="districtBoundaries"')
    expect(source).not.toContain('createHotspotLabelCollection')
  })
})
