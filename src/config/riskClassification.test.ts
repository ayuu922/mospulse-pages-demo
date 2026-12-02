import { describe, expect, it } from 'vitest'

import {
  RISK_CLASSIFICATION_VERSION,
  classifyRiskScore,
} from '@/config/riskClassification'

describe('gzcdc_rmax_v1', () => {
  it('keeps exact thresholds in the preceding right-closed level', () => {
    expect(RISK_CLASSIFICATION_VERSION).toBe('gzcdc_rmax_v1')
    expect(classifyRiskScore(0)).toBe(1)
    expect(classifyRiskScore(1)).toBe(1)
    expect(classifyRiskScore(1.000001)).toBe(2)
    expect(classifyRiskScore(2)).toBe(2)
    expect(classifyRiskScore(2.000001)).toBe(3)
    expect(classifyRiskScore(3)).toBe(3)
    expect(classifyRiskScore(3.000001)).toBe(4)
  })
})
