/**
 * 单词音频播放器（纯本地，无后端）
 *
 * 音频按“天”切进了 8 个分包（audio-1 … audio-8），每个分包 ≤ 1.52MB。
 * 播放前必须先确保对应分包已下载，否则 src 指向一个还不存在的文件。
 *
 * 关键点：
 * 1. 分包用 `wx.loadSubpackage` 显式加载，加载结果缓存，同一个包只加载一次。
 *    （官方：loadSubpackage 下载完会自动执行代码，所以分包入口 player.js 一定会跑。）
 * 2. 音源优先级：分包入口播放器（真机唯一稳的一条）→ 主包直接读分包资源的代码包路径（只有开发者工具认）。
 *    入口播放器会把 mp3 先落到 USER_DATA_PATH 再用 wxfile:// 路径播，绕开「主包不能用分包资源」。
 * 3. 静音键：`InnerAudioContext.obeyMuteSwitch` 从基础库 2.3.0 起失效，必须用
 *    `wx.setInnerAudioOption({ obeyMuteSwitch: false })`，App onLaunch 先设一次，
 *    分包入口和自己播放器各兜一次，否则 iOS 静音键一拨就没声音（H5 走浏览器音频通道，看起来正常）。
 * 4. 改 src 后等 `onCanplay` 再 play()，再用 `onPlay` 兜底确认“真的开始播了”；
 *    真机上微信经常静默失败（既不播也不给 onError），超时按失败处理并带错误码提示。
 * 5. 语速是全局设置，存 `cet4-audio-v1`，学习卡片、小测、听词连播共用；分包入口播放器也吃这个语速。
 * 6. playWordToEnd() 给连播用：播完/被打断/出错都会 resolve，不会悬空。
 */
import { computed, ref } from 'vue'

declare const wx: any
/** 小程序模块加载器（微信运行时注入的 CJS require），只有分包异步化会用到它 */
declare const require: any
/** 构建时间戳，真机日志里用来确认跑的是不是最新包 */
declare const __AUDIO_BUILD__: string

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

/** 播放失败诊断：真机上微信可能静默失败，把错误码亮出来方便用户反馈 */
export interface AudioFailure {
  /** 微信 errCode；拿不到具体错误时是 silent（play 后没开始）或 subpackage（分包加载失败） */
  code: string
  message: string
  /** 最近一次尝试的音频地址 */
  src: string
}

export const audioFailure = ref<AudioFailure | null>(null)

/** 页面 toast 用：带上错误码，用户在手机上就能直接反馈 */
export function audioFailText(fallback = '音频没加载出来'): string {
  return audioFailure.value ? `音频播放失败(${audioFailure.value.code})` : fallback
}

const AUDIO_SETTING_KEY = 'cet4-audio-v1'
/** 改 src 后 onCanplay 迟迟不触发时的兜底时间，避免“点了没反应” */
const CANPLAY_TIMEOUT = 600
/** play() 之后等 onPlay 的时间，超时视为真机静默失败 */
const START_TIMEOUT = 1500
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

/**
 * 全局音频选项（微信 io 静音键 / 音频会话）。
 * App onLaunch 调一次，首次创建播放器时再兜底调一次；必须在播放前设置才生效。
 */
export function configureAudioOption() {
  console.log('[audio] build', typeof __AUDIO_BUILD__ === 'string' ? __AUDIO_BUILD__ : 'unknown')
  if (typeof wx === 'undefined' || typeof wx.setInnerAudioOption !== 'function') return
  try {
    // obeyMuteSwitch：iOS 静音键下也要出声（属性式设置 2.3.0 起失效，只能走全局选项）
    // mixWithOther：不和其他音频混播，走 iOS 的 playback 会话，背单词时不被背景音乐盖掉
    wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: false })
  } catch {
    // 低版本基础库没有这个接口，靠下面的属性兜底
  }
}

const pkgTasks = new Map<number, Promise<void>>()

/** 音源步骤：分包入口播放器，或某个具体代码包路径 */
const ENTRY_STEP = 'entry'

