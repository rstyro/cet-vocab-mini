/**
 * 学习计划：模式 + 每日新词量 + 考试日期 → 今天该学哪些词、还差多少。
 *
 * 三种模式共用同一套队列算法，只是「词单范围」和「每日新词量」不同：
 *   long    长线备考  全量 4450 词，60 词/天，约 74 天
 *   sprint  考前冲刺  高频 + 重点 579 词，60 词/天，约 10 天
 *   custom  自定义    全量词单，可任选每日词量
 *
 * 新词顺序：重点（tag=2）→ 高频（tag=1）→ 普通，每档内按「日期」做确定性打散。
 * 不再按词库字母序取词（前 9 天全是 a 开头，adapt/adopt 这类形近词互相干扰），
 * 同一天多次进出看到的顺序仍然一致，今日批次落盘（cet4-day-v1）保证稳定。
 *
 * 自适应：到期复习积压时自动降低今日新词额度，避免一天两三百张卡吓退用户。
 * 考试日期：设置后按「剩余词数 / 距考试天数」自动给出每日词量。
 */
import { computed, ref } from 'vue'
import type { WordRow } from '@/utils/audio'
import { KEY_WORD_COUNT, TOTAL_WORDS, scopeWords, type ScopeKey } from './useVocab'
import { dueRows, memories, statsOf } from './useProgress'
import { wrongFiles } from './useWrongBook'

export type StudyMode = 'long' | 'sprint' | 'custom'

export interface ModeMeta {
  key: StudyMode
  name: string
  scope: ScopeKey
  dailyNew: number
  desc: string
}

/** 模式列表，页面直接 v-for 渲染 */
export const MODE_LIST: ModeMeta[] = [
  {
    key: 'long',
    name: '长线备考',
    scope: 'all',
    dailyNew: 60,
    desc: `全量 ${TOTAL_WORDS} 词，每天 60 个，约 75 天走完`
  },
  {
    key: 'sprint',
    name: '考前冲刺',
    scope: 'key',
    dailyNew: 60,
    desc: `只学 ${KEY_WORD_COUNT} 个高频与重点词，每天 60 个，约 10 天`
  },
  {
    key: 'custom',
    name: '自定义',
    scope: 'all',
    dailyNew: 40,
    desc: '按自己的节奏定每日新词量'
  }
]

export const MODE_META: Record<StudyMode, ModeMeta> = MODE_LIST.reduce(
  (acc, m) => {
    acc[m.key] = m
    return acc
  },
  {} as Record<StudyMode, ModeMeta>
)

/** 自定义模式可选词量 */
export const DAILY_OPTIONS = [20, 40, 60, 80]

/** 一轮最多带多少复习词，避免积压后一次给几百个吓退用户 */
const REVIEW_CAP = 150

/** 用时预估：新词约 18 秒、复习约 8 秒 */
const NEW_SECONDS = 18
const REVIEW_SECONDS = 8

const SETTING_KEY = 'cet4-plan-v1'
const BATCH_KEY = 'cet4-day-v1'

const DAY = 24 * 60 * 60 * 1000

export interface PlanSetting {
  mode: StudyMode
  dailyNew: number
  /** 考试日期 YYYY-MM-DD，空串表示未设置 */
  examDate: string
  /** 是否已看过首启引导 */
  onboarded: boolean
}

export interface DayBatch {
  /** 生成批次时的本地日期 YYYY-MM-DD */
  date: string
  /** 模式 + 每日词量签名，签名变了就重建批次 */
  signature: string
  files: string[]
  /** 用户主动追加的词数（再学 20 个 / 搜词加入今日），不受自适应额度限制 */
  extra: number
}

export interface SessionItem {
  file: string
  row: WordRow
  /** 新词 / 复习，只影响卡片角标 */
  kind: 'new' | 'review'
}

function clampDaily(n: number): number {
  if (!Number.isFinite(n)) return 40
  return Math.min(120, Math.max(10, Math.round(n)))
}

/** 时间戳 → 本地日期 YYYY-MM-DD */
export function dateStrOf(ts: number): string {
  const d = new Date(ts)
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** YYYY-MM-DD → 本地零点时间戳；格式不合法返回 null */
function parseDateStr(dateStr: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!m) return null
  const y = Number(m[1])
  const mon = Number(m[2])
  const d = Number(m[3])
  const ts = new Date(y, mon - 1, d).getTime()
  if (Number.isNaN(ts)) return null
  // 校验 2 月 30 日这类被 Date 自动进位的日期
  if (dateStrOf(ts) !== dateStr) return null
  return ts
}

/** 距考试还有几天（今天考试为 0，已过为负）；日期不合法返回 null */
export function daysUntilDate(dateStr: string, now = Date.now()): number | null {
  const examTs = parseDateStr(dateStr)
  if (examTs === null) return null
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((examTs - today.getTime()) / DAY)
}

