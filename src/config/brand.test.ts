import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { productBrand } from './brand'

describe('productBrand', () => {
  it('为所有产品入口提供统一的正式品牌文案', () => {
    expect(productBrand).toEqual({
      name: '蚊风而动 MosPulse',
      subtitle: '城市蚊媒风险空间智能研判与辅助决策平台',
      shortName: 'MosPulse',
    })
  })

  it('uses the short product name as the browser title', () => {
    const documentSource = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

    expect(documentSource).toContain('<title>MosPulse</title>')
    expect(documentSource).not.toContain('<title>Vite App</title>')
  })
})
