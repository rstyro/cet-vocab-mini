/**
 * 音素单音播放器（48 个 mp3 在主包里，不走分包）。
 *
 * 单词音频走 audio.ts 那套分包机制，音素音频没这个必要：全部加起来不到 100KB，
 * 直接放主包，路径就是 /static/phonemes/xxx.mp3，打开即响，不用等下载。
 *
 * 和单词播放器是两条独立通道：同一个 InnerAudioContext 复用，换 src 前先 stop，
 * 否则微信会接着上次的播放位置。页面里两个都用的地方（音标馆）自己先 stopWord()。
 */
import { phonemeAudioPath } from '@/data/phonemeAudio'

type Ctx = ReturnType<typeof uni.createInnerAudioContext>

let ctx: Ctx | null = null
let pending: { resolve: () => void; reject: (err: Error) => void } | null = null
let watchdog: ReturnType<typeof setTimeout> | null = null

function clearWatchdog() {
  if (watchdog) {
    clearTimeout(watchdog)
    watchdog = null
  }
}

/** 结束当前等待：有错误就 reject，没有就 resolve（被打断也算正常结束） */
function settle(err?: Error) {
  clearWatchdog()
  const current = pending
  pending = null
  if (!current) return
  if (err) current.reject(err)
  else current.resolve()
}

function ensureCtx(): Ctx {
  if (ctx) return ctx
  ctx = uni.createInnerAudioContext()
  ctx.obeyMuteSwitch = false // 兼容基础库 2.3.0 以下，和 audio.ts 保持一致
  ctx.loop = false
  ctx.onEnded(() => settle())
  ctx.onError(() => settle(new Error('音频没播出来')))
  return ctx
}

/** 播一个音素的单音；没有录音的符号直接 reject */
export function playPhoneme(sym: string): Promise<void> {
  const src = phonemeAudioPath(sym)
  if (!src) return Promise.reject(new Error('这个音还没有录音'))
  if (typeof uni === 'undefined') return Promise.resolve()

  const audio = ensureCtx()
  settle()

  return new Promise<void>((resolve, reject) => {
    pending = { resolve, reject }
    audio.stop()
    audio.src = src
    audio.play()
    // 单音都不到 0.6 秒，4 秒还没结束就是真机静默失败
    watchdog = setTimeout(() => settle(new Error('音频没播出来')), 4000)
  })
}

/** 停止（切页面、开弹层前调用） */
export function stopPhoneme() {
  if (!ctx) return
  settle()
  ctx.stop()
}

/** 页面卸载时彻底释放 */
export function destroyPhoneme() {
  stopPhoneme()
  if (!ctx) return
  ctx.destroy()
  ctx = null
}
