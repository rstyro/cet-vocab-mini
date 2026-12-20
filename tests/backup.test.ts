import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MemoryMap } from '@/composables/useProgress'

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

async function loadBackup() {
  return await import('@/utils/backup')
}

beforeEach(() => {
  store = {}
  vi.resetModules()
  stubUni()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const SAMPLE: MemoryMap = {
  'abandon.mp3': { b: 2, d: 1_700_000_000_000, l: 1, r: 3, t: 1_699_000_000_000 },
  'present_2.mp3': { b: 5, d: 1_800_000_000_000, l: 0, r: 9, t: 1_799_000_000_000 }
}

describe('备份编解码', () => {
  it('导出再导入，记忆状态一字不差', async () => {
    const { encodeBackup, decodeBackup } = await loadBackup()
    const code = encodeBackup(SAMPLE, 1_700_000_000_000)
    const info = decodeBackup(code)

    expect(code.startsWith('CETV2:')).toBe(true)
    expect(info.count).toBe(2)
    expect(info.at).toBe(1_700_000_000_000)
    expect(info.words).toEqual(SAMPLE)
  })

  it('内容不是备份文件时，报错而不是把进度写坏', async () => {
    const { decodeBackup } = await loadBackup()
    expect(() => decodeBackup('https://example.com/abc')).toThrow()
    expect(() => decodeBackup('')).toThrow('备份内容是空的')
    expect(() => decodeBackup('CETV2:{"v":1,"m":{}}')).toThrow()
  })

  it('备份里的脏数据（缺字段 / 非数字）会被跳过，不会崩', async () => {
    const { decodeBackup } = await loadBackup()
    const payload = {
      v: 2,
      t: 1,
      m: {
        'ok.mp3': [1, 1, 0, 1, 1],
        'bad.mp3': [1, 1],
        'nan.mp3': ['a', 'b', 'c', 'd', 'e']
      }
    }
    const info = decodeBackup(`CETV2:${JSON.stringify(payload)}`)
    expect(info.count).toBe(1)
    expect(Object.keys(info.words)).toEqual(['ok.mp3'])
  })
})

describe('合并导入', () => {
  it('缺的词补上，更靠后的记录覆盖旧的', async () => {
    const { mergeMemories } = await loadBackup()
    const local: MemoryMap = {
      'abandon.mp3': { b: 1, d: 100, l: 0, r: 1, t: 100 },
      'local.mp3': { b: 4, d: 500, l: 0, r: 6, t: 400 }
    }
    const incoming: MemoryMap = {
      'abandon.mp3': { b: 3, d: 900, l: 1, r: 4, t: 800 },
      'new.mp3': { b: 2, d: 300, l: 0, r: 2, t: 200 }
    }

    const { next, added, updated, kept } = mergeMemories(local, incoming)
    expect(added).toBe(1)
    expect(updated).toBe(1)
    // kept 只统计「两边都有、本地更靠后」的词，本地独有不算冲突
    expect(kept).toBe(0)
    expect(next['abandon.mp3'].b).toBe(3)
    expect(next['local.mp3'].b).toBe(4)
    expect(next['new.mp3']).toBeTruthy()
  })

  it('导入不会把已掌握的词打回原形', async () => {
    const { mergeMemories } = await loadBackup()
    const local: MemoryMap = { 'word.mp3': { b: 5, d: 9_000, l: 0, r: 12, t: 8_000 } }
    const incoming: MemoryMap = { 'word.mp3': { b: 0, d: 1, l: 3, r: 1, t: 9_000 } }

    const { next, kept } = mergeMemories(local, incoming)
    expect(kept).toBe(1)
    expect(next['word.mp3'].b).toBe(5)
    expect(next['word.mp3'].l).toBe(0)
  })
})

describe('本机备份', () => {
  it('导出后能读到草稿，便于用户忘了粘贴时恢复', async () => {
    const { saveLocalBackup, readLocalBackup } = await loadBackup()
    saveLocalBackup('CETV2:{}', 2, 1_700_000_000_000)

    const local = readLocalBackup()
    expect(local?.count).toBe(2)
    expect(local?.at).toBe(1_700_000_000_000)
  })
})
