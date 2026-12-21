/**
 * 音标学习状态（纯本地，无后端）。
 *
 * 数据结构（key: cet4-phonetic-v1）：
 *   done  已学会的音素，符号 → 学会时间。音标馆的进度环和「我的」都读它
 *   weak  练错过的音素累计次数，拼读闯关答错时写、背单词时读出来提示口型
 *
 * 兼容策略跟 useProgress 一致：读的时候校验 version 和字段类型，
 * 存储损坏就当作没学过，绝不让一次读失败把页面搞白屏。
 *
 * 例词不在这个文件里手写：data/phonemeWords.ts 是脚本从词库扫出来的，
 * 这里只负责把音频文件名换回词条对象，好让音标馆直接调用 playWord。
 */
import { computed, ref } from 'vue'
import type { WordRow } from '@/utils/audio'
import { ALL_WORDS } from './useVocab'
import { PHONEME_HITS, PHONEME_WORDS } from '@/data/phonemeWords'
import { PHONEME_COUNT, phonemeOf } from '@/data/phonemes'
import { phonemesOf } from '@/utils/ipa'

const STORAGE_KEY = 'cet4-phonetic-v1'
const SCHEMA_VERSION = 1

export interface PhoneticRecord {
  /** 标记为学会的时间戳（ms） */
  t: number
}

export interface PhoneticStore {
  version: number
  updatedAt: number
  done: Record<string, PhoneticRecord>
  weak?: Record<string, number>
}

function emptyStore(): PhoneticStore {
  return { version: SCHEMA_VERSION, updatedAt: Date.now(), done: {} }
}

function readStored(): PhoneticStore {
  try {
    if (typeof uni === 'undefined') return emptyStore()
    const raw = uni.getStorageSync(STORAGE_KEY) as Partial<PhoneticStore> | ''
    if (raw && typeof raw === 'object' && raw.version === SCHEMA_VERSION) {
      const done = raw.done && typeof raw.done === 'object' ? raw.done : {}
      const weak = raw.weak && typeof raw.weak === 'object' ? raw.weak : undefined
      return {
        version: SCHEMA_VERSION,
        updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
        done,
        weak
      }
    }
  } catch {
    // 存储损坏：当作没学过，下面返回空表
  }
  return emptyStore()
}

/** 全量音标学习状态，模块级共享 */
export const phoneticStore = ref<PhoneticStore>(readStored())

let timer: ReturnType<typeof setTimeout> | null = null
let dirty = false

function write() {
  dirty = false
  if (typeof uni === 'undefined') return
  try {
    uni.setStorageSync(STORAGE_KEY, phoneticStore.value)
  } catch {
    // 写失败只影响下次启动的进度显示，不打断用户当前操作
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

/** 把防抖中的改动立刻落盘（页面 onHide / onUnload） */
export function flushPhonetic() {
  if (!dirty) return
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  write()
}

/** 是否已经标记为学会 */
export function isLearned(sym: string): boolean {
  return Boolean(phoneticStore.value.done[sym])
}

/**
 * 标记 / 取消标记一个音素。
 * 只记时间戳，不做间隔复习——音标是知识不是词汇，学会就是学会，
 * 需要反复练的是「含这个音的词」，那部分走背单词的复习曲线。
 */
export function markLearned(sym: string, learned = true) {
  const done = { ...phoneticStore.value.done }
  if (learned) done[sym] = { t: Date.now() }
  else delete done[sym]
  phoneticStore.value = { ...phoneticStore.value, done, updatedAt: Date.now() }
  persist()
}

/** 已学会的音素个数 */
export const learnedCount = computed(() => Object.keys(phoneticStore.value.done).length)

/** 进度文案：`12 / 48` */
export const phonemeProgressText = computed(() => `${learnedCount.value} / ${PHONEME_COUNT}`)

/** 清空音标学习记录（「我的 → 清空学习记录」时一起清） */
export function resetPhonetic() {
  phoneticStore.value = emptyStore()
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  dirty = false
  if (typeof uni === 'undefined') return
  try {
    uni.removeStorageSync(STORAGE_KEY)
  } catch {
    // 内存已清空，界面不会残留
  }
}

let rowIndex: Map<string, WordRow> | null = null

/** 音频文件名 → 词条，首次调用建索引 */
function rowOf(file: string): WordRow | undefined {
  if (!rowIndex) {
    rowIndex = new Map()
    for (const row of ALL_WORDS) rowIndex.set(row[4], row)
  }
  return rowIndex.get(file)
}

/** 某个音素在词库里的例词（最多 6 个，已按高频优先排好） */
export function wordsOf(sym: string): WordRow[] {
  const files = PHONEME_WORDS[sym] ?? []
  const out: WordRow[] = []
  for (const file of files) {
    const row = rowOf(file)
    if (row) out.push(row)
  }
  return out
}

/** 词库里含这个音的词总数，音标馆显示「含这个音的 N 个词」 */
export function hitsOf(sym: string): number {
  return PHONEME_HITS[sym] ?? 0
}

/**
 * 记一次「这个音练错了」。
 * 只在拼读闯关答错时累加，用来给背单词时的薄弱音提示排序；
 * 次数只增不减（没有答对清除的概念），因为音标是长期习惯，不按记忆曲线走。
 */
export function recordWeak(sym: string) {
  if (!sym) return
  const weak = { ...(phoneticStore.value.weak ?? {}) }
  weak[sym] = (weak[sym] ?? 0) + 1
  phoneticStore.value = { ...phoneticStore.value, weak, updatedAt: Date.now() }
  persist()
}

/** 某个音素练错过几次 */
export function weakOf(sym: string): number {
  return phoneticStore.value.weak?.[sym] ?? 0
}

/** 练错次数最多的几个音，结算页展示用 */
export const weakTop = computed(() => {
  const weak = phoneticStore.value.weak ?? {}
  return Object.entries(weak)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([sym, n]) => ({ sym, n, mouth: phonemeOf(sym)?.mouth ?? '' }))
})

export interface WeakHint {
  sym: string
  mouth: string
}

/**
 * 背单词时的薄弱音提示：这个单词里含的最该注意的音。
 *
 * 只在真的练错过（weak > 0）时才提示，取错得最多的那个音；
 * 一个词里同时踩几个弱音时也只提示一个，避免卡片上堆一堆小字。
 */
export function weakHint(phon: string): WeakHint | null {
  const weak = phoneticStore.value.weak ?? {}
  if (!Object.keys(weak).length) return null

  let best: string | null = null
  let bestN = 0
  for (const sym of phonemesOf(phon)) {
    const n = weak[sym] ?? 0
    if (n > bestN) {
      bestN = n
      best = sym
    }
  }
  if (!best) return null

  const meta = phonemeOf(best)
  if (!meta) return null
  return { sym: best, mouth: meta.mouth }
}

/** 组合式入口，页面按需取用 */
export function usePhonetic() {
  return {
    store: phoneticStore,
    isLearned,
    markLearned,
    learnedCount,
    wordsOf,
    hitsOf,
    recordWeak,
    weakOf,
    weakHint,
    weakTop
  }
}
