import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Store = Record<string, unknown>
let store: Store

function stubUni() {
  vi.stubGlobal('uni', {
    getStorageSync: (key: string) => (key in store ? store[key] : ''),
    setStorageSync: (key: string, value: unknown) => {
      store[key] = value
    },
    removeStorageSync: (key: string) => {
      delete store[key]
    },
    showToast: vi.fn()
  })
}

beforeEach(() => {
  store = {}
  vi.resetModules()
  stubUni()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('错词本', () => {
  it('答「不认识」才进本，答「认识」不进', async () => {
    const { answer } = await import('@/composables/useProgress')
    const { wrongCount, wrongEntries } = await import('@/composables/useWrongBook')

    answer('able.mp3', 'good')
    expect(wrongCount.value).toBe(0)

    answer('abandon.mp3', 'again')
    expect(wrongCount.value).toBe(1)
    expect(wrongEntries()[0].row[4]).toBe('abandon.mp3')
  })

  it('忘得多的排前面，重复答错次数会累加', async () => {
    const { answer } = await import('@/composables/useProgress')
    const { wrongEntries } = await import('@/composables/useWrongBook')

    answer('able.mp3', 'again')
    answer('abandon.mp3', 'again')
    answer('abandon.mp3', 'again')

    const list = wrongEntries()
    expect(list[0].row[4]).toBe('abandon.mp3')
    expect(list[0].mem.l).toBe(2)
  })

  it('答对一次自动移出错词本', async () => {
    const { answer, memories } = await import('@/composables/useProgress')
    const { wrongCount, wrongEntries } = await import('@/composables/useWrongBook')

    answer('abandon.mp3', 'again')
    answer('abandon.mp3', 'again')
    expect(wrongCount.value).toBe(1)
    expect(wrongEntries()[0].mem.l).toBe(2)

    const mem = answer('abandon.mp3', 'good')
    expect(mem.l).toBe(0)
    expect(memories.value['abandon.mp3'].l).toBe(0)
    expect(wrongCount.value).toBe(0)
    expect(wrongEntries()).toEqual([])
  })

  it('答「模糊」不会移出错词本', async () => {
    const { answer } = await import('@/composables/useProgress')
    const { wrongCount } = await import('@/composables/useWrongBook')

    answer('abandon.mp3', 'again')
    answer('abandon.mp3', 'hard')
    expect(wrongCount.value).toBe(1)
  })

  it('「移出错词本」只清连续遗忘次数，记忆盒和到期时间不动', async () => {
    const { answer, memories, clearLapse } = await import('@/composables/useProgress')
    const { wrongCount } = await import('@/composables/useWrongBook')

    const mem = answer('abandon.mp3', 'good')
    answer('abandon.mp3', 'again')
    const before = memories.value['abandon.mp3']
    expect(before.b).toBe(0)

    expect(clearLapse('abandon.mp3')).toBe(true)
    expect(wrongCount.value).toBe(0)
    expect(memories.value['abandon.mp3'].b).toBe(before.b)
    expect(memories.value['abandon.mp3'].d).toBe(before.d)
    expect(memories.value['abandon.mp3'].r).toBe(before.r)
    expect(mem.r).toBe(1)
  })
})
