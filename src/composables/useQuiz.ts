/**
 * 小测出题：听音辨词 / 看词选义 / 听写拼写。
 *
 * 只从「当前计划范围内、且已经学过的词」里抽题，避免考到没见过的词。
 * 选择题的干扰项优先取同词性的词，释义长度接近，难度才稳定；同词性不足 4 个时
 * 退回到整份词单里随机找，保证一定凑得齐 4 个选项。
 * 听写不需要干扰项，只要学过一个词就能出题。
 */
import type { WordRow } from '@/utils/audio'
import { splitMeaning } from '@/utils/word'
import { memories } from './useProgress'
import { dayBatch, MODE_META, planSetting } from './usePlan'
import { scopeWords } from './useVocab'

export type QuizType = 'listen' | 'read' | 'mix' | 'spell'

export type QuestionType = 'listen' | 'read'

export interface QuizQuestion {
  word: WordRow
  type: QuestionType
  /** 4 个释义选项 */
  options: string[]
  /** 正确选项下标 */
  answer: number
}

/** 一道选择题至少需要这么多词才出得齐选项 */
export const MIN_QUIZ_WORDS = 4

/** 听写只要学过一个词就能出题 */
export const MIN_DICTATION_WORDS = 1

/** 选项释义最多显示多少字，太长会挤爆一行 */
const GLOSS_MAX = 32

function shuffle<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 取词性前缀，如 `adj. 绝对的…` → `adj` */
function posOf(row: WordRow): string {
  const first = splitMeaning(row[2])[0] ?? ''
  const matched = first.match(/^([a-z]+)\./i)
  return matched ? matched[1].toLowerCase() : ''
}

/** 选项里显示的释义：取第一条词性义项，过长截断 */
export function glossOf(row: WordRow): string {
  const first = splitMeaning(row[2])[0] ?? row[2]
  return first.length > GLOSS_MAX ? `${first.slice(0, GLOSS_MAX)}…` : first
}

/** 当前可出题的词：计划范围内、学过的词，今天批次里的优先 */
function candidateWords(): WordRow[] {
  const scope = scopeWords(MODE_META[planSetting.value.mode].scope)
  const batch = new Set(dayBatch.value.files)
  const learned = scope.filter((row) => memories.value[row[4]])

  return learned.sort((a, b) => {
    const inBatchA = batch.has(a[4]) ? 0 : 1
    const inBatchB = batch.has(b[4]) ? 0 : 1
    if (inBatchA !== inBatchB) return inBatchA - inBatchB
    // 到期时间早的先考，正好覆盖该复习的词
    return (memories.value[a[4]]?.d ?? 0) - (memories.value[b[4]]?.d ?? 0)
  })
}

/** 出 count 道选择题；学过的词不够时返回能出的数量 */
export function buildQuiz(count = 10, type: Exclude<QuizType, 'spell'> = 'listen'): QuizQuestion[] {
  const candidates = candidateWords()
  if (candidates.length < MIN_QUIZ_WORDS) return []

  const picked = shuffle(candidates.slice(0, Math.min(count, candidates.length)))

  const scope = scopeWords(MODE_META[planSetting.value.mode].scope)
  const byPos = new Map<string, WordRow[]>()
  for (const row of scope) {
    const key = posOf(row)
    const list = byPos.get(key)
    if (list) list.push(row)
    else byPos.set(key, [row])
  }

  const questions: QuizQuestion[] = []

  picked.forEach((word, i) => {
    const questionType: QuestionType = type === 'mix' ? (i % 3 === 2 ? 'read' : 'listen') : type

    const gloss = glossOf(word)
    const samePos = (byPos.get(posOf(word)) ?? []).filter(
      (row) => row[4] !== word[4] && glossOf(row) !== gloss
    )
    const pool = samePos.length >= 3 ? samePos : scope.filter((row) => row[4] !== word[4])

    const distractors: string[] = []
    const used = new Set<string>([gloss])
    for (const row of shuffle(pool)) {
      if (distractors.length >= 3) break
      const text = glossOf(row)
      if (used.has(text)) continue
      used.add(text)
      distractors.push(text)
    }
    if (distractors.length < 3) return

    const options = shuffle([gloss, ...distractors])
    questions.push({
      word,
      type: questionType,
      options,
      answer: options.indexOf(gloss)
    })
  })

  return questions
}

/** 出 count 道听写题：只返回单词行，页面自己负责音频与拼写判定 */
export function buildDictation(count = 10): WordRow[] {
  const candidates = candidateWords()
  if (candidates.length < MIN_DICTATION_WORDS) return []
  return shuffle(candidates.slice(0, Math.min(count, candidates.length)))
}

/** 拼写判定：忽略大小写与首尾空白，连续空格按一个算；词里的连字符/撇号/点照常要求 */
export function checkSpelling(input: string, word: string): boolean {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, ' ')
  return norm(input) === norm(word)
}
