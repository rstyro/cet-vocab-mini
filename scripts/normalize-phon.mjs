#!/usr/bin/env node
/**
 * 词库音标规范化：把 src/data/words.json 第二列的 ASCII 简化写法统一成 DJ 英式 IPA。
 *
 * 为什么需要这一步：
 * 老词库的音标是「能打字就行」的简化版，双元音全用 ASCII 拼（ei / ai / əu / au / ɔi / iə），
 * 短元音 i、u、ɔ 又和长音共用字母，导出一个 /ɪ/ 都数不出几个。直接拿它做「按音标筛词」
 * 或音标高亮会全线出错，所以先机械地规范一遍，再让功能建在上面。
 *
 * 替换顺序有坑，不能随意调：
 *   1. 先并双元音（iə→ɪə 等），否则后一步的裸 i→ɪ 会把双元音拆坏；
 *   2. 再临时保护词尾的 i（city、agency 的 happy 元音，词典里本来就写 i，不是 ɪ）；
 *   3. 最后才做裸 i/u/ɔ → ɪ/ʊ/ɒ 的单字符替换，收尾恢复词尾 i。
 * 长音靠 (?!ː) 负向断言保护，ɔɪ 靠 (?!ː|ɪ) 保护。
 *
 * 用法：
 *   node scripts/normalize-phon.mjs           # 只报告，不写盘
 *   node scripts/normalize-phon.mjs --write   # 写回 words.json
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const WORDS_PATH = path.join(ROOT, 'src/data/words.json')
const WRITE = process.argv.includes('--write')

/** 词尾 happy 元音的临时占位符，处理完立刻还原 */
const FINAL_I = '\u0001'
/**
 * 三个需要豁免的连读，避免被双元音规则吃掉。
 * 都只影响十来条词，但改错了很刺眼，所以单独保护：
 *   iəu → iəʊ  video /ˈvɪdiəʊ/、radio /ˈreɪdiəʊ/（i 是 happy 元音 + əʊ，不是 ɪə）
 *   juə → juə  annual /ˈænjuəl/、individual（/ju/ 里的 u 不是 /ʊ/，共 35 条）
 *   ʒuə → ʒuə  usual /ˈjuːʒuəl/、unusual（共 6 条）
 * 剩下 sure /ʃʊə/、poor /pʊə/、tour /tʊə/ 这类真 /ʊə/ 才走正常转换。
 * 已知小偏差：ʃuə 无法按规则区分（surely /ˈʃʊəli/ 与 actually /ˈæktʃuəli/ 同形），
 * 统一按 /ʃʊə/ 处理，受影响的 -ual 词约 5 条。
 */
const PH_IEU = '\u0002'
const PH_JUE = '\u0003'
const PH_ZUE = '\u0004'

/** 合法 IPA 符号（最长匹配用，长的排前面，否则 tʃ 会被切成 t + ʃ） */
const SYMBOLS = [
  'tʃ', 'dʒ', 'tr', 'dr', 'ts', 'dz',
  'iː', 'uː', 'ɑː', 'ɔː', 'ɜː',
  'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'əʊ', 'ɪə', 'eə', 'ʊə',
  'ɪ', 'ʊ', 'ə', 'ʌ', 'æ', 'e', 'ɒ', 'ɑ', 'i', 'ɔ', 'ɜ',
  'p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 's', 'z', 'θ', 'ð', 'ʃ', 'ʒ',
  'm', 'n', 'ŋ', 'h', 'l', 'r', 'j', 'w',
  // 裸 i / u 是词典承认的写法，不算脏数据，也不算 48 音素：
  //   i = happy 元音（city /ˈsɪti/ 的尾巴），u = /ju/ 簇里的短化长音（evaluate /ɪˈvæljueɪt/）
  'i', 'u',
  'ˈ', 'ˌ'
].sort((a, b) => b.length - a.length)

