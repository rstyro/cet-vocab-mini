/**
 * 单词音频播放器（纯本地，无后端）
 *
 * 音频按“天”切进了 8 个分包（audio-1 … audio-8），每个分包 ≤ 1.52MB。
 * 播放前必须先确保对应分包已下载，否则 src 指向一个还不存在的文件。
 *
 * 关键点：
 * 1. 分包用 `wx.loadSubpackage` 显式加载，加载结果缓存，同一个包只加载一次。
 * 2. 全局复用同一个 InnerAudioContext，切词先 stop() 再改 src，避免 iOS 叠音。
 * 3. obeyMuteSwitch = false，手机静音键打开时也能出声。
 * 4. 语速是全局设置，存 `cet4-audio-v1`，学习卡片、小测、听词连播共用。
 * 5. playWordToEnd() 给连播用：播完/被打断/出错都会 resolve，不会悬空。
 */
import { ref } from 'vue'

declare const wx: any

/** 词条：固定顺序数组，见 src/data/words.json */
export type WordRow = [
  word: string, // 0 单词
  phon: string, // 1 音标（已规范为 IPA：长音 ː、次重音 ˌ）
  mean: string, // 2 释义（词性缩写 + 义项）
  tag: number, // 3 标记：1 高频 / 2 重点 / 0 普通
  file: string, // 4 音频文件名
  pkg: number // 5 音频分包序号 1..8
]

/** 可选播放速度；取值跟 InnerAudioContext.playbackRate 的推荐档位对齐 */
export const AUDIO_RATES = [0.8, 1, 1.25, 1.5] as const
export type AudioRate = (typeof AUDIO_RATES)[number]

export type PlayEnd = 'ended' | 'stopped' | 'error'

const AUDIO_SETTING_KEY = 'cet4-audio-v1'

function isAudioRate(v: unknown): v is AudioRate {
  return typeof v === 'number' && (AUDIO_RATES as readonly number[]).includes(v)
}

function readRate(): AudioRate {
  try {
    if (typeof uni === 'undefined') return 1
    const raw = uni.getStorageSync(AUDIO_SETTING_KEY) as { rate?: unknown } | ''
    if (raw && typeof raw === 'object' && isAudioRate(raw.rate)) return raw.rate
  } catch {
    // 读失败用默认语速
  }
  return 1
}

export const audioRate = ref<AudioRate>(readRate())

/** `1` → `1.0x`，`1.25` → `1.25x` */
export function rateLabel(rate: AudioRate = audioRate.value): string {
  return `${rate === 1 ? '1.0' : rate}x`
}

const pkgTasks = new Map<number, Promise<void>>()

let ctx: ReturnType<typeof uni.createInnerAudioContext> | null = null
let finishCurrent: ((result: PlayEnd) => void) | null = null
let playSeq = 0

function applyRate(target: ReturnType<typeof uni.createInnerAudioContext>) {
  ;(target as { playbackRate?: number }).playbackRate = audioRate.value
}

export function setAudioRate(rate: number): AudioRate {
  const next = isAudioRate(rate) ? rate : 1
  audioRate.value = next
  try {
    if (typeof uni !== 'undefined') uni.setStorageSync(AUDIO_SETTING_KEY, { rate: next })
  } catch {
    // 设置写失败只影响下次启动的默认语速
  }
  if (ctx) applyRate(ctx)
  return next
}

/** 按 0.8 → 1 → 1.25 → 1.5 → 0.8 循环切语速 */
export function cycleAudioRate(): AudioRate {
  const i = AUDIO_RATES.indexOf(audioRate.value)
  return setAudioRate(AUDIO_RATES[(i + 1) % AUDIO_RATES.length])
}

/** 加载音频分包（幂等，失败后允许重试） */
export function loadAudioPackage(pkg: number): Promise<void> {
  const cached = pkgTasks.get(pkg)
  if (cached) return cached

  const task = new Promise<void>((resolve, reject) => {
    // #ifdef MP-WEIXIN
    if (typeof wx !== 'undefined' && typeof wx.loadSubpackage === 'function') {
      wx.loadSubpackage({
        name: `audio-${pkg}`,
        success: () => resolve(),
        fail: (err: unknown) => reject(err)
      })
      return
    }
    // #endif
    resolve()
  })

  pkgTasks.set(pkg, task)
  task.catch(() => pkgTasks.delete(pkg))
  return task
}

