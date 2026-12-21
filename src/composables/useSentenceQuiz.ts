/**
 * 句子认词：把词放回句子里做四选一。
 *
 * 和 useQuiz 的区别：
 * - useQuiz 考「词 → 中文」，从这个词库能出的题里抽，只认释义；
 * - 这里考「句子 → 该填哪个词」，题干是固定题库（data/sentences），
 *   选项打乱顺序，考搭配、同义替换、易混词和熟词僻义。
 *
 * 学习记录沿用 useProgress 的记忆盒：
 * - 答对同样按「四选一」处理，传 'quiz' 来源，不升盒（有猜对概率）；
 * - 答错按「不认识」处理，词回到 10 分钟后的复习队列，同时进错题本
 *   （本页的错题本记录存在 cet4-sentence-v1，错的是「题」不是「词」）。
 *
 * 抽题优先级：已学且到期的题 → 已学未到期的题 → 高频词 → 其余。
 * 这样即便一个新词都没学，也能直接开始练（题库自带两组题）。
 * 词块题（tag = phrase）的锚点词多半是普通词，但它考的是高频词块本身，
 * 所以固定按「高频」处理，不然永远排在最后出不来。
 *
 * 语法结构模式（tag = grammar）复用同一套抽题/判分/错题本：
 * - 语法题没有 `file`，不写记忆盒（错的是句法规则，不是某个词），
 *   答错只进错题本；
 * - 出题时按 `onlyTag` 过滤，页面上「错题重练」也只在自己那个模式里重练；
 * - 进度统计分成两份：`sentenceStats` 只算认词题，`grammarStats` 只算语法题，
 *   否则首页两个入口的小字会互相串数。
 */
import { computed, ref } from 'vue'
import type { WordRow } from '@/utils/audio'
import { SENTENCE_ITEMS, sentenceById, type SentenceItem, type SentenceTag } from '@/data/sentences'
import { ALL_WORDS } from './useVocab'
import { answer, memories } from './useProgress'

export interface SentenceQuestion {
  /** 原题（选项顺序未打乱） */
  item: SentenceItem
  /** 打乱后的四个选项 */
  choices: string[]
  /** 正确项在 choices 里的下标 */
  correctIndex: number
  /** 空里真正要填的内容：单词题是词形，词块题是整个短语 */
  answerText: string
  /** 题干被 ___ 切成的两段，渲染时中间填答案 */
  head: string
  tail: string
}

interface SentenceBook {
  version: number
  /** 答对过的题 id */
  right: string[]
  /** 当前还错的题 id（答对后移出） */
  wrong: string[]
}

const STORAGE_KEY = 'cet4-sentence-v1'
const SCHEMA_VERSION = 1
/** 一组多少题：句子题读得慢，8 题大约 5 分钟 */
export const SENTENCE_BATCH = 8

/** file → 词库行，音标/释义/音频都从这里取 */
const ROW_BY_FILE = new Map<string, WordRow>()
ALL_WORDS.forEach((row) => ROW_BY_FILE.set(row[4], row))

/** 题库里所有 file 的集合，用于挡住脏数据（题库改词不会写进不存在的词） */
const FILE_SET = new Set(
  SENTENCE_ITEMS.map((item) => item.file).filter((file): file is string => Boolean(file))
)

/** 语法题的 id 集合（不写记忆盒、单独统计） */
const GRAMMAR_IDS = new Set(
  SENTENCE_ITEMS.filter((item) => item.tag === 'grammar').map((item) => item.id)
)

/** 认词题的 id 集合（句子认词模式的进度只算这些） */
const WORD_IDS = new Set(
  SENTENCE_ITEMS.filter((item) => item.tag !== 'grammar').map((item) => item.id)
)

function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function emptyBook(): SentenceBook {
  return { version: SCHEMA_VERSION, right: [], wrong: [] }
}

/** 只保留题库里还存在的 id，题库换过之后旧记录不会让页面炸掉 */
function sanitize(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return ids.filter((id): id is string => typeof id === 'string' && Boolean(sentenceById(id)))
}

function readBook(): SentenceBook {
  if (typeof uni === 'undefined') return emptyBook()
  try {
    const raw = uni.getStorageSync(STORAGE_KEY) as Partial<SentenceBook> | ''
    if (raw && typeof raw === 'object' && raw.version === SCHEMA_VERSION) {
      return {
        version: SCHEMA_VERSION,
        right: sanitize(raw.right),
        wrong: sanitize(raw.wrong)
      }
    }
  } catch {
    // 存储损坏就当没练过，别让页面白屏
  }
  return emptyBook()
}

export const sentenceBook = ref<SentenceBook>(readBook())

let timer: ReturnType<typeof setTimeout> | null = null
let dirty = false

