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
  delete (globalThis as { __cet4Audio?: unknown }).__cet4Audio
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

  const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
  /** 分包 success 后主包会短暂等入口脚本（150ms），真机行为，测试里跨过去 */
  const WAIT_ENTRY = 200

  function stubMiniProgram(options: { autoCanplay?: boolean } = {}) {
    const { autoCanplay = true } = options
    let canplay: (() => void) | null = null
    let playCb: (() => void) | null = null
    let errorCb: ((err: unknown) => void) | null = null
    const ctx = {
      _src: '',
      get src() {
        return this._src
      },
      set src(value: string) {
        this._src = value
        // 模拟微信：设置 src 后异步触发 onCanplay
        if (autoCanplay) Promise.resolve().then(() => canplay?.())
      },
      volume: 0,
      loop: true,
      obeyMuteSwitch: true,
      playbackRate: 1,
      onEnded: vi.fn(),
      onError: vi.fn((cb: (err: unknown) => void) => {
        errorCb = cb
      }),
      onCanplay: vi.fn((cb: () => void) => {
        canplay = cb
      }),
      onPlay: vi.fn((cb: () => void) => {
        playCb = cb
      }),
      seek: vi.fn(),
      stop: vi.fn(),
      play: vi.fn(() => {
        playCb?.()
      }),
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
    return {
      ctx,
      loadSubpackage,
      setInnerAudioOption,
      fireCanplay: () => canplay?.(),
      fireError: (err: unknown) => errorCb?.(err)
    }
  }

  /** 模拟分包入口（player.js）暴露的包内播放器 */
  function stubPackageEntry(options: { state?: 'ready' | 'missing'; onPlay?: boolean } = {}) {
    const { state = 'ready', onPlay = true } = options
    let handlers: { onPlay?: () => void; onEnded?: () => void; onError?: (e: unknown) => void } | null =
      null
    const entry = {
      state,
      play: vi.fn((file: string, next: typeof handlers, _rate?: number) => {
        handlers = next
        if (onPlay) Promise.resolve().then(() => handlers?.onPlay?.())
      }),
      stop: vi.fn(),
      dispose: vi.fn(),
      warm: vi.fn(),
      preload: vi.fn(),
      fail: (err: unknown) => handlers?.onError?.(err),
      end: () => handlers?.onEnded?.()
    }
    ;(globalThis as { __cet4Audio?: unknown }).__cet4Audio = { 1: entry }
    return { entry }
  }

  it('加载分包后先播分包代码包路径，onCanplay 后才 play，并拉满音量', async () => {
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

  it('代码包路径失败时先换不带前导斜杠的写法重试', async () => {
    const stub = stubMiniProgram({ autoCanplay: false })
    const { playWord } = await loadAudio()

    const promise = playWord(row)
    await tick(WAIT_ENTRY)
    expect(stub.ctx.src).toBe('/audio-1/static/audio/absolute.mp3')

    stub.fireError({ errCode: 10003, errMsg: 'file not found' })
    await tick()
    expect(stub.ctx.src).toBe('audio-1/static/audio/absolute.mp3')

    stub.fireCanplay()
    await expect(promise).resolves.toBeUndefined()
    expect(stub.ctx.play).toHaveBeenCalledTimes(1)
  })

  it('分包入口就绪时直接走入口播放器，不再白等被禁的代码包路径', async () => {
    const stub = stubMiniProgram({ autoCanplay: false })
    const { entry } = stubPackageEntry()
    const { playWord, packageAudioState } = await loadAudio()

    await expect(playWord(row)).resolves.toBeUndefined()
    expect(entry.play).toHaveBeenCalledWith('absolute.mp3', expect.any(Object), 1)
    expect(packageAudioState.value).toBe('entry-ready')
    // 主包自己的播放器完全没参与，省掉两次 silent 超时
    expect(stub.ctx.src).toBe('')
    expect(stub.ctx.play).not.toHaveBeenCalled()
  })

  it('语速跟着全局设置传给分包入口播放器', async () => {
    stubMiniProgram({ autoCanplay: false })
    const { entry } = stubPackageEntry()
    const { playWord, setAudioRate } = await loadAudio()

    setAudioRate(1.25)
    await playWord(row)

    expect(entry.play).toHaveBeenCalledWith('absolute.mp3', expect.any(Object), 1.25)
  })

  it('分包入口播不出来时回退到代码包路径', async () => {
    const stub = stubMiniProgram()
    const { entry } = stubPackageEntry({ onPlay: false })
    const { playWord } = await loadAudio()

    const promise = playWord(row)
    await new Promise((resolve) => setTimeout(resolve, 0))
    entry.fail({ errCode: 10003, errMsg: 'play fail' })
    await new Promise((resolve) => setTimeout(resolve, 0))

    await expect(promise).resolves.toBeUndefined()
    expect(stub.ctx.src).toBe('/audio-1/static/audio/absolute.mp3')
    expect(stub.ctx.play).toHaveBeenCalledTimes(1)
  })

  it('分包入口没跑时，主包用分包异步化主动执行 player.js', async () => {
    stubMiniProgram({ autoCanplay: false })
    const asyncRequire = vi.fn((path: string) => {
      expect(path).toBe('../audio-1/player.js')
      // 真机：入口在分包里跑完，模块返回值就是播放器
      return Promise.resolve({
        state: 'ready',
        play: vi.fn((_file: string, next: { onPlay?: () => void }) =>
          Promise.resolve().then(() => next?.onPlay?.())
        ),
        stop: vi.fn(),
        dispose: vi.fn()
      })
    })
    vi.stubGlobal('require', { async: asyncRequire })
    const { playWord, packageAudioState } = await loadAudio()

    await expect(playWord(row)).resolves.toBeUndefined()
    expect(asyncRequire).toHaveBeenCalledWith('../audio-1/player.js')
    // 模块返回值直接注册进 registry，不依赖 globalThis 共享
    expect(packageAudioState.value).toBe('entry-ready')
  })

  it('预热：提前注入播放器、预创建上下文、预落盘，第一次点击不再等', async () => {
    const stub = stubMiniProgram()
    const { entry } = stubPackageEntry()
    const { warmupAudio, preloadAudioFiles } = await loadAudio()

    await warmupAudio(1, ['absolute.mp3', 'ability.mp3'])
    expect(entry.warm).toHaveBeenCalledTimes(1)
    expect(entry.preload).toHaveBeenCalledWith(['absolute.mp3', 'ability.mp3'])

    // 首播之后补落盘剩下的词
    preloadAudioFiles(1, ['access.mp3'])
    expect(entry.preload).toHaveBeenLastCalledWith(['access.mp3'])
    // 预热不会自己发声
    expect(entry.play).not.toHaveBeenCalled()
    expect(stub.ctx.play).not.toHaveBeenCalled()
  })

  it('预热失败不抛错：包还没下下来时页面不该崩', async () => {
    stubMiniProgram()
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { warmupAudio } = await loadAudio()

    vi.stubGlobal('wx', {
      loadSubpackage: vi.fn((opts: { fail: (e: unknown) => void }) => opts.fail('net')),
      setInnerAudioOption: vi.fn()
    })
    await expect(warmupAudio(2, ['absolute.mp3'])).resolves.toBeUndefined()
    warn.mockRestore()
  })

  it('注入失败只记日志，照旧回退代码包路径', async () => {
    const stub = stubMiniProgram()
    vi.stubGlobal('require', {
      async: vi.fn(() => Promise.reject(new Error('no such package')))
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { playWord } = await loadAudio()

    await expect(playWord(row)).resolves.toBeUndefined()
    expect(spy).toHaveBeenCalledWith(
      '[audio] 分包代码注入失败',
      1,
      expect.any(Error)
    )
    expect(stub.ctx.src).toBe('/audio-1/static/audio/absolute.mp3')
    spy.mockRestore()
  })

  it('分包入口也没跑时，错误信息里带微信 errCode', async () => {
    const stub = stubMiniProgram({ autoCanplay: false })
    const { playWord, audioFailure } = await loadAudio()

    const promise = playWord(row)
    const assertion = expect(promise).rejects.toThrow('10004')
    await tick(WAIT_ENTRY)

    stub.fireError({ errCode: 10004, errMsg: 'format error' })
    await tick()
    stub.fireError({ errCode: 10004, errMsg: 'format error' })

    await assertion
    expect(audioFailure.value?.code).toBe('10004')
  })

  it('分包入口未执行时页面展示「分包入口未执行」', async () => {
    stubMiniProgram()
    const { playWord, packageAudioState, packageAudioStateText } = await loadAudio()

    await playWord(row)
    expect(packageAudioState.value).toBe('entry-missing')
    expect(packageAudioStateText.value).toBe('分包入口未执行')
  })

  it('切到后台不再调用 play，避免 operateAudio:fail jsapi has no permission', async () => {
    const { ctx } = stubMiniProgram()
    const { playWord, setAudioForeground } = await loadAudio()

    setAudioForeground(false)
    await playWord(row)

    expect(ctx.play).not.toHaveBeenCalled()
    expect(ctx.src).toBe('')
  })

  it('后台权限错误按停止处理：不换源、不弹出错误', async () => {
    const stub = stubMiniProgram({ autoCanplay: false })
    const { entry } = stubPackageEntry({ onPlay: false })
    const { playWord, audioFailure } = await loadAudio()

    const promise = playWord(row)
    await new Promise((resolve) => setTimeout(resolve, 0))
    entry.fail({
      errCode: -1,
      errMsg: 'operateAudio:fail jsapi has no permission, runningState=background'
    })

    await expect(promise).resolves.toBeUndefined()
    expect(audioFailure.value).toBeNull()
    // 不换源：主包播放器不应被拉起来
    expect(stub.ctx.src).toBe('')
    expect(stub.ctx.play).not.toHaveBeenCalled()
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