interface PendingPlay {
  waitEnd: boolean
  pkg: number
  file: string
  src: string
  /** code：主包用代码包路径播；entry：分包入口里的播放器播 */
  mode: 'code' | 'entry'
  started: boolean
  /** 还没试过的音源，按优先级排列；空了就宣告失败 */
  steps: string[]
  resolve: (result: PlayEnd | 'started') => void
}

let ctx: ReturnType<typeof uni.createInnerAudioContext> | null = null
let pending: PendingPlay | null = null
let playSeq = 0
/** 已经设好 src，但还没调 play()（等 onCanplay） */
let awaitingCanplay = false
/** 当前播放器是否支持 onCanplay / onPlay（个别端没有这些事件） */
let supportsCanplay = false
let supportsPlayEvent = false
let canplayTimer: ReturnType<typeof setTimeout> | null = null
let startTimer: ReturnType<typeof setTimeout> | null = null
/** 小程序是否在前台：后台调 play() 会报 jsapi has no permission */
let foreground = true
/** 当前由分包入口播放器负责的分包号，停止时要通知它 */
let entryPkg: number | null = null

/** App onShow / onHide 维护前台状态；切后台直接取消播放，避免后台播放报权限错误 */
export function setAudioForeground(visible: boolean) {
  foreground = visible
  if (!visible) stopWord()
}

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

/** 分包内的代码包路径（开发者工具可用，真机主包读分包资源会被拦） */
function codeSrcOf(pkg: number, file: string): string {
  return `/audio-${pkg}/static/audio/${file}`
}

function clearCanplayTimer() {
  if (canplayTimer !== null) {
    clearTimeout(canplayTimer)
    canplayTimer = null
  }
}

function clearStartTimer() {
  if (startTimer !== null) {
    clearTimeout(startTimer)
    startTimer = null
  }
}

/** 分包入口脚本（player.js）暴露的包内播放器，挂在 globalThis 上跨包共享 */
interface PackageAudioEntry {
  /** ready：入口已执行且能读到本包音频；missing：入口执行了但资源不可见；error：入口执行失败 */
  state?: 'ready' | 'missing' | 'error'
  /** 最近一次交给播放器的地址，排查时打出来看是 wxfile:// 还是包内路径 */
  src?: string
  play?: (file: string, handlers: EntryHandlers, rate?: number) => void
  stop?: () => void
  /** 提前创建包内播放器，省掉首次播放的初始化时间 */
  warm?: () => void
  /** 预落盘：把接下来要播的 mp3 先复制到 USER_DATA_PATH */
  preload?: (files: string[]) => void
  /** 页面卸载时销毁包内播放器，别让 8 个包各留一个音频通道 */
  dispose?: () => void
}

interface EntryHandlers {
  onPlay?: () => void
  onEnded?: () => void
  onError?: (err: unknown) => void
}

export type PackageAudioState = 'entry-missing' | 'entry-no-resource' | 'entry-ready'

/** 最近一次播放涉及的分包入口三态，study 页直接展示，方便真机反馈 */
export const packageAudioState = ref<PackageAudioState>('entry-missing')

export const packageAudioStateText = computed(() => {
  switch (packageAudioState.value) {
    case 'entry-ready':
      return '分包播放器就绪'
    case 'entry-no-resource':
      return '分包资源缺失'
    default:
      return '分包入口未执行'
  }
})

function audioRegistry(): Record<number, PackageAudioEntry> {
  return (globalThis as { __cet4Audio?: Record<number, PackageAudioEntry> }).__cet4Audio ?? {}
}

function packageEntryOf(pkg: number): PackageAudioEntry | null {
  const entry = audioRegistry()[pkg]
  return entry && typeof entry.play === 'function' ? entry : null
}

/**
 * 主包主动执行分包内的 player.js —— 分包异步化（基础库 2.11.2+）。
 *
 * 为什么要这一条：app.json 的 subPackages[].entry 在真机/工具上并不可靠
 * （社区里报「无效的 app.json subPackages[0]["entry"]」，入口里的代码根本不执行），
 * 而 loadSubpackage 之后主包依旧读不了分包资源。分包异步化是官方给的跨包执行代码的正式接口，
 * 模块在分包上下文里跑，读自己的资源才合法。
 *
 * 两个坑都在官方文档里写着：
 * 1. 「path 需要引入模块文件相对于当前文件的相对路径……默认不支持绝对路径」——所以不能用 /audio-3/player.js；
 * 2. 路径必须是编译期能看见的字面量（别拼字符串），所以用 switch + 8 条字面量分支。
 *
 * 本文件产物固定落在主包 utils/audio.js，故分包入口的相对路径是 ../audio-N/player.js
 * （vite.config.ts 里的 audioPackagePlugin 会顺手校验这个位置）。
 */
