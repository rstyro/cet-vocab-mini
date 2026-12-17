/**
 * 学习进度 v2：每个词一条记忆状态，支撑间隔复习。
 *
 * 数据结构：Record<file, WordMemory>
 *   b  记忆盒 0..5，连续答对会升级，决定下次复习间隔
 *   d  下次到期时间戳（ms），复习队列就是 d <= now
 *   l  连续遗忘次数（答「不认识」加一，答「认识」清零即移出错词本）
 *   r  复习次数（每次作答都加一）
 *   t  最后一次作答时间
 *
 * 两处兼容：
 * 1. 旧版本只存一个「已认集合」（key: cet4-known-v1），首次启动自动迁成
 *    box=3、7 天后到期，用户学习记录不丢。
 * 2. 新结构带 version 字段，读的时候校验版本和类型，存储损坏不会白屏。
 *
 * 写盘策略：内存里改，400ms 防抖落盘；页面 onHide / onUnload 调 flushProgress()
 * 强制写一次，避免用户杀掉小程序丢掉最后几个词。
 */
import { computed, ref } from 'vue'
import type { WordRow } from '@/utils/audio'
import { ALL_WORDS } from './useVocab'

/** 三档作答 */
export type Grade = 'again' | 'hard' | 'good'

/** 作答来源：卡片自评 / 小测四选一。小测有猜对概率，答对不升盒 */
export type AnswerSource = 'card' | 'quiz'

export interface WordMemory {
  b: number
  d: number
  l: number
  r: number
  t: number
}

export type MemoryMap = Record<string, WordMemory>

export interface ScopeStats {
  /** 范围内总词数 */
  total: number
  /** 接触过（有过任意一次作答） */
  learned: number
  /** 连续答对 3 次以上算掌握 */
  mastered: number
  /** 当前到期、该复习的词数 */
  due: number
}

const STORAGE_KEY = 'cet4-progress-v2'
const LEGACY_KEY = 'cet4-known-v1'
const SCHEMA_VERSION = 2

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/** box → 距下次复习的间隔；box 0 表示当轮再过一遍 */
const INTERVALS = [10 * MINUTE, 1 * DAY, 3 * DAY, 7 * DAY, 15 * DAY, 30 * DAY]

/** 连续答对 3 次算「掌握」 */
export const MASTER_BOX = 3

function readStored(): MemoryMap | null {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY) as { version?: number; words?: MemoryMap } | ''
    if (raw && typeof raw === 'object' && raw.version === SCHEMA_VERSION) {
      const words = raw.words
      return words && typeof words === 'object' ? words : {}
    }
  } catch {
    // 存储损坏，当作没有 v2 数据，下面会尝试迁移旧数据
  }
  return null
}

function readLegacyFiles(): string[] {
  try {
    const raw = uni.getStorageSync(LEGACY_KEY)
    if (Array.isArray(raw)) return raw.filter((f): f is string => typeof f === 'string')
    if (typeof raw === 'string' && raw) {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.filter((f): f is string => typeof f === 'string')
    }
  } catch {
    // 旧数据坏了，就当没学过，不要因为读失败白屏
  }
  return []
}

function bootstrap(): MemoryMap {
  const stored = readStored()
  if (stored) return stored

  const legacy = readLegacyFiles()
  if (!legacy.length) return {}

  // v1 只记「已认」，迁成 box=3（已掌握）并给 7 天后到期
  const now = Date.now()
  const map: MemoryMap = {}
  legacy.forEach((file) => {
    map[file] = { b: MASTER_BOX, d: now + 7 * DAY, l: 0, r: 1, t: now }
  })
  try {
    uni.setStorageSync(STORAGE_KEY, { version: SCHEMA_VERSION, updatedAt: now, words: map })
  } catch {
    // 写失败不阻塞启动，下次再迁
  }
  return map
}

/** 全量记忆状态，模块级共享，页面之间自动同步 */
export const memories = ref<MemoryMap>(bootstrap())

let timer: ReturnType<typeof setTimeout> | null = null
let dirty = false

function write() {
  dirty = false
  // 非小程序环境（单测、构建期预渲染）没有 uni，直接跳过落盘
  if (typeof uni === 'undefined') return
  try {
    uni.setStorageSync(STORAGE_KEY, {
      version: SCHEMA_VERSION,
      updatedAt: Date.now(),
      words: memories.value
    })
  } catch {
    try {
      uni.showToast({ title: '进度保存失败', icon: 'none' })
    } catch {
      // 连 toast 都不可用时静默失败，不影响继续答题
    }
  }
}

