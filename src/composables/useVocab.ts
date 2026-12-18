/**
 * 词库数据层：全量词表 + 计划范围（scope）。
 *
 * words.json 每条是固定顺序的数组，字段含义见 utils/audio.ts 的 WordRow。
 * 这里不再预先把词切成「第 N 天」，因为学习模式（长线 / 冲刺 / 自定义）
 * 会改变词单范围和每日词量，分组交给 usePlan 在运行时算。
 */
import words from '@/data/words.json'
import type { WordRow } from '@/utils/audio'

export const ALL_WORDS = words as unknown as WordRow[]

/** 冲刺词单：高频（tag=1）+ 重点（tag=2），共 579 条 */
export const KEY_WORDS: WordRow[] = ALL_WORDS.filter((r) => r[3] >= 1)

/** 总词数 */
export const TOTAL_WORDS = ALL_WORDS.length

/** 冲刺词单词数 */
export const KEY_WORD_COUNT = KEY_WORDS.length

/** 计划范围：全量 or 只学高频重点 */
export type ScopeKey = 'all' | 'key'

/** 取某个范围内的词（顺序即词库顺序，高频词本来就排在前面） */
export function scopeWords(scope: ScopeKey): WordRow[] {
  return scope === 'key' ? KEY_WORDS : ALL_WORDS
}

/**
 * 词条标签文案。
 * tag=2 原本写作「必考」，属于效果承诺类表述，统一改成「重点」。
 */
export function tagText(tag: number): string {
  if (tag === 1) return '高频'
  if (tag === 2) return '重点'
  return ''
}

/** 词条唯一键用音频文件名，同形异义已用 _2 后缀区分 */
export function fileOf(row: WordRow): string {
  return row[4]
}

let pkgIndex: Map<string, number> | null = null

/** 音频文件名 → 所在的 audio-N 分包序号（首页预热分包用，首次调用建索引） */
export function pkgOf(file: string): number {
  if (!pkgIndex) {
    pkgIndex = new Map()
    for (const row of ALL_WORDS) pkgIndex.set(row[4], row[5])
  }
  return pkgIndex.get(file) ?? 0
}

/**
 * 搜词：支持英文单词（前缀优先）和中文释义。
 * 前缀命中 > 词中包含 > 释义包含，同类里保持词库顺序；空查询返回空。
 */
export function searchWords(query: string, limit = 20): WordRow[] {
  const raw = query.trim()
  if (!raw) return []
  const q = raw.toLowerCase()
  const prefix: WordRow[] = []
  const part: WordRow[] = []
  const meaning: WordRow[] = []
  for (const row of ALL_WORDS) {
    const word = row[0].toLowerCase()
    if (word === q) prefix.unshift(row)
    else if (word.startsWith(q)) prefix.push(row)
    else if (word.includes(q)) part.push(row)
    else if (row[2].includes(raw)) meaning.push(row)
  }
  return [...prefix, ...part, ...meaning].slice(0, limit)
}