/** 需要做覆盖统计的 48 个音素 */
export const PHONEME_LIST = [
  'iː', 'ɪ', 'e', 'æ', 'ɑː', 'ʌ', 'ɔː', 'ɒ', 'uː', 'ʊ', 'ɜː', 'ə',
  'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'əʊ', 'ɪə', 'eə', 'ʊə',
  'p', 'b', 't', 'd', 'k', 'g', 'f', 'v', 's', 'z', 'θ', 'ð', 'ʃ', 'ʒ',
  'tʃ', 'dʒ', 'tr', 'dr', 'ts', 'dz', 'm', 'n', 'ŋ', 'h', 'l', 'r', 'j', 'w'
]

/**
 * 单个音标串的规范化。
 * 返回空串表示这个串没有可用的音标信息（调用方保留原值）。
 */
export function normalizePhon(raw) {
  const original = String(raw ?? '').trim()
  if (!original) return ''

  let s = original.replace(/:/g, 'ː')
  // 去掉「(美)」这类补充说明，多音标注只留第一个
  s = s.replace(/[（(][^）)]*[）)]/g, '')
  s = (s.split(/[,，;；/]/)[0] ?? s).trim()
  // 标点、连字符、空格都不属于音标
  s = s.replace(/[\s·\-—–。、]/g, '')
  // 老数据用前导 "." 表示次重音
  s = s.replace(/^\.+/, 'ˌ')
  s = s.replace(/\./g, '')

  // 兼容写法 → 标准字形
  s = s
    .replace(/ɛ/g, 'e')
    .replace(/ɚ/g, 'ə')
    .replace(/ɝ/g, 'ɜː')
    .replace(/əː/g, 'ɜː')
    .replace(/ɡ/g, 'g')

  // 1. 先豁免三个连读，避免下面被双元音规则吃掉
  //    （同时认 iəu 和已经规范过的 iəʊ，保证脚本可以反复跑而结果不变）
  s = s
    .replace(/iə[uʊ]/g, PH_IEU)
    .replace(/juə/g, PH_JUE)
    .replace(/ʒuə/g, PH_ZUE)

  // 2. 双元音：必须先于单字符替换
  s = s
    .replace(/ɔi/g, 'ɔɪ')
    .replace(/əu/g, 'əʊ')
    .replace(/ei/g, 'eɪ')
    .replace(/ai/g, 'aɪ')
    .replace(/au/g, 'aʊ')
    .replace(/iə/g, 'ɪə')
    .replace(/uə/g, 'ʊə')

  // 3. 词尾 happy 元音 i（city / agency）先保护起来
  if (s.endsWith('i')) s = s.slice(0, -1) + FINAL_I

  // 4. 裸短元音 → 标准字形。
  //    长音靠 (?!ː) 保护；i 后面紧跟元音时保留原样（appreciate /əˈpriːʃieɪt/ 里的 i 是 happy 元音，
  //    改成 ɪ 就错了）；ɔɪ 靠 (?!ː|ɪ) 保护。
  s = s
    .replace(/i(?![ːəeaɪʊɔiu])/g, 'ɪ')
    .replace(/u(?![ːəeaɪʊɔiu])/g, 'ʊ')
    .replace(/ɔ(?!ː|ɪ)/g, 'ɒ')
    .replace(/ɑ(?!ː)/g, 'ɑː')
    .replace(/ɜ(?!ː)/g, 'ɜː')

  // 5. 还原占位符与词尾 i，合并重复的长音符
  s = s
    .replace(new RegExp(PH_IEU, 'g'), 'iəʊ')
    .replace(new RegExp(PH_JUE, 'g'), 'juə')
    .replace(new RegExp(PH_ZUE, 'g'), 'ʒuə')
    .replace(new RegExp(FINAL_I, 'g'), 'i')
    .replace(/ː{2,}/g, 'ː')

  return s || original
}