/** 按剩余词数与天数反推每天新词量，限制在 10..120 */
export function estimateDailyNew(remaining: number, days: number): number {
  const safeDays = Math.max(1, days)
  return clampDaily(Math.ceil(Math.max(0, remaining) / safeDays))
}

/**
 * 自适应新词额度：到期复习越多，新词越少。
 * 到期 > 120 降到 1/4，> 60 减半，最少 10 个。
 */
export function adaptiveNewLimit(dailyNew: number, due: number): number {
  const base = clampDaily(dailyNew)
  if (due > 120) return Math.max(10, Math.round(base / 4))
  if (due > 60) return Math.max(10, Math.round(base / 2))
  return base
}

function hashString(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rngFrom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleWith<T>(list: T[], seed: number): T[] {
  const out = [...list]
  const rng = rngFrom(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * 新词学习顺序：重点 → 高频 → 普通，每档内按 daySeed 确定性打散。
 * 同一 daySeed 顺序固定，跨天换一批顺序，避免每天都是同一字母段。
 */
export function orderedScope(scope: ScopeKey, daySeed: string): WordRow[] {
  const buckets: WordRow[][] = [[], [], []]
  for (const row of scopeWords(scope)) {
    const bucket = row[3] === 2 ? 0 : row[3] === 1 ? 1 : 2
    buckets[bucket].push(row)
  }
  const out: WordRow[] = []
  buckets.forEach((rows, i) => {
    if (!rows.length) return
    out.push(...shuffleWith(rows, hashString(`${daySeed}:${scope}:${i}`)))
  })
  return out
}

function readSetting(): PlanSetting {
  try {
    const raw = uni.getStorageSync(SETTING_KEY) as Partial<PlanSetting> | ''
    if (raw && typeof raw === 'object' && raw.mode && MODE_META[raw.mode]) {
      const examDate =
        typeof raw.examDate === 'string' && parseDateStr(raw.examDate) !== null ? raw.examDate : ''
      return {
        mode: raw.mode,
        dailyNew: clampDaily(Number(raw.dailyNew)),
        examDate,
        // 老版本存过设置就当作已看过引导，不再弹首启引导
        onboarded: raw.onboarded !== false
      }
    }
  } catch {
    // 读失败就用默认值，不影响使用
  }
  return { mode: 'long', dailyNew: MODE_META.long.dailyNew, examDate: '', onboarded: false }
}

/** 当前计划设置，模块级共享 */
export const planSetting = ref<PlanSetting>(readSetting())

function saveSetting() {
  try {
    uni.setStorageSync(SETTING_KEY, { ...planSetting.value })
  } catch {
    // 设置写失败只影响下次启动的默认值，不打断当前学习
  }
}

function signature(): string {
  return `${planSetting.value.mode}:${planSetting.value.dailyNew}`
}

/**
 * 生成本日批次：按打散顺序取前 N 个没学过的词。
 *
 * 同一天内重建批次（换模式、改词量、改考试日期）时，把今天已经答过的词保留在批次里，
 * 让它们继续占用「今日新词」名额。否则每改一次设置就白送一批新词，当日上限形同虚设。
 */
function createBatch(now = Date.now(), prev: DayBatch | null = null): DayBatch {
  const date = dateStrOf(now)
  const mode = MODE_META[planSetting.value.mode]
  const limit = planSetting.value.dailyNew

  const carried: string[] = []
  if (prev && prev.date === date) {
    for (const file of prev.files) {
      if (memories.value[file] && !carried.includes(file)) carried.push(file)
    }
  }
  // 「再学 20 个」追加的额度当天有效，重建批次后不能悄悄收回
  const extra = prev && prev.date === date ? Math.max(0, Math.floor(prev.extra)) : 0

  const files = [...carried]
  const target = limit + extra
  for (const row of orderedScope(mode.scope, date)) {
    if (files.length >= target) break
    const file = row[4]
    if (memories.value[file] || files.includes(file)) continue
    files.push(file)
  }
  return { date, signature: signature(), files, extra }
}

function writeBatch(batch: DayBatch) {
  try {
    uni.setStorageSync(BATCH_KEY, batch)
  } catch {
    // 忽略：批次只影响「今日完成」的稳定性
  }
}

function readBatch(): DayBatch | null {
  try {
    const raw = uni.getStorageSync(BATCH_KEY) as Partial<DayBatch> | ''
    if (raw && typeof raw === 'object' && raw.date && Array.isArray(raw.files)) {
      return {
        date: raw.date,
        signature: String(raw.signature ?? ''),
        files: raw.files,
        extra: Number(raw.extra) > 0 ? Number(raw.extra) : 0
      }
    }
  } catch {
    // 忽略
  }
  return null
}

/** 今天的批次；跨天、换模式、改词量时自动重建 */
function ensureBatch(now = Date.now()): DayBatch {
  const stored = readBatch()
  if (stored && stored.date === dateStrOf(now) && stored.signature === signature()) {
    return stored
  }
  const fresh = createBatch(now, stored)
  writeBatch(fresh)
  return fresh
}

export const dayBatch = ref<DayBatch>(ensureBatch())

/** 页面 onShow 调用：跨天或改过设置后刷新批次与统计 */
export function refreshPlan() {
  dayBatch.value = ensureBatch()
}

/** 切换模式：保留全部已学记录与考试日期，只重建今天的批次 */
export function setMode(mode: StudyMode) {
  planSetting.value = {
    ...planSetting.value,
    mode,
    dailyNew: mode === 'custom' ? clampDaily(planSetting.value.dailyNew) : MODE_META[mode].dailyNew
  }
  saveSetting()
  dayBatch.value = createBatch(Date.now(), dayBatch.value)
  writeBatch(dayBatch.value)
}

/** 自定义每日新词量 */
export function setDailyNew(n: number) {
  planSetting.value = { ...planSetting.value, mode: 'custom', dailyNew: clampDaily(n) }
  saveSetting()
  dayBatch.value = createBatch(Date.now(), dayBatch.value)
  writeBatch(dayBatch.value)
}

/**
 * 设置考试日期：按剩余词数自动调整每日新词量（切到自定义模式）。
 * 传空串表示清除考试日期，每日词量保持不变。
 */
export function setExamDate(dateStr: string | null | undefined, now = Date.now()) {
  const clean = dateStr && parseDateStr(dateStr) !== null ? dateStr : ''
  planSetting.value = { ...planSetting.value, examDate: clean, onboarded: true }
  if (clean) {
    const stats = statsOf(scopeWords(MODE_META[planSetting.value.mode].scope), now)
    const remaining = Math.max(0, stats.total - stats.learned)
    const days = Math.max(1, daysUntilDate(clean, now) ?? 1)
    planSetting.value = {
      ...planSetting.value,
      mode: 'custom',
      dailyNew: estimateDailyNew(remaining, days)
    }
  }
  saveSetting()
  dayBatch.value = createBatch(now, dayBatch.value)
  writeBatch(dayBatch.value)
}

/** 首启引导完成：写入考试日期（可空）与每日词量 */
export function completeOnboarding(
  input: { examDate?: string; dailyNew?: number },
  now = Date.now()
) {
  const examDate = input.examDate && parseDateStr(input.examDate) !== null ? input.examDate : ''
  planSetting.value = {
    mode: 'custom',
    dailyNew: clampDaily(Number(input.dailyNew ?? MODE_META.long.dailyNew)),
    examDate,
    onboarded: true
  }
  saveSetting()
  dayBatch.value = createBatch(now, dayBatch.value)
  writeBatch(dayBatch.value)
}

/** 首启引导点「先随便看看」：保留默认计划，仅标记已看过 */
export function skipOnboarding() {
  planSetting.value = { ...planSetting.value, onboarded: true }
  saveSetting()
}

/** 今日再学 N 个：往当前批次末尾追加，不影响已完成的部分 */
export function extendBatch(extra: number) {
  const scopeKey = MODE_META[planSetting.value.mode].scope
  const inBatch = new Set(dayBatch.value.files)
  const files = [...dayBatch.value.files]
  const target = files.length + extra
  for (const row of orderedScope(scopeKey, dayBatch.value.date)) {
    if (files.length >= target) break
    const file = row[4]
    if (inBatch.has(file) || memories.value[file]) continue
    files.push(file)
  }
  const added = files.length - dayBatch.value.files.length
  if (added <= 0) return
  dayBatch.value = { ...dayBatch.value, files, extra: dayBatch.value.extra + added }
  writeBatch(dayBatch.value)
}

/** 搜词结果「加入今日」：插到批次最前，名额算作额外追加 */
export function addToBatch(file: string, now = Date.now()): boolean {
  const row = rowOf(file)
  if (!row || memories.value[file] || dayBatch.value.files.includes(file)) return false
  dayBatch.value = ensureBatch(now)
  dayBatch.value = {
    ...dayBatch.value,
    files: [file, ...dayBatch.value.files],
    extra: dayBatch.value.extra + 1
  }
  writeBatch(dayBatch.value)
  return true
}

/** 词表行索引，避免每次从 4450 条里线性找 */
let rowIndex: Map<string, WordRow> | null = null
function rowOf(file: string): WordRow | undefined {
  if (!rowIndex) {
    rowIndex = new Map()
    for (const row of scopeWords('all')) rowIndex.set(row[4], row)
  }
  return rowIndex.get(file)
}

/**
 * 组装本轮学习队列：今天还没答过的批次词在前（受自适应额度限制），到期复习词在后。
 * 中途退出再进来，已答对（到期时间被推后）的词不会重复出现。
 *
 * onlyReview=true 时只要到期复习词，首页「复习」入口用这个。
 */
export function buildSession(now = Date.now(), onlyReview = false): SessionItem[] {
  const scope = scopeWords(MODE_META[planSetting.value.mode].scope)
  const batch = dayBatch.value
  const due = dueRows(scope, now)
  const items: SessionItem[] = []
  const seen = new Set<string>()

  if (!onlyReview) {
    const pendingNew = batch.files.filter((file) => !memories.value[file])
    const newDone = batch.files.length - pendingNew.length
    const quota = adaptiveNewLimit(planSetting.value.dailyNew, due.length) + batch.extra
    let allowed = Math.max(0, quota - newDone)
    for (const file of batch.files) {
      if (allowed <= 0) break
      if (memories.value[file]) continue
      const row = rowOf(file)
      if (!row) continue
      items.push({ file, row, kind: 'new' })
      seen.add(file)
      allowed -= 1
    }
  }

  const reviewRows = due.slice(0, REVIEW_CAP)
  for (const row of reviewRows) {
    if (seen.has(row[4])) continue
    items.push({ file: row[4], row, kind: 'review' })
    seen.add(row[4])
  }

  return items
}

/**
 * 错词重练队列：只带错词本里的词，按「忘得最多、最近忘的」排序。
 * 不走今日批次，也不受每日新词量限制——它是补救，不是计划的一部分。
 */
export function buildWrongSession(): SessionItem[] {
  const items: SessionItem[] = []
  for (const file of wrongFiles()) {
    const row = rowOf(file)
    if (!row) continue
    items.push({ file, row, kind: 'review' })
  }
  return items
}

/**
 * 听词连播队列：今日批次（不管学没学完）按原顺序排前，再补充到期复习词，去重。
 * 词表全部学完后今日批次可能为空，此时只剩到期词；都没有就返回空数组。
 */
export function buildListenList(now = Date.now()): WordRow[] {
  const out: WordRow[] = []
  const seen = new Set<string>()
  for (const file of dayBatch.value.files) {
    if (seen.has(file)) continue
    const row = rowOf(file)
    if (!row) continue
    seen.add(file)
    out.push(row)
  }
  const scope = scopeWords(MODE_META[planSetting.value.mode].scope)
  for (const row of dueRows(scope, now).slice(0, REVIEW_CAP)) {
    if (seen.has(row[4])) continue
    seen.add(row[4])
    out.push(row)
  }
  return out
}

/** 首页 / 我的页共用的一份视图数据 */
export const planView = computed(() => {
  const meta = MODE_META[planSetting.value.mode]
  const scope = scopeWords(meta.scope)
  const stats = statsOf(scope)
  const batch = dayBatch.value
  const pendingNew = batch.files.filter((file) => !memories.value[file]).length
  const newDoneToday = batch.files.length - pendingNew
  const quota = adaptiveNewLimit(planSetting.value.dailyNew, stats.due)
  const newRemainingToday = Math.min(pendingNew, Math.max(0, quota + batch.extra - newDoneToday))
  const newReduced = quota < planSetting.value.dailyNew && pendingNew > 0
  const remaining = Math.max(0, stats.total - stats.learned)
  const examDaysLeft = planSetting.value.examDate
    ? Math.max(0, daysUntilDate(planSetting.value.examDate) ?? 0)
    : null
  const dueToday = Math.min(stats.due, REVIEW_CAP)
  const estimatedMinutes = Math.ceil(
    (newRemainingToday * NEW_SECONDS + dueToday * REVIEW_SECONDS) / 60
  )

  return {
    mode: planSetting.value.mode,
    modeName: meta.name,
    modeDesc: meta.desc,
    dailyNew: planSetting.value.dailyNew,
    /** 当前计划范围内总词数 */
    total: stats.total,
    learned: stats.learned,
    mastered: stats.mastered,
    due: stats.due,
    remaining,
    /** 剩余词按当前节奏还要几天 */
    daysLeft: Math.max(0, Math.ceil(remaining / planSetting.value.dailyNew)),
    batchSize: batch.files.length,
    newRemainingToday,
    newDoneToday,
    /** 到期复习多，今日新词额度被自动调低 */
    newReduced,
    /** 今日预计用时（分钟） */
    estimatedMinutes,
    examDate: planSetting.value.examDate,
    /** 距考试天数；未设置考试日期时为 null */
    examDaysLeft,
    /** 今天已经没有新词也没有到期复习 */
    allDone: pendingNew === 0 && stats.due === 0
  }
})
