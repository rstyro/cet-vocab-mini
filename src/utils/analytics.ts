/**
 * 埋点 + 本地学习统计（无后端方案）。
 *
 * 两条线：
 * 1. 微信自定义分析：`wx.reportAnalytics(事件名, 参数)`。事件和参数要先在
 *    小程序后台「数据分析 → 自定义分析」里配好，没配的话调用会失败但不影响功能，
 *    所以这里全部 try/catch，埋点永远不能拖慢答题。
 * 2. 本地日志：按天累计作答数、认识/模糊/不认识、小测正确率、学习时长，
 *    存 `cet4-stat-v1`。它同时支撑首页的连续打卡和「学习数据」展示，
 *    也是没有后端时唯一能看的留存证据。
 *
 * 只保留最近 180 天，避免 storage 无限膨胀（微信单 key 上限 1MB）。
 */
import { computed, ref } from 'vue'

export interface DayStat {
  /** 卡片作答次数 */
  answered: number
  good: number
  hard: number
  again: number
  /** 小测答题数 */
  quiz: number
  quizRight: number
  /** 首次学到的新词数 */
  newWords: number
  /** 累计学习时长（秒，按结算次数累加） */
  seconds: number
}

export type StatDays = Record<string, DayStat>

interface StatBook {
  version: number
  days: StatDays
}

const STORAGE_KEY = 'cet4-stat-v1'
const SCHEMA_VERSION = 1
const KEEP_DAYS = 180

function emptyDay(): DayStat {
  return {
    answered: 0,
    good: 0,
    hard: 0,
    again: 0,
    quiz: 0,
    quizRight: 0,
    newWords: 0,
    seconds: 0
  }
}

/** 本地日期键 YYYY-MM-DD（用本地时区，跟用户的「今天」一致） */
export function dayKey(ts = Date.now()): string {
  const d = new Date(ts)
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function readBook(): StatDays {
  if (typeof uni === 'undefined') return {}
  try {
    const raw = uni.getStorageSync(STORAGE_KEY) as Partial<StatBook> | ''
    if (raw && typeof raw === 'object' && raw.version === SCHEMA_VERSION) {
      const days = raw.days
      if (days && typeof days === 'object') return normalizeDays(days as StatDays)
    }
  } catch {
    // 存储坏了就当没有，统计丢了不影响学习
  }
  return {}
}

/** 逐条补齐缺字段，旧版本少字段时不会 NaN */
function normalizeDays(days: StatDays): StatDays {
  const out: StatDays = {}
  Object.keys(days).forEach((key) => {
    const d = days[key]
    if (!d || typeof d !== 'object') return
    const base = emptyDay()
    Object.keys(base).forEach((k) => {
      const field = k as keyof DayStat
      const v = Number((d as DayStat)[field])
      base[field] = Number.isFinite(v) && v > 0 ? v : 0
    })
    out[key] = base
  })
  return out
}

export const statDays = ref<StatDays>(readBook())

let timer: ReturnType<typeof setTimeout> | null = null
let dirty = false

function write() {
  dirty = false
  if (typeof uni === 'undefined') return
  const keys = Object.keys(statDays.value).sort()
  const trimmed: StatDays = {}
  keys.slice(-KEEP_DAYS).forEach((k) => {
    trimmed[k] = statDays.value[k]
  })
  statDays.value = trimmed
  try {
    uni.setStorageSync(STORAGE_KEY, { version: SCHEMA_VERSION, days: trimmed })
  } catch {
    // 写失败只影响统计，不打断学习
  }
}

function persist() {
  dirty = true
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    write()
  }, 800)
}

/** 页面 onHide / onUnload 调，把防抖里的统计立刻落盘 */
export function flushStats() {
  if (!dirty) return
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  write()
}

function bump(now: number, patch: Partial<DayStat>) {
  const key = dayKey(now)
  const prev = statDays.value[key] ?? emptyDay()
  const next: DayStat = { ...prev }
  ;(Object.keys(patch) as Array<keyof DayStat>).forEach((k) => {
    next[k] = prev[k] + (patch[k] ?? 0)
  })
  statDays.value = { ...statDays.value, [key]: next }
  persist()
}

/* ------------------------------------------------------------------ *
 * 微信自定义分析
 * ------------------------------------------------------------------ */

type ReportApi = { reportAnalytics?: (event: string, data?: Record<string, number>) => void }

