/**
 * 音标拼读出题：看音标选词 / 找不同音 / 数重音位。
 *
 * 三种题全部由词库数据算出来，不需要额外音频、不联网、不调 TTS：
 *   read   给音标选单词 —— 练「符号 ↔ 读音」的对应
 *   find   四选一里挑出含某个音的词 —— 练音素识别
 *   stress 问主重音在第几个音节 —— 练重音意识（纯静态，靠音标里的 ˈ）
 *
 * 干扰项不是随便抽的：read 优先抽「和正确答案共享两个以上音素」的词，
 * 否则一眼就能靠长度猜出来。随机数从外部传入，方便单测固定种子复现。
 */
import type { WordRow } from '@/utils/audio'
import { PHONEMES, phonemeOf } from '@/data/phonemes'
import { hasPhoneme, phonemesOf, syllableInfo } from '@/utils/ipa'
import { ALL_WORDS } from './useVocab'

export type PhonQuizKind = 'read' | 'find' | 'stress'

export interface PhonQuizOption {
  /** 选项显示文字：单词，或「第 N 个音节」 */
  label: string
  right: boolean
  /** 选项对应的词条，答完可以点着听 */
  row?: WordRow
}

export interface PhonQuizQuestion {
  kind: PhonQuizKind
  /** 题干上方的说明 */
  hint: string
  /** 题干主内容：音标串（read）或单词（stress） */
  prompt: string
  /** 题干下方的小字（音标等） */
  sub?: string
  /** 这题要考的音素，答错时记进薄弱音；数重音题没有单一音素 */
  target?: string
  options: PhonQuizOption[]
  /** 答完后的一句解释 */
  explain: string
  /** 题眼词条，答完可直接发音 */
  row: WordRow
}

/** 一组题默认几道 */
export const PHON_QUIZ_COUNT = 10

/** 词库里至少要有这么多带音标的词才开得了闯关 */
export const MIN_PHON_QUIZ_WORDS = 20

type Rng = () => number

function shuffle<T>(list: T[], rng: Rng): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function pick<T>(list: readonly T[], rng: Rng): T | undefined {
  if (!list.length) return undefined
  return list[Math.floor(rng() * list.length)]
}

/** 音素 → 词库里含这个音的词（只建一次，4450 词扫一遍几十毫秒） */
let phonemeIndex: Map<string, WordRow[]> | null = null

function wordsWith(sym: string): WordRow[] {
  if (!phonemeIndex) {
    const map = new Map<string, WordRow[]>(PHONEMES.map((p) => [p.sym, []]))
    for (const row of ALL_WORDS) {
      if (!row[1]) continue
      for (const sym2 of new Set(phonemesOf(row[1]))) {
        map.get(sym2)?.push(row)
      }
    }
    phonemeIndex = map
  }
  return phonemeIndex.get(sym) ?? []
}

/** 能拿来出题的词：有音标、词长适中（选项一行放得下） */
function basePool(): WordRow[] {
  return ALL_WORDS.filter((row) => row[1] && row[0].length <= 12 && row[1].length >= 3)
}

/** 两个词共享几个音素 */
function overlap(row: WordRow, syms: Set<string>): number {
  let n = 0
  for (const s of new Set(phonemesOf(row[1]))) if (syms.has(s)) n += 1
  return n
}

/** 把一个词条变成选项，顺便过滤掉同形重复 */
function wordOptions(
  correct: WordRow,
  distractors: WordRow[],
  rng: Rng
): PhonQuizOption[] | null {
  const labels = new Set([correct[0].toLowerCase()])
  const picked: PhonQuizOption[] = []
  for (const row of distractors) {
    if (picked.length >= 3) break
    const key = row[0].toLowerCase()
    if (labels.has(key)) continue
    // 读音和正确答案一样的干扰项会让题目没有唯一解
    if (row[1] === correct[1]) continue
    labels.add(key)
    picked.push({ label: row[0], right: false, row })
  }
  if (picked.length < 3) return null
  return shuffle([{ label: correct[0], right: true, row: correct }, ...picked], rng)
}