function persist(immediate = false) {
  dirty = true
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (immediate) {
    write()
    return
  }
  timer = setTimeout(() => {
    timer = null
    write()
  }, 400)
}

/** 把防抖中的改动立刻落盘（onHide / onUnload 调用） */
export function flushProgress() {
  if (!dirty) return
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  write()
}

/**
 * 记录一次作答，返回写入后的记忆状态。
 * 卡片：认识 → 升一盒；模糊 → 停在 box 1、明天再练；不认识 → 清零、10 分钟后再来。
 * 小测：答对不升盒（最多到 box 1，避免四选一蒙对推高掌握数），只把到期时间推后。
 * 只要答「认识」就把连续遗忘次数清零，错词本随之移出该词。
 */
export function answer(
  file: string,
  grade: Grade,
  now = Date.now(),
  source: AnswerSource = 'card'
): WordMemory {
  const prev = memories.value[file]
  const next: WordMemory = prev ? { ...prev } : { b: 0, d: now, l: 0, r: 0, t: now }

  next.r += 1
  next.t = now

  if (grade === 'again') {
    next.b = 0
    next.l = (prev?.l ?? 0) + 1
    next.d = now + INTERVALS[0]
  } else if (grade === 'hard') {
    next.b = Math.min(next.b, 1)
    next.d = now + DAY
  } else if (source === 'quiz') {
    next.b = Math.max(prev?.b ?? 0, 1)
    next.l = 0
    next.d = now + INTERVALS[next.b]
  } else {
    next.b = Math.min(next.b + 1, 5)
    next.l = 0
    next.d = now + INTERVALS[next.b]
  }

  memories.value = { ...memories.value, [file]: next }
  persist()
  return next
}

/** 撤销：把某个词恢复成上一次的记忆状态（传 null 表示删掉这条记录） */
export function restore(file: string, prev: WordMemory | null) {
  const next = { ...memories.value }
  if (prev) next[file] = prev
  else delete next[file]
  memories.value = next
  persist()
}

/** 移出错词本：记忆盒和到期时间都不动，只把连续遗忘次数清零 */
export function clearLapse(file: string): boolean {
  const prev = memories.value[file]
  if (!prev || !prev.l) return false
  memories.value = { ...memories.value, [file]: { ...prev, l: 0 } }
  persist()
  return true
}

/** 导入备份后整表替换（合并逻辑在 utils/backup 里算好），立刻落盘 */
export function applyMemories(next: MemoryMap) {
  memories.value = next
  persist(true)
}

/** 清空全部记录；旧 key 一起删，否则重启会把 v1 数据迁回来 */
function reset() {
  memories.value = {}
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  try {
    uni.removeStorageSync(STORAGE_KEY)
    uni.removeStorageSync(LEGACY_KEY)
  } catch {
    // 忽略：内存已经清空，界面不会残留
  }
  dirty = false
}

/** 某个词的记忆状态 */
function memoryOf(file: string): WordMemory | undefined {
  return memories.value[file]
}

/** 统计一个词单范围的学习情况 */
export function statsOf(rows: WordRow[], now = Date.now()): ScopeStats {
  let learned = 0
  let mastered = 0
  let due = 0
  for (const row of rows) {
    const m = memories.value[row[4]]
    if (!m) continue
    learned += 1
    if (m.b >= MASTER_BOX) mastered += 1
    if (m.d <= now) due += 1
  }
  return { total: rows.length, learned, mastered, due }
}

/** 取某个范围内已到期的词，按到期时间升序（最该复习的排前面） */
export function dueRows(rows: WordRow[], now = Date.now()): WordRow[] {
  const out: WordRow[] = []
  for (const row of rows) {
    const m = memories.value[row[4]]
    if (m && m.d <= now) out.push(row)
  }
  out.sort((a, b) => (memories.value[a[4]]?.d ?? 0) - (memories.value[b[4]]?.d ?? 0))
  return out
}

/** 全量已学词数（按当前词表过滤，词表删词不会让数字虚高） */
export const learnedTotal = computed(() => ALL_WORDS.filter((r) => memories.value[r[4]]).length)

export function useProgress() {
  return {
    memories,
    memoryOf,
    answer,
    restore,
    clearLapse,
    applyMemories,
    reset,
    statsOf,
    dueRows,
    learnedTotal
  }
}
