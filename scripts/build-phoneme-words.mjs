#!/usr/bin/env node
/**
 * 生成音标例词索引：每个音素 → 词库里含这个音的词。
 *
 * 这是音标馆最关键的一格：例词不手写，全部从用户的词库里扫出来，
 * 所以点开 /θ/ 看到的都是他正在背的词，而不是课本上那几个固定例子。
 *
 * 排序规则：高频词 > 重点词 > 普通词；同档里短词优先（一眼能读完），再按字母序。
 * 输出 src/data/phonemeWords.ts，由 tests/phonetic.test.ts 校验和词库一致。
 *
 * 用法：node scripts/build-phoneme-words.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizePhon, PHONEME_LIST, tokenize } from './normalize-phon.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WORDS_PATH = path.join(ROOT, 'src/data/words.json')
const OUT_PATH = path.join(ROOT, 'src/data/phonemeWords.ts')
const MAX_WORDS = 6

const rows = JSON.parse(fs.readFileSync(WORDS_PATH, 'utf8'))

/** 音素 → 候选词条 */
const bucket = new Map(PHONEME_LIST.map((sym) => [sym, []]))

for (const row of rows) {
  const [word, phon, , tag, file] = row
  if (!phon) continue
  const { phonemes } = tokenize(normalizePhon(phon))
  for (const sym of new Set(phonemes)) {
    const list = bucket.get(sym)
    if (!list) continue // 裸 i / u 这类写法不在 48 音素里
    list.push({ word, file, tag, len: String(word).length })
  }
}

/** 高频优先，其次短词，最后字母序 */
function rank(a, b) {
  const weight = (t) => (t === 1 ? 0 : t === 2 ? 1 : 2)
  const wa = weight(a.tag)
  const wb = weight(b.tag)
  if (wa !== wb) return wa - wb
  if (a.len !== b.len) return a.len - b.len
  return a.word.localeCompare(b.word)
}

const words = {}
const hits = {}
for (const sym of PHONEME_LIST) {
  // 同形异义的词在词库里用 grant / grant_2 分开存音频，例词里只留一个
  const seen = new Set()
  const list = bucket
    .get(sym)
    .sort(rank)
    .filter((x) => {
      const key = String(x.word).replace(/_\d+$/, '').toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  hits[sym] = list.length
  words[sym] = list.slice(0, MAX_WORDS).map((x) => x.file)
}

const missing = PHONEME_LIST.filter((sym) => !words[sym].length)
if (missing.length) {
  console.warn(`[警告] 这些音素在词库里没有例词：${missing.join(' ')}`)
}

const lines = [
  '/**',
  ' * 自动生成，请勿手改：node scripts/build-phoneme-words.mjs',
  ' *',
  ` * 每个音素 → 词库里含这个音的词（存音频文件名，即 WordRow 的第 5 列），最多 ${MAX_WORDS} 个。`,
  ' * PHONEME_HITS 是该音在词库里的总词数，音标馆用来显示「含这个音的 N 个词」。',
  ' * 词库改动后重跑脚本即可，tests/phonetic.test.ts 会校验索引和词库是否同步。',
  ' */',
  '',
  'export const PHONEME_WORDS: Record<string, string[]> = {'
]
for (const sym of PHONEME_LIST) {
  lines.push(`  '${sym}': [${words[sym].map((f) => `'${f}'`).join(', ')}],`)
}
lines.push('}', '', 'export const PHONEME_HITS: Record<string, number> = {')
for (const sym of PHONEME_LIST) {
  lines.push(`  '${sym}': ${hits[sym]},`)
}
lines.push('}', '')

fs.writeFileSync(OUT_PATH, lines.join('\n'), 'utf8')

console.log(`已生成 src/data/phonemeWords.ts`)
PHONEME_LIST.forEach((sym) => {
  console.log(`  ${sym.padEnd(3)} ${String(hits[sym]).padStart(4)} 词  ${words[sym].slice(0, 4).join(', ')}`)
})