/** 发一个自定义分析事件；环境不支持或后台没配事件时静默失败 */
export function report(event: string, data: Record<string, number> = {}) {
  try {
    const api = (globalThis as { wx?: ReportApi }).wx
    if (api && typeof api.reportAnalytics === 'function') api.reportAnalytics(event, data)
  } catch {
    // 埋点失败不能影响答题
  }
}

/** 事件 1：一轮学习开始 */
export function trackStudyStart(size: number, review: number, source: 'plan' | 'review' | 'wrong') {
  report('study_batch_start', {
    size,
    review,
    source: source === 'plan' ? 0 : source === 'review' ? 1 : 2
  })
}

/** 事件 2：一次作答（最细粒度，用来算真实作答量和放弃率） */
export function trackAnswer(
  grade: 'again' | 'hard' | 'good',
  kind: 'new' | 'review',
  now = Date.now()
) {
  report('word_answer', {
    grade: grade === 'again' ? 0 : grade === 'hard' ? 1 : 2,
    kind: kind === 'new' ? 0 : 1
  })
  bump(now, {
    answered: 1,
    [grade]: 1,
    newWords: kind === 'new' ? 1 : 0
  } as Partial<DayStat>)
}

/** 事件 3：一轮学习结束 */
export function trackStudyEnd(
  stats: { answered: number; good: number; hard: number; again: number; seconds: number },
  now = Date.now()
) {
  report('study_batch_end', {
    answered: stats.answered,
    good: stats.good,
    hard: stats.hard,
    again: stats.again,
    seconds: Math.round(stats.seconds)
  })
  if (stats.seconds > 0) bump(now, { seconds: Math.round(stats.seconds) })
}

/** 事件 4：小测结束（type：0 听音辨词 / 1 看词选义 / 2 混合 / 3 听写拼写 / 4 句子认词） */
export function trackQuiz(
  stats: { total: number; correct: number; type: 0 | 1 | 2 | 3 | 4; seconds: number },
  now = Date.now()
) {
  report('quiz_finish', {
    total: stats.total,
    correct: stats.correct,
    type: stats.type,
    seconds: Math.round(stats.seconds)
  })
  if (stats.total > 0) bump(now, { quiz: stats.total, quizRight: stats.correct })
}

/* ------------------------------------------------------------------ *
 * 打卡与视图数据
 * ------------------------------------------------------------------ */

/** 某天是否有学习行为 */
function studied(day: DayStat | undefined): boolean {
  return !!day && day.answered + day.quiz > 0
}

/**
 * 连续打卡天数：从今天往前数，今天还没学时从昨天起算
 * （上午打开小程序还没开始背，不应该显示断签）。
 */
export function calcStreak(days: StatDays, now = Date.now()): number {
  const cursor = new Date(now)
  let streak = 0
  if (!studied(days[dayKey(cursor.getTime())])) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (studied(days[dayKey(cursor.getTime())])) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export interface DayDot {
  key: string
  /** 周几，周一开始用「一二三四五六日」 */
  label: string
  count: number
  active: boolean
}

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六']

/** 最近 n 天（含今天）的打卡点，从旧到新 */
export function recentDays(n = 7, now = Date.now()): DayDot[] {
  const out: DayDot[] = []
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = dayKey(d.getTime())
    const day = statDays.value[key]
    const count = day ? day.answered + day.quiz : 0
    out.push({ key, label: WEEK_LABELS[d.getDay()], count, active: count > 0 })
  }
  return out
}

/** 页面 onShow 调一下，强制重算「今天」和连续天数（跨天时用） */
const tick = ref(0)
export function refreshStats() {
  tick.value += 1
}

/** 首页 / 我的页用的打卡视图 */
export const statsView = computed(() => {
  void tick.value
  const now = Date.now()
  const key = dayKey(now)
  const today = statDays.value[key] ?? emptyDay()
  const totalDays = Object.keys(statDays.value).filter((k) => studied(statDays.value[k])).length
  return {
    streak: calcStreak(statDays.value, now),
    totalDays,
    todayAnswered: today.answered,
    todayQuiz: today.quiz,
    todayNew: today.newWords,
    week: recentDays(7, now)
  }
})

/** 累计：作答数、小测数、学习时长（分钟） */
export const statsTotal = computed(() => {
  let answered = 0
  let quiz = 0
  let seconds = 0
  Object.values(statDays.value).forEach((d) => {
    answered += d.answered
    quiz += d.quiz
    seconds += d.seconds
  })
  return { answered, quiz, minutes: Math.round(seconds / 60) }
})