/**
 * 取模块加载器。小程序里 require 是模块包装函数的参数（只有它有 .async）；
 * 测试环境（vitest）会把裸 require 顶成另一个函数，所以再从 globalThis 兜一次。
 */
function moduleLoader(): any {
  try {
    if (typeof require === 'function' && typeof require.async === 'function') return require
  } catch {
    /* 没有 require 的环境（H5）走下面 */
  }
  const fallback = (globalThis as { require?: any }).require
  return fallback && typeof fallback.async === 'function' ? fallback : null
}

function injectSubpackage(pkg: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const loader = moduleLoader()
    if (!loader) {
      reject(new Error('require.async 不可用'))
      return
    }
    let task: Promise<unknown>
    switch (pkg) {
      case 1:
        task = loader.async('../audio-1/player.js')
        break
      case 2:
        task = loader.async('../audio-2/player.js')
        break
      case 3:
        task = loader.async('../audio-3/player.js')
        break
      case 4:
        task = loader.async('../audio-4/player.js')
        break
      case 5:
        task = loader.async('../audio-5/player.js')
        break
      case 6:
        task = loader.async('../audio-6/player.js')
        break
      case 7:
        task = loader.async('../audio-7/player.js')
        break
      case 8:
        task = loader.async('../audio-8/player.js')
        break
      default:
        reject(new Error(`未知音频分包 ${pkg}`))
        return
    }
    task.then(resolve).catch(reject)
  })
}

const injectTasks = new Map<number, Promise<void>>()

/** 确保 pkg 的包内播放器已注册；失败只记日志，让后面的代码包路径照常兜底 */
function ensureSubpackageCode(pkg: number): Promise<void> {
  if (packageEntryOf(pkg)) return Promise.resolve()
  const cached = injectTasks.get(pkg)
  if (cached) return cached

  const task = injectSubpackage(pkg)
    .then((mod) => {
      // 万一分包和主包不共享 globalThis，就用模块返回值自己注册一份
      const injected = mod as PackageAudioEntry | undefined
      if (!packageEntryOf(pkg) && injected && typeof injected.play === 'function') {
        ;(globalThis as { __cet4Audio?: Record<number, PackageAudioEntry> }).__cet4Audio = {
          ...audioRegistry(),
          [pkg]: injected
        }
      }
      if (!packageEntryOf(pkg)) throw new Error('注入成功但没拿到播放器')
    })
    .catch((err: unknown) => {
      injectTasks.delete(pkg)
      console.error('[audio] 分包代码注入失败', pkg, err)
    })

  injectTasks.set(pkg, task)
  return task
}

/** 分包加载完成后刷新三态 */
function refreshPackageState(pkg: number) {
  const entry = packageEntryOf(pkg)
  if (!entry) {
    packageAudioState.value = 'entry-missing'
    return
  }
  packageAudioState.value = entry.state === 'ready' ? 'entry-ready' : 'entry-no-resource'
}

/**
 * 预热一个分包：下载包 → 注入播放器 → 提前创建 InnerAudioContext → 把即将播的 mp3 先落到 USER_DATA_PATH。
 *
 * 真机上「点了要等一下」是三段时间叠出来的：分包下载（首次 1~3 秒）、播放器首次创建、
 * 每次播放前把 mp3 复制到用户目录。这三段都能在用户还没点的时候先付掉，
 * 真正点下去时只剩设置 src + 解码。
 */
export async function warmupAudio(pkg: number, files: string[] = []): Promise<void> {
  try {
    await loadAudioPackage(pkg)
  } catch {
    return
  }
  if (isMiniProgram()) {
    await ensureSubpackageCode(pkg)
    await waitForEntry(pkg, 120)
  }
  refreshPackageState(pkg)
  const entry = packageEntryOf(pkg)
  if (!entry) return
  entry.warm?.()
  if (files.length) entry.preload?.(files)
}

