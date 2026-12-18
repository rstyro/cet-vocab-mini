import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const DAY = 24 * 60 * 60 * 1000
const MINUTE = 60 * 1000

type Store = Record<string, unknown>

type ProgressModule = typeof import('@/composables/useProgress')

let store: Store
let showToast: ReturnType<typeof vi.fn>
/** 当前用例加载的那一份模块实例，afterEach 用它把 400ms 防抖写盘提前做掉 */
let loaded: ProgressModule | null = null

function stubUni() {
  vi.stubGlobal('uni', {
    getStorageSync: (key: string) => (key in store ? store[key] : ''),
    setStorageSync: (key: string, value: unknown) => {
      store[key] = value
    },
    removeStorageSync: (key: string) => {
      delete store[key]
    },
    showToast
  })
}

async function loadProgress() {
  loaded = await import('@/composables/useProgress')
  return loaded
}

beforeEach(() => {
  store = {}
  showToast = vi.fn()
  vi.resetModules()
  stubUni()
})

afterEach(() => {
  // 防抖写盘是 setTimeout 400ms：不在这里收尾，它会在下一个用例里改掉 store，造成随机失败
  loaded?.flushProgress()
  loaded = null
  vi.unstubAllGlobals()
})

describe('记忆曲线', () => {
  it('新词答「认识」进 box 1，1 天后到期', async () => {
    const { answer, memories } = await loadProgress()
    const now = 1_700_000_000_000
    const mem = answer('alpha.mp3', 'good', now)

    expect(mem.b).toBe(1)
    expect(mem.r).toBe(1)
    expect(mem.l).toBe(0)
    expect(mem.d).toBe(now + DAY)
    expect(memories.value['alpha.mp3']).toEqual(mem)
  })

  it('答「模糊」不升级，明天再练', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    answer('beta.mp3', 'good', now)
    const mem = answer('beta.mp3', 'hard', now)

    expect(mem.b).toBe(1)
    expect(mem.d).toBe(now + DAY)
    expect(mem.l).toBe(0)
  })

  it('答「不认识」清零并记一次遗忘，10 分钟后再来', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    answer('gamma.mp3', 'good', now)
    const mem = answer('gamma.mp3', 'again', now)

    expect(mem.b).toBe(0)
    expect(mem.l).toBe(1)
    expect(mem.d).toBe(now + 10 * MINUTE)
  })

  it('连续答对三次算掌握，间隔逐级拉长', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    answer('delta.mp3', 'good', now)
    answer('delta.mp3', 'good', now)
    const mem = answer('delta.mp3', 'good', now)

    expect(mem.b).toBe(3)
    expect(mem.d).toBe(now + 7 * DAY)
  })

  it('box 封顶 5，间隔 30 天', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    for (let i = 0; i < 8; i++) answer('epsilon.mp3', 'good', now)
    const mem = answer('epsilon.mp3', 'good', now)

    expect(mem.b).toBe(5)
    expect(mem.d).toBe(now + 30 * DAY)
  })

  it('小测答对不升记忆盒，只把到期时间推后', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    answer('zeta.mp3', 'good', now)
    const before = answer('zeta.mp3', 'good', now)
    expect(before.b).toBe(2)

    const mem = answer('zeta.mp3', 'good', now, 'quiz')
    expect(mem.b).toBe(2)
    expect(mem.d).toBe(now + 3 * DAY)
  })

  it('小测答对新词最高只到 box 1', async () => {
    const { answer } = await loadProgress()
    const now = 1_700_000_000_000
    const mem = answer('eta.mp3', 'good', now, 'quiz')

    expect(mem.b).toBe(1)
    expect(mem.d).toBe(now + DAY)
  })
})

describe('旧数据迁移', () => {
  it('把 v1 已认集合迁成已掌握，并落盘 v2', async () => {
    store['cet4-known-v1'] = ['one.mp3', 'two.mp3', 123 as unknown as string]
    const { memories } = await loadProgress()

    expect(Object.keys(memories.value)).toEqual(['one.mp3', 'two.mp3'])
    expect(memories.value['one.mp3'].b).toBe(3)
    expect(store['cet4-progress-v2']).toBeTruthy()
  })

  it('v2 已存在时不再重复迁移', async () => {
    store['cet4-known-v1'] = ['one.mp3']
    store['cet4-progress-v2'] = {
      version: 2,
      words: { 'two.mp3': { b: 1, d: 0, l: 0, r: 1, t: 0 } }
    }
    const { memories } = await loadProgress()

    expect(Object.keys(memories.value)).toEqual(['two.mp3'])
  })

  it('清空记录时连旧 key 一起删，避免重启后被迁回来', async () => {
    store['cet4-known-v1'] = ['one.mp3']
    const { useProgress, memories } = await loadProgress()
    const { reset } = useProgress()

    expect(Object.keys(memories.value)).toHaveLength(1)
    reset()
    expect(memories.value).toEqual({})
    expect(store['cet4-known-v1']).toBeUndefined()
    expect(store['cet4-progress-v2']).toBeUndefined()
  })
})

describe('队列统计', () => {
  it('按到期时间排序，未到期的词不进复习队列', async () => {
    const { answer, dueRows } = await loadProgress()
    const now = 1_700_000_000_000
    answer('a.mp3', 'again', now) // 10 分钟后到期
    answer('b.mp3', 'good', now) // 明天到期

    const rows = [
      ['a', '', '', 0, 'a.mp3', 1, 1],
      ['b', '', '', 0, 'b.mp3', 1, 1]
    ] as unknown as Parameters<typeof dueRows>[0]

    expect(dueRows(rows, now)).toEqual([])
    expect(dueRows(rows, now + 11 * MINUTE).map((r) => r[4])).toEqual(['a.mp3'])
    expect(dueRows(rows, now + DAY + MINUTE).map((r) => r[4])).toEqual(['a.mp3', 'b.mp3'])
  })

  it('统计已学、已掌握与到期数', async () => {
    const { answer, statsOf } = await loadProgress()
    const now = 1_700_000_000_000
    answer('a.mp3', 'good', now)
    answer('a.mp3', 'good', now)
    answer('a.mp3', 'good', now) // box 3 → 已掌握
    answer('b.mp3', 'again', now) // box 0，10 分钟后到期

    const rows = [
      ['a', '', '', 0, 'a.mp3', 1, 1],
      ['b', '', '', 0, 'b.mp3', 1, 1],
      ['c', '', '', 0, 'c.mp3', 1, 1]
    ] as unknown as Parameters<typeof statsOf>[0]

    expect(statsOf(rows, now)).toEqual({ total: 3, learned: 2, mastered: 1, due: 0 })
    expect(statsOf(rows, now + 20 * MINUTE).due).toBe(1)
  })
})
