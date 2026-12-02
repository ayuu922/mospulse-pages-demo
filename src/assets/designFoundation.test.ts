import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const baseStyles = readFileSync(join(process.cwd(), 'src/assets/base.css'), 'utf8')

describe('global design foundation', () => {
  it('prioritizes Chinese system fonts for a Chinese-first product', () => {
    const pingFangIndex = baseStyles.indexOf('"PingFang SC"')
    const microsoftYaHeiIndex = baseStyles.indexOf('"Microsoft YaHei"')
    const interIndex = baseStyles.indexOf('Inter')

    expect(pingFangIndex).toBeGreaterThan(-1)
    expect(microsoftYaHeiIndex).toBeGreaterThan(pingFangIndex)
    expect(interIndex === -1 || pingFangIndex < interIndex).toBe(true)
  })

  it('provides a consistent keyboard focus treatment and reduced-motion fallback', () => {
    expect(baseStyles).toMatch(/:focus-visible\s*\{[\s\S]*outline:/u)
    expect(baseStyles).toContain('@media (prefers-reduced-motion: reduce)')
    expect(baseStyles).toContain('--duration-fast: 170ms')
  })
})
