/**
 * 音标解析：把一串 IPA 切成音素，并算出音节数与重音位置。
 *
 * 出题（看音标选词、找不同音、数重音位）和「薄弱音提示」都要用到它，
 * 所以从 phonemes.ts 的 48 个符号直接生成切分表，不再维护第二份符号清单。
 *
 * 只做切分，不做规范化：词库音标已经由 scripts/normalize-phon.mjs 规范过，
 * 这里遇到不认识的字符会放进 bad 返回给调用方，而不是抛错。
 */
import { PHONEMES } from '@/data/phonemes'

/** 元音符号（单元音 + 双元音），音节数就数它们的个数 */
const VOWELS = new Set(PHONEMES.filter((p) => p.group !== 'cons').map((p) => p.sym))

/**
 * 词典承认但不属于 48 音素的两个写法：
 * `i` 是 happy 元音（city 的尾巴），`u` 是 /ju/ 簇里的短化长音（evaluate）。
 * 它们也算一个音节，否则音节数和重音位会算错。
 */
const EXTRA_VOWELS = new Set(['i', 'u'])

const STRESS_MARKS = new Set(['ˈ', 'ˌ'])

/** 切分用符号表，最长匹配优先（tʃ 不能切成 t + ʃ） */
const SYMBOLS = [...PHONEMES.map((p) => p.sym), ...EXTRA_VOWELS, ...STRESS_MARKS].sort(
  (a, b) => b.length - a.length
)

export interface PhonSplit {
  /** 按出现顺序切开的符号，含 ˈ ˌ */
  tokens: string[]
  /** 不认识的字符 */
  bad: string[]
}

/** 把音标串切成符号序列 */
export function splitPhon(phon: string): PhonSplit {
  const s = String(phon ?? '')
  const tokens: string[] = []
  const bad: string[] = []
  let i = 0
  while (i < s.length) {
    const hit = SYMBOLS.find((sym) => s.startsWith(sym, i))
    if (!hit) {
      bad.push(s[i])
      i += 1
      continue
    }
    tokens.push(hit)
    i += hit.length
  }
  return { tokens, bad }
}

/** 是不是元音符号 */
export function isVowelSym(sym: string): boolean {
  return VOWELS.has(sym) || EXTRA_VOWELS.has(sym)
}

/** 只取出音素（去掉重音标记），用于「这个词含哪些音」 */
export function phonemesOf(phon: string): string[] {
  return splitPhon(phon)
    .tokens.filter((t) => !STRESS_MARKS.has(t))
}

/** 是否含某个音素 */
export function hasPhoneme(phon: string, sym: string): boolean {
  return phonemesOf(phon).includes(sym)
}

export interface SyllableInfo {
  /** 音节数（按元音个数算） */
  syllables: number
  /** 主重音在第几个音节，从 1 开始；没有标 ˈ 或标错位置时为 null */
  stress: number | null
}

/**
 * 音节数与主重音位置。
 * 例：`ˈæbsəluːt` → 3 个音节、重音在第 1 个；`ˌækəˈdemɪk` → 4 个音节、重音在第 3 个。
 */
export function syllableInfo(phon: string): SyllableInfo {
  let syllables = 0
  let stress: number | null = null
  for (const token of splitPhon(phon).tokens) {
    if (token === 'ˈ') {
      if (stress === null) stress = syllables + 1
      continue
    }
    if (token === 'ˌ') continue
    if (isVowelSym(token)) syllables += 1
  }
  // 音标串末尾多一个 ˈ 之类的脏数据，按没有重音处理
  if (stress !== null && stress > syllables) stress = null
  return { syllables, stress }
}
