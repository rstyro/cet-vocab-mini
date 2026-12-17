import { describe, expect, it } from 'vitest'
import { searchWords } from '@/composables/useVocab'

describe('搜词', () => {
  it('空查询返回空', () => {
    expect(searchWords('')).toEqual([])
    expect(searchWords('   ')).toEqual([])
  })

  it('单词精确命中排最前', () => {
    const res = searchWords('abandon')
    expect(res.length).toBeGreaterThan(0)
    expect(res[0][0].toLowerCase()).toBe('abandon')
  })

  it('前缀命中排在词中包含之前', () => {
    const res = searchWords('ab', 50)
    const prefixCount = res.filter((r) => r[0].toLowerCase().startsWith('ab')).length
    expect(prefixCount).toBeGreaterThan(0)
    // 前面的都是前缀命中，后面的才允许是词中包含
    const firstPart = res.slice(0, prefixCount)
    const rest = res.slice(prefixCount)
    expect(firstPart.every((r) => r[0].toLowerCase().startsWith('ab'))).toBe(true)
    expect(rest.every((r) => !r[0].toLowerCase().startsWith('ab'))).toBe(true)
  })

  it('支持中文释义搜索', () => {
    const res = searchWords('放弃')
    expect(res.length).toBeGreaterThan(0)
    expect(res.some((r) => r[2].includes('放弃'))).toBe(true)
  })

  it('大小写不敏感，结果不超过 limit', () => {
    const upper = searchWords('ABANDON')
    const lower = searchWords('abandon')
    expect(upper[0][4]).toBe(lower[0][4])

    const limited = searchWords('a', 5)
    expect(limited).toHaveLength(5)
  })
})