/** 预加载多个分包，忽略失败（用户真正点播放时会再试） */
export function preloadAudioPackages(pkgs: number[]) {
  pkgs.forEach((p) => {
    loadAudioPackage(p).catch(() => undefined)
  })
}

const playableSrcCache = new Map<string, string>()

/**
 * 微信小程序的 InnerAudioContext 不能直接播放代码包里的音频，
 * 需要先复制到用户目录（USER_DATA_PATH）再播放；同一个文件只复制一次。
 */
async function resolvePlayableSrc(pkg: number, file: string): Promise<string> {
  const packagePath = `/audio-${pkg}/assets/${file}`
  // #ifdef MP-WEIXIN
  const key = `${pkg}/${file}`
  const cached = playableSrcCache.get(key)
  if (cached) return cached
  if (
    typeof wx !== 'undefined' &&
    wx.env &&
    wx.env.USER_DATA_PATH &&
    typeof wx.getFileSystemManager === 'function'
  ) {
    const fs = wx.getFileSystemManager()
    const dest = `${wx.env.USER_DATA_PATH}/cet4-${file}`
    try {
      fs.accessSync(dest)
    } catch {
      try {
        fs.copyFileSync(packagePath, dest)
      } catch {
        // 复制失败时退回代码包路径，播放失败由 onError 兜底
        return packagePath
      }
    }
    playableSrcCache.set(key, dest)
    return dest
  }
  // #endif
  return packagePath
}

function ensureCtx() {
  if (!ctx) {
    ctx = uni.createInnerAudioContext()
    ctx.obeyMuteSwitch = false
    ctx.onEnded(() => {
      const done = finishCurrent
      finishCurrent = null
      done?.('ended')
    })
    ctx.onError(() => {
      const done = finishCurrent
      finishCurrent = null
      done?.('error')
    })
  }
  return ctx
}

/** 停止当前播放（正在等待播放结束的 Promise 会拿到 'stopped'） */
export function stopWord() {
  playSeq += 1
  const done = finishCurrent
  finishCurrent = null
  ctx?.stop()
  done?.('stopped')
}

/** 播放一个词；返回的 Promise 在音频真正开始播放前 resolve */
export async function playWord(row: WordRow) {
  const [, , , , file, pkg] = row
  const seq = ++playSeq
  const done = finishCurrent
  finishCurrent = null
  ctx?.stop()
  done?.('stopped')

  await loadAudioPackage(pkg)
  if (seq !== playSeq) return
  const src = await resolvePlayableSrc(pkg, file)
  if (seq !== playSeq) return

  const target = ensureCtx()
  target.src = src
  applyRate(target)
  target.play()
}

/**
 * 播放一个词直到结束，连播页用。
 * 'ended' 自然播完；'stopped' 被暂停/切词/退出打断；'error' 分包或音频加载失败。
 */
export async function playWordToEnd(row: WordRow): Promise<PlayEnd> {
  const [, , , , file, pkg] = row
  const seq = ++playSeq
  const done = finishCurrent
  finishCurrent = null
  ctx?.stop()
  done?.('stopped')

  try {
    await loadAudioPackage(pkg)
  } catch {
    return seq === playSeq ? 'error' : 'stopped'
  }
  if (seq !== playSeq) return 'stopped'
  const src = await resolvePlayableSrc(pkg, file)
  if (seq !== playSeq) return 'stopped'

  const target = ensureCtx()
  return new Promise<PlayEnd>((resolve) => {
    finishCurrent = resolve
    target.src = src
    applyRate(target)
    try {
      target.play()
    } catch {
      finishCurrent = null
      resolve('error')
    }
  })
}

/** 销毁播放器（页面卸载时调用，避免后台占用） */
export function destroyAudio() {
  stopWord()
  if (ctx) {
    ctx.stop()
    ctx.destroy()
    ctx = null
  }
}