function write() {
  dirty = false
  if (typeof uni === 'undefined') return
  try {
    uni.setStorageSync(STORAGE_KEY, sentenceBook.value)
  } catch {
    try {
      uni.showToast({ title: '练习记录保存失败', icon: 'none' })
    } catch {
      // 连 toast 都没有时静默失败，不影响继续答题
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

/** 页面 onHide / onUnload 调用，把防抖中的记录立刻落盘 */
export function flushSentenceBook() {
  if (!dirty) return
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  write()
}

/** 某个词对应的词库行（音标、释义、音频文件名）；语法题没有 file，返回 undefined */
export function rowOf(file?: string): WordRow | undefined {
  return file ? ROW_BY_FILE.get(file) : undefined
}

/** 题库里是否收录了这个词，答题页据此决定要不要显示发音按钮 */
export function hasWord(file?: string): boolean {
  return Boolean(file) && ROW_BY_FILE.has(file as string)
}

/** 把 `a ___ b` 拆成两段，答案填在中间 */
export function splitSentence(sentence: string): { head: string; tail: string } {
  const at = sentence.indexOf('___')
  if (at < 0) return { head: sentence, tail: '' }
  return { head: sentence.slice(0, at), tail: sentence.slice(at + 3) }
}

function toQuestion(item: SentenceItem): SentenceQuestion {
  // 打乱选项并记住正确项落到哪个位置
  const decorated = item.options.map((text, i) => ({ text, right: i === item.answer }))
  const shuffled = shuffle(decorated)
  const { head, tail } = splitSentence(item.sentence)
  return {
    item,
    choices: shuffled.map((o) => o.text),
    correctIndex: shuffled.findIndex((o) => o.right),
    // 词块题的空里要填整个短语，单词题就是词库里的词形
    answerText: item.blank ?? item.options[item.answer],
    head,
    tail
  }
}

/**
 * 出一组题。
 * @param count 题量，题库不够时按题库上限返回
 * @param onlyWrong 只从错题本里出（「错题重练」入口）
 * @param onlyTag 只出该考点的题（页面用 ?tag=grammar 进语法结构模式）
 */
export function buildSentenceQuiz(
  count = SENTENCE_BATCH,
  onlyWrong = false,
  onlyTag?: SentenceTag
): SentenceQuestion[] {
  if (onlyWrong) {
    const ids = sentenceBook.value.wrong
    const items = ids
      .map((id) => sentenceById(id))
      .filter((i): i is SentenceItem => Boolean(i))
      // 不指定 tag 时按句子认词模式处理，语法错题不混进认词的重练里
      .filter((i) => (onlyTag ? i.tag === onlyTag : i.tag !== 'grammar'))
    return shuffle(items).slice(0, count).map(toQuestion)
  }

  const now = Date.now()
  const buckets: SentenceItem[][] = [[], [], [], []]
  for (const item of SENTENCE_ITEMS) {
    if (onlyTag && item.tag !== onlyTag) continue
    const m = item.file ? memories.value[item.file] : undefined
    // 词块题考的是短语本身，语法题考的是句法规则，都和锚点词的 tag 无关，一律按高频排
    const hot =
      item.tag === 'phrase' || item.tag === 'grammar' || (rowOf(item.file)?.[3] ?? 0) >= 1
    if (m && m.d <= now) buckets[0].push(item)
    else if (m) buckets[1].push(item)
    else if (hot) buckets[2].push(item)
    else buckets[3].push(item)
  }

  const pool = buckets.flatMap((bucket) => shuffle(bucket))
  return pool.slice(0, count).map(toQuestion)
}

/**
 * 记录一次作答。
 * @returns 是否答对，页面据此决定要不要展开解析
 */
export function gradeSentence(
  question: SentenceQuestion,
  picked: number,
  now = Date.now()
): boolean {
  const { item, correctIndex } = question
  const correct = picked === correctIndex

  // 词库里有这个词才写记忆盒，避免脏数据污染学习记录（语法题本就没有 file）
  if (item.file && FILE_SET.has(item.file)) {
    answer(item.file, correct ? 'good' : 'again', now, 'quiz')
  }

  const right = new Set(sentenceBook.value.right)
  const wrong = new Set(sentenceBook.value.wrong)
  if (correct) {
    right.add(item.id)
    wrong.delete(item.id)
  } else {
    wrong.add(item.id)
    right.delete(item.id)
  }
  sentenceBook.value = {
    version: SCHEMA_VERSION,
    right: [...right],
    wrong: [...wrong]
  }
  persist()
  return correct
}

/** 清空句子练习记录（题库换版或用户想重来） */
export function resetSentenceBook() {
  sentenceBook.value = emptyBook()
  persist(true)
}

/** 句子认词进度：练对过几题 / 还错几题 / 共几题（不含语法结构题） */
export const sentenceStats = computed(() => {
  const book = sentenceBook.value
  return {
    total: WORD_IDS.size,
    right: book.right.filter((id) => WORD_IDS.has(id)).length,
    wrong: book.wrong.filter((id) => WORD_IDS.has(id)).length
  }
})

/** 语法结构进度：同样只算语法题，和认词题各记各的 */
export const grammarStats = computed(() => {
  const book = sentenceBook.value
  return {
    total: GRAMMAR_IDS.size,
    right: book.right.filter((id) => GRAMMAR_IDS.has(id)).length,
    wrong: book.wrong.filter((id) => GRAMMAR_IDS.has(id)).length
  }
})

/** 首页入口上显示的一行小字 */
export const sentenceProgressText = computed(() => {
  const { total, right } = sentenceStats.value
  return right > 0 ? `${right}/${total} 题` : `${total} 题`
})

/** 语法结构入口上显示的一行小字 */
export const grammarProgressText = computed(() => {
  const { total, right } = grammarStats.value
  return right > 0 ? `${right}/${total} 题` : `${total} 题`
})

export function useSentenceQuiz() {
  return {
    items: SENTENCE_ITEMS,
    book: sentenceBook,
    stats: sentenceStats,
    grammarStats,
    buildSentenceQuiz,
    gradeSentence,
    resetSentenceBook,
    flushSentenceBook,
    rowOf
  }
}
