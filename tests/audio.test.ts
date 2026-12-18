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
    }
  })
}

async function loadAudio() {
  return await import('@/utils/audio')
}

beforeEach(() => {
  store = {}
  vi.resetModules()
  stubUni()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('语速设置', () => {
  it('默认 1.0x，标签格式统一', async () => {
    const { audioRate, rateLabel } = await loadAudio()
    expect(audioRate.value).toBe(1)
    expect(rateLabel()).toBe('1.0x')
    expect(rateLabel(0.8)).toBe('0.8x')
    expect(rateLabel(1.25)).toBe('1.25x')
  })

  it('设置语速会落盘，非法值回落 1.0x', async () => {
    const { setAudioRate, audioRate } = await loadAudio()

    expect(setAudioRate(1.5)).toBe(1.5)
    expect(audioRate.value).toBe(1.5)
    expect(store['cet4-audio-v1']).toEqual({ rate: 1.5 })

    expect(setAudioRate(3)).toBe(1)
    expect(store['cet4-audio-v1']).toEqual({ rate: 1 })
  })

  it('按 0.8 → 1 → 1.25 → 1.5 循环，下一次回到 0.8', async () => {
    const { cycleAudioRate, audioRate } = await loadAudio()

    expect(cycleAudioRate()).toBe(1.25)
    expect(cycleAudioRate()).toBe(1.5)
    expect(cycleAudioRate()).toBe(0.8)
    expect(cycleAudioRate()).toBe(1)
    expect(audioRate.value).toBe(1)
  })

  it('重启后从本机读回上次的语速', async () => {
    store['cet4-audio-v1'] = { rate: 0.8 }
    const { audioRate } = await loadAudio()
    expect(audioRate.value).toBe(0.8)

    store['cet4-audio-v1'] = { rate: 'fast' }
    vi.resetModules()
    stubUni()
    const { audioRate: fallback } = await loadAudio()
    expect(fallback.value).toBe(1)
  })
})

describe('音频分包加载', () => {
  it('小程序环境用 wx.loadSubpackage 按分包名加载，且同一分包只加载一次', async () => {
    const loadSubpackage = vi.fn((opts: { name: string; success: () => void }) => {
      opts.success()
    })
    vi.stubGlobal('wx', { loadSubpackage })
    const { loadAudioPackage } = await loadAudio()

    await loadAudioPackage(2)
    await loadAudioPackage(2)

    expect(loadSubpackage).toHaveBeenCalledTimes(1)
    expect(loadSubpackage.mock.calls[0][0]).toMatchObject({ name: 'audio-2' })
  })

  it('分包加载失败会抛错，并且下次可以重试', async () => {
    const loadSubpackage = vi
      .fn()
      .mockImplementationOnce((opts: { fail: (err: unknown) => void }) => {
        opts.fail(new Error('subpackage fail'))
      })
      .mockImplementationOnce((opts: { success: () => void }) => {
        opts.success()
      })
    vi.stubGlobal('wx', { loadSubpackage })
    const { loadAudioPackage } = await loadAudio()

    await expect(loadAudioPackage(3)).rejects.toThrow('subpackage fail')
    await expect(loadAudioPackage(3)).resolves.toBeUndefined()
    expect(loadSubpackage).toHaveBeenCalledTimes(2)
  })

  it('非小程序环境（H5 预览）直接 resolve，不会卡住播放', async () => {
    const { loadAudioPackage } = await loadAudio()
    await expect(loadAudioPackage(1)).resolves.toBeUndefined()
  })
})

describe('小程序播放路径', () => {
  const row: [string, string, string, number, string, number] = [
    'absolute',
    'ˈæbsəluːt',
    'adj. 绝对的',
    1,
    'absolute.mp3',
    1
  ]

  function stubMiniProgram() {
    let canplay: (() => void) | null = null
    const ctx = {
      _src: '',
      get src() {
        return this._src
      },
      set src(value: string) {
        this._src = value
        // 模拟微信：设置 src 后异步触发 onCanplay
        Promise.resolve().then(() => canplay?.())
      },
      volume: 0,
      loop: true,
      obeyMuteSwitch: true,
      playbackRate: 1,
      onEnded: vi.fn(),
      onError: vi.fn(),
      onCanplay: vi.fn((cb: () => void) => {
        canplay = cb
      }),
      seek: vi.fn(),
      stop: vi.fn(),
      play: vi.fn(),
      destroy: vi.fn()
    }
    const loadSubpackage = vi.fn((opts: { name: string; success: () => void }) =>
      opts.success()
    )
    const setInnerAudioOption = vi.fn()
    vi.stubGlobal('uni', {
      getStorageSync: () => '',
      setStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      createInnerAudioContext: () => ctx
    })
    vi.stubGlobal('wx', { loadSubpackage, setInnerAudioOption })
    return { ctx, loadSubpackage, setInnerAudioOption }
  }

  it('加载分包后播放分包 static/audio 下的代码包路径，onCanplay 后才 play，并拉满音量', async () => {
    const { ctx, loadSubpackage } = stubMiniProgram()
    const { playWord } = await loadAudio()

    await playWord(row)
    expect(loadSubpackage).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'audio-1' })
    )
    expect(ctx.src).toBe('/audio-1/static/audio/absolute.mp3')
    expect(ctx.volume).toBe(1)
    expect(ctx.loop).toBe(false)
    expect(ctx.play).toHaveBeenCalledTimes(1)

    await playWord(['ability', 'əˈbɪləti', 'n. 能力', 1, 'ability.mp3', 1])
    expect(ctx.src).toBe('/audio-1/static/audio/ability.mp3')
    expect(ctx.play).toHaveBeenCalledTimes(2)
  })

  it('关掉「跟随系统静音键」：基础库 2.3.0 起属性失效，必须走 wx.setInnerAudioOption', async () => {
    const { setInnerAudioOption } = stubMiniProgram()
    const { playWord } = await loadAudio()

    await playWord(row)
    expect(setInnerAudioOption).toHaveBeenCalledWith(
      expect.objectContaining({ obeyMuteSwitch: false })
    )
  })

  it('重复点同一个词不改 src，直接 seek 到开头重播', async () => {
    const { ctx } = stubMiniProgram()
    const { playWord } = await loadAudio()

    await playWord(row)
    await playWord(row)

    expect(ctx.src).toBe('/audio-1/static/audio/absolute.mp3')
    expect(ctx.seek).toHaveBeenCalledWith(0)
    expect(ctx.play).toHaveBeenCalledTimes(2)
  })
})