/** 只补落盘（首播之后再把整批词的 mp3 搬到用户目录），不阻塞调用方 */
export function preloadAudioFiles(pkg: number, files: string[]) {
  if (!files.length) return
  packageEntryOf(pkg)?.preload?.(files)
}

/** 所有音源都失败时打一次诊断日志（页面 toast 会带错误码） */
let audioDiagnosed = false

function reportPlayFailure(pkg: number, file: string, failure: AudioFailure) {
  console.error('[audio] 播放失败(音源已用尽)', codeSrcOf(pkg, file), failure.code, failure.message)
  if (audioDiagnosed) return
  audioDiagnosed = true
  const entry = packageEntryOf(pkg)
  console.error(
    '[audio][diag]',
    JSON.stringify({
      pkg,
      file,
      build: typeof __AUDIO_BUILD__ === 'string' ? __AUDIO_BUILD__ : 'unknown',
      entry: entry ? (entry.state ?? 'error') : 'not-run',
      entrySrc: entry?.src ?? '',
      registry: Object.keys(audioRegistry()),
      state: packageAudioState.value,
      lastSrc: failure.src
    })
  )
}

/** 主包可直接尝试的代码包路径：带/不带前导斜杠各一次 */
function codeVariants(pkg: number, file: string): string[] {
  const absolute = codeSrcOf(pkg, file)
  return [absolute, absolute.replace(/^\//, '')]
}

/**
 * 音源顺序：
 * - 只要有分包播放器（入口执行成功 / 异步注入成功），它最优先——播放器在分包里，
 *   会把 mp3 落到 USER_DATA_PATH 再播（wxfile:// 路径跨包可播），这是真机上唯一稳的一条；
 *   即使它自检是 missing，也让它先试一次，它给包内路径的机会比主包大；
 * - 主包直接读分包资源的代码包路径只有开发者工具认，放最后兜底，不再占真机的等待时间。
 */
function planSteps(pkg: number, file: string): string[] {
  const codes = codeVariants(pkg, file)
  return packageEntryOf(pkg) ? [ENTRY_STEP, ...codes] : [...codes, ENTRY_STEP]
}

/** 按 steps 逐个换源；没有新音源就宣告失败 */
function attemptNext(target: PendingPlay) {
  while (target.steps.length > 0) {
    const step = target.steps.shift() as string
    if (step === ENTRY_STEP) {
      const entry = packageEntryOf(target.pkg)
      if (!entry) continue
      target.mode = 'entry'
      target.src = `entry:${codeSrcOf(target.pkg, target.file)}`
      prepareEntryPlay(target, entry)
      return
    }
    target.mode = 'code'
    target.src = step
    preparePlay(target)
    return
  }

  reportPlayFailure(
    target.pkg,
    target.file,
    audioFailure.value ?? { code: 'unknown', message: '没有可用的音频源', src: target.src }
  )
  settle('error')
}

/** 用分包入口里的 InnerAudioContext 播放：分包用自己的资源不受跨包限制 */
function prepareEntryPlay(target: PendingPlay, entry: PackageAudioEntry) {
  awaitingCanplay = false
  clearCanplayTimer()
  clearStartTimer()
  if (!foreground) {
    settle('stopped')
    return
  }
  entryPkg = target.pkg
  startTimer = setTimeout(() => {
    startTimer = null
    if (pending !== target) return
    handleFailure({ code: 'silent', message: '分包播放器没有开始播放', src: target.src })
  }, START_TIMEOUT)

  try {
    entry.play?.(
      target.file,
      {
        onPlay: () => {
          if (pending !== target) return
          clearStartTimer()
          target.started = true
          if (!target.waitEnd) settle('started')
        },
        onEnded: () => {
          if (pending !== target) return
          entryPkg = null
          settle('ended')
        },
        onError: (err: unknown) => {
          if (pending !== target) return
          handleFailure(failureOf(err, target.src, 'subpackage'))
        }
      },
      audioRate.value
    )
  } catch (err) {
    handleFailure(failureOf(err, target.src, 'subpackage'))
  }
}

/** 小程序（微信）环境：改 src 后必须等 onCanplay 再 play */
function isMiniProgram(): boolean {
  return typeof wx !== 'undefined'
}

function failureOf(err: unknown, src: string, fallbackCode = 'unknown'): AudioFailure {
  const raw = err as { errCode?: number | string; errMsg?: string } | undefined
  const code =
    raw && raw.errCode !== undefined && raw.errCode !== null
      ? String(raw.errCode)
      : fallbackCode
  const message =
    raw && typeof raw.errMsg === 'string' && raw.errMsg ? raw.errMsg : '播放失败'
  return { code, message, src }
}

function settle(result: PlayEnd | 'started') {
  clearCanplayTimer()
  clearStartTimer()
  awaitingCanplay = false
  const current = pending
  pending = null
  if (result !== 'error') audioFailure.value = null
  current?.resolve(result)
}

/** 真正调用 play()：onCanplay 触发或兜底超时后执行 */
function startPlaying() {
  if (!awaitingCanplay) return
  awaitingCanplay = false
  clearCanplayTimer()

  const target = pending
  const audio = ctx
  if (!target || !audio) return

  // 后台（onCanplay 回调 / 兜底超时可能晚于切后台）直接放弃，否则微信会拒绝
  if (!foreground) {
    settle('stopped')
    return
  }

  if (supportsPlayEvent) {
    startTimer = setTimeout(() => {
      startTimer = null
      handleFailure({ code: 'silent', message: 'play() 后音频没有开始播放', src: target.src })
    }, START_TIMEOUT)
  }

  try {
    audio.play()
  } catch (err) {
    handleFailure(failureOf(err, target.src))
    return
  }

  if (!supportsPlayEvent) {
    // 没有 onPlay 事件时只能认为已经开始
    target.started = true
    if (!target.waitEnd) settle('started')
  }
}

/** 设置 src 并等待 onCanplay；同一个地址重复点按直接 seek 到开头重播 */
function preparePlay(target: PendingPlay) {
  const audio = ensureCtx()
  audio.volume = 1
  applyRate(audio)

  if (audio.src === target.src) {
    awaitingCanplay = true
    try {
      audio.seek(0)
    } catch {
      // 个别端 seek 失败时按从头播放处理
    }
    startPlaying()
    return
  }

  awaitingCanplay = true
  audio.src = target.src
  if (isMiniProgram() && supportsCanplay) {
    canplayTimer = setTimeout(startPlaying, CANPLAY_TIMEOUT)
  } else {
    startPlaying()
  }
}

/** onError / 播放超时统一走这里：先换源重试一次，再宣告失败 */
function handleFailure(failure: AudioFailure) {
  console.error('[audio] 播放失败', failure.code, failure.message, failure.src)
  const target = pending
  if (!target) return

  // 后台权限错误（runningState=background）不是资源问题：直接按停止处理，不重试也不提示
  if (/background/i.test(failure.message)) {
    console.error('[audio] 后台不允许播放，已取消本次播放')
    settle('stopped')
    return
  }

  clearCanplayTimer()
  clearStartTimer()
  awaitingCanplay = false
  audioFailure.value = { ...failure }

  if (target.started) {
    settle('error')
    return
  }

  if (target.mode === 'entry') entryPkg = null
  attemptNext(target)
}

function ensureCtx() {
  if (ctx) return ctx

  configureAudioOption()

  ctx = uni.createInnerAudioContext()
  ctx.obeyMuteSwitch = false // 兼容基础库 2.3.0 以下
  ctx.loop = false
  ctx.onEnded(() => settle('ended'))
  ctx.onError((err: unknown) => {
    const target = pending
    if (!target) {
      console.error('[audio] 无关播放错误', err)
      return
    }
    handleFailure(failureOf(err, target.src))
  })
  if (typeof ctx.onCanplay === 'function') {
    supportsCanplay = true
    ctx.onCanplay(() => startPlaying())
  }
  if (typeof ctx.onPlay === 'function') {
    supportsPlayEvent = true
    ctx.onPlay(() => {
      const target = pending
      if (!target) return
      clearStartTimer()
      target.started = true
      if (!target.waitEnd) settle('started')
    })
  }
  return ctx
}

/** 停止当前播放（正在等待播放结束的 Promise 会拿到 'stopped'） */
export function stopWord() {
  playSeq += 1
  awaitingCanplay = false
  clearCanplayTimer()
  clearStartTimer()
  const current = pending
  pending = null
  ctx?.stop()
  if (entryPkg !== null) {
    packageEntryOf(entryPkg)?.stop?.()
    entryPkg = null
  }
  current?.resolve('stopped')
}

/**
 * 分包 loadSubpackage 成功后，入口脚本可能晚一拍执行。真机上如果这时还没有入口，
 * 主包只能去试被禁的代码包路径，每个词白等 2 秒多——所以先短暂等一次。
 */
function waitForEntry(pkg: number, timeout = 150): Promise<void> {
  if (packageEntryOf(pkg)) return Promise.resolve()
  return new Promise<void>((resolve) => {
    const startedAt = Date.now()
    const timer = setInterval(() => {
      if (packageEntryOf(pkg) || Date.now() - startedAt >= timeout) {
        clearInterval(timer)
        resolve()
      }
    }, 20)
  })
}

function beginPlay(row: WordRow, waitEnd: true): Promise<PlayEnd>
function beginPlay(row: WordRow, waitEnd: false): Promise<PlayEnd | 'started'>
function beginPlay(row: WordRow, waitEnd: boolean): Promise<PlayEnd | 'started'> {
  const [, , , , file, pkg] = row
  const seq = ++playSeq
  const previous = pending
  pending = null
  awaitingCanplay = false
  clearCanplayTimer()
  clearStartTimer()
  ctx?.stop()
  previous?.resolve('stopped')
  audioFailure.value = null

  return new Promise<PlayEnd | 'started'>((resolve) => {
    const launch = async () => {
      // 后台不发起播放：微信会直接返回 "jsapi has no permission"
      if (!foreground) {
        resolve('stopped')
        return
      }
      try {
        await loadAudioPackage(pkg)
      } catch (err) {
        audioFailure.value = failureOf(err, codeSrcOf(pkg, file), 'subpackage')
        console.error('[audio] 音频分包加载失败', pkg, err)
        resolve(seq === playSeq ? 'error' : 'stopped')
        return
      }
      if (seq !== playSeq) {
        resolve('stopped')
        return
      }

      if (isMiniProgram()) {
        // app.json 的 entry 不可靠，主包主动执行分包内的 player.js（分包异步化）
        await ensureSubpackageCode(pkg)
        // 兜一手：entry 有时比 success 回调晚一拍
        await waitForEntry(pkg, 120)
      }

      // 分包加载完成后刷新分包入口三态（页面会展示），并据此决定音源顺序
      refreshPackageState(pkg)

      const target: PendingPlay = {
        waitEnd,
        pkg,
        file,
        src: '',
        mode: 'code',
        started: false,
        steps: planSteps(pkg, file),
        resolve
      }
      pending = target
      attemptNext(target)
    }
    void launch()
  })
}

/** 播放一个词；返回的 Promise 在音频开始播放后 resolve，播放失败时 reject（带错误码） */
export async function playWord(row: WordRow) {
  const result = await beginPlay(row, false)
  if (result === 'error') throw new Error(audioFailText())
}

/**
 * 播放一个词直到结束，连播页用。
 * 'ended' 自然播完；'stopped' 被暂停/切词/退出打断；'error' 分包或音频加载失败。
 */
export async function playWordToEnd(row: WordRow): Promise<PlayEnd> {
  return await beginPlay(row, true)
}

/** 销毁播放器（页面卸载时调用，避免后台占用） */
export function destroyAudio() {
  stopWord()
  if (ctx) {
    ctx.stop()
    ctx.destroy()
    ctx = null
    supportsCanplay = false
    supportsPlayEvent = false
  }
  // 分包入口里的播放器一起收掉（它们会按需重建），否则 8 个包各占一条音频通道
  const registry = audioRegistry()
  Object.keys(registry).forEach((key) => {
    registry[Number(key)]?.dispose?.()
  })
}