/** 看音标选单词 */
function buildRead(rng: Rng, used: Set<string>): PhonQuizQuestion | null {
  const pool = basePool().filter((row) => !used.has(row[4]))
  const correct = pick(pool, rng)
  if (!correct) return null

  const targetSyms = new Set(phonemesOf(correct[1]))
  const vowel = [...targetSyms].find((s) => phonemeOf(s)?.group !== 'cons')
  // 干扰项优先挑「和答案共享两个以上音素」的词；不够再放宽到其他词，保证凑得满四个选项
  const near = pool.filter((row) => row[4] !== correct[4] && overlap(row, targetSyms) >= 2)
  const far = pool.filter((row) => row[4] !== correct[4] && overlap(row, targetSyms) < 2)
  const options = wordOptions(correct, [...shuffle(near, rng), ...shuffle(far, rng)], rng)
  if (!options) return null

  const meta = vowel ? phonemeOf(vowel) : undefined
  return {
    kind: 'read',
    hint: '看音标，选出正确的单词',
    prompt: `/${correct[1]}/`,
    target: vowel,
    options,
    explain: meta ? `/${vowel}/ 是「${meta.chinese}」：${meta.mouth}` : '按重音和音素逐个对上',
    row: correct
  }
}

/** 找出含某个音的词 */
function buildFind(rng: Rng, used: Set<string>): PhonQuizQuestion | null {
  const withWords = PHONEMES.filter((p) => wordsWith(p.sym).length >= 4)
  const target = pick(withWords, rng)
  if (!target) return null

  const owners = wordsWith(target.sym).filter((row) => !used.has(row[4]) && row[0].length <= 12)
  const correct = pick(owners, rng)
  if (!correct) return null

  // 干扰项必须不含这个音，否则题目没有唯一解
  const rest = shuffle(
    basePool().filter((row) => !hasPhoneme(row[1], target.sym)),
    rng
  )
  const options = wordOptions(correct, rest, rng)
  if (!options) return null

  return {
    kind: 'find',
    hint: '四个词里，哪个含这个音？',
    prompt: `/${target.sym}/`,
    sub: `${target.chinese}`,
    target: target.sym,
    options,
    explain: `${correct[0]} /${correct[1]}/ 里就有 /${target.sym}/。${target.trap ?? target.mouth}`,
    row: correct
  }
}

/** 数主重音在第几个音节 */
function buildStress(rng: Rng, used: Set<string>): PhonQuizQuestion | null {
  const pool = basePool().filter((row) => {
    if (used.has(row[4])) return false
    const { syllables, stress } = syllableInfo(row[1])
    return syllables >= 2 && stress !== null
  })
  const correct = pick(pool, rng)
  if (!correct) return null

  const { syllables, stress } = syllableInfo(correct[1])
  if (stress === null) return null

  const options = shuffle(
    Array.from({ length: syllables }, (_, i) => ({
      label: `第 ${i + 1} 个音节`,
      right: i + 1 === stress
    })),
    rng
  )

  return {
    kind: 'stress',
    hint: '这个词的主重音在第几个音节？',
    prompt: correct[0],
    sub: `/${correct[1]}/`,
    options,
    explain: `重音在第 ${stress} 个音节，那里要读得更重、更长。`,
    row: correct
  }
}

const BUILDERS: Record<PhonQuizKind, (rng: Rng, used: Set<string>) => PhonQuizQuestion | null> = {
  read: buildRead,
  find: buildFind,
  stress: buildStress
}

/** 题型按 读 → 找 → 重音 轮流出，保证一组题三种都练到 */
const KIND_ORDER: PhonQuizKind[] = ['read', 'find', 'stress']

/**
 * 出 count 道题。
 * 某种题型临时凑不出来（词库太窄）就换下一种，最多试 count × 8 次，不会死循环。
 */
export function buildPhonQuiz(count = PHON_QUIZ_COUNT, rng: Rng = Math.random): PhonQuizQuestion[] {
  const pool = basePool()
  if (pool.length < MIN_PHON_QUIZ_WORDS) return []

  const out: PhonQuizQuestion[] = []
  const used = new Set<string>()
  let attempts = 0
  const maxAttempts = count * 8

  while (out.length < count && attempts < maxAttempts) {
    attempts += 1
    const kind = KIND_ORDER[out.length % KIND_ORDER.length]
    for (let tryTimes = 0; tryTimes < 6; tryTimes += 1) {
      const question = BUILDERS[kind](rng, used)
      if (!question) continue
      out.push(question)
      used.add(question.row[4])
      break
    }
  }

  return out
}