/** 把音标串切成音素序列（最长匹配），返回 [符号, 非法字符] */
export function tokenize(phon) {
  const out = []
  const bad = []
  let i = 0
  while (i < phon.length) {
    const hit = SYMBOLS.find((sym) => phon.startsWith(sym, i))
    if (!hit) {
      bad.push(phon[i])
      i += 1
      continue
    }
    // ˈ ˌ 只是重音标记，不算音素
    if (hit !== 'ˈ' && hit !== 'ˌ') out.push(hit)
    i += hit.length
  }
  return { phonemes: out, bad }
}

function main() {
  const raw = fs.readFileSync(WORDS_PATH, 'utf8')
  const rows = JSON.parse(raw)
  const changed = []
  const badChars = new Map()
  const coverage = new Map(PHONEME_LIST.map((s) => [s, 0]))

  for (const row of rows) {
    const before = String(row[1] ?? '')
    const after = normalizePhon(before)
    if (after && after !== before) {
      row[1] = after
      changed.push([row[0], before, after])
    }
    const { phonemes, bad } = tokenize(row[1] ?? '')
    bad.forEach((c) => badChars.set(c, (badChars.get(c) ?? 0) + 1))
    for (const p of phonemes) {
      if (coverage.has(p)) coverage.set(p, coverage.get(p) + 1)
    }
  }

  console.log(`词条总数 ${rows.length}，改写 ${changed.length} 条\n`)
  console.log('前 30 条对照（原 → 新）：')
  changed.slice(0, 30).forEach(([word, before, after]) => {
    console.log(`  ${word.padEnd(16)} /${before}/  →  /${after}/`)
  })

  // 再随机抽 20 条，避免只看到按字母序排在前面的 a 开头的词
  const pool = changed.slice(600)
  const rand = []
  if (pool.length) {
    for (let i = 0; i < 20; i += 1) rand.push(pool[Math.floor(Math.random() * pool.length)])
  }
  if (rand.length) {
    console.log('\n随机抽样 20 条：')
    rand.forEach(([word, before, after]) => {
      console.log(`  ${word.padEnd(16)} /${before}/  →  /${after}/`)
    })
  }

  const leftovers = [...badChars.entries()].sort((a, b) => b[1] - a[1])
  console.log('\n规范化后仍未识别的字符：')
  console.log(leftovers.length ? leftovers.map(([c, n]) => `${c}:${n}`).join('  ') : '  无')

  const missing = PHONEME_LIST.filter((s) => coverage.get(s) === 0)
  console.log(`\n零覆盖音素（${missing.length}）： ${missing.join(' ') || '无'}`)
  const thin = PHONEME_LIST.filter((s) => {
    const n = coverage.get(s) ?? 0
    return n > 0 && n < 5
  })
  console.log(`样例不足 5 个的音素（${thin.length}）：`)
  thin.forEach((s) => console.log(`  ${s}  ${coverage.get(s)}`))

  if (WRITE) {
    // 只替换每个词条的第二个字符串（音标），保留原有排版，
    // 否则 JSON.stringify 会把整个 1.1 万行文件重排一遍，diff 没法看。
    let idx = 0
    const next = raw.replace(/(\[\s*"[^"]*",\s*")[^"]*("\s*,)/g, (_all, head, tail) => {
      const row = rows[idx]
      idx += 1
      return `${head}${row ? String(row[1] ?? '') : ''}${tail}`
    })
    if (idx !== rows.length) {
      throw new Error(`替换数量 ${idx} 与词条数 ${rows.length} 不一致，已中止写盘`)
    }
    JSON.parse(next) // 写盘前先确认仍是合法 JSON
    fs.writeFileSync(WORDS_PATH, next, 'utf8')
    console.log(`\n已写回 src/data/words.json（替换 ${idx} 条音标）`)
  } else {
    console.log('\n（未写盘，确认后再加 --write）')
  }
}

// 作为脚本直接执行时才跑 main，被测试 import 时只导出函数
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
