/**
 * 错词本：答过「不认识」的词自动进本，答对一次（卡片或小测）自动移出。
 *
 * 数据不单独存一份：直接筛 memories 里 `l > 0`（连续遗忘次数）的条目，
 * 答「认识」时 l 清零，撤销、清空记录、导入备份之后错词本都会自动跟着变。
 * 排序按「忘得最多、最近忘的」优先，把最该回炉的词顶到最上面。
 */
import { computed } from 'vue'
import type { WordRow } from '@/utils/audio'
import { ALL_WORDS } from './useVocab'
import { memories, type WordMemory } from './useProgress'

export interface WrongEntry {
  row: WordRow
  mem: WordMemory
}

/** 错词本上限，超过就只显示最该复习的那部分 */
export const WRONG_CAP = 100

/** 一次「重练错词」最多带多少个 */
export const WRONG_SESSION_CAP = 50

/** 全部错词，按遗忘次数降序、最近忘的排前面 */
export function wrongEntries(): WrongEntry[] {
  const out: WrongEntry[] = []
  const mem = memories.value
  for (const row of ALL_WORDS) {
    const m = mem[row[4]]
    if (m && m.l > 0) out.push({ row, mem: m })
  }
  out.sort((a, b) => b.mem.l - a.mem.l || b.mem.t - a.mem.t)
  return out
}

/** 错词本里的词数（不受显示上限影响） */
export const wrongCount = computed(() => {
  let n = 0
  const mem = memories.value
  for (const row of ALL_WORDS) {
    const m = mem[row[4]]
    if (m && m.l > 0) n += 1
  }
  return n
})

/** 重练队列要用的文件名，按最该复习的顺序 */
export function wrongFiles(limit = WRONG_SESSION_CAP): string[] {
  return wrongEntries()
    .slice(0, limit)
    .map((e) => e.row[4])
}
