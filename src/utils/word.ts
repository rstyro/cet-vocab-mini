/**
 * 词条展示层的小工具。
 *
 * 词库是历史数据：释义把「词性 + 一堆义项」用空格连成一整串。
 * 源文件已做批量清洗（音标 IPA 化、词性格式统一），这里的修正保留为
 * 渲染侧兜底，防止后续补词再带进旧格式。
 */

/** 词性缩写，用于切分释义 */
const POS_RE = /\b(adj|adv|n|v|vt|vi|prep|conj|pron|num|art|abbr|int|aux)\.\s*/gi

/**
 * 把 `n.雪 下雪 似雪花的东西 vi.下雪` 拆成 ['n. 雪 下雪 似雪花的东西', 'vi. 下雪']。
 * 顺手修 `adj .酸的` 这种「词性后多一个空格」的脏数据。
 */
export function splitMeaning(mean: string): string[] {
  if (!mean) return []
  const fixed = mean.replace(/\s+\.\s*/g, '. ').trim()
  const marked = fixed.replace(POS_RE, (m) => `\n${m}`)
  return marked
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 音标兜底修正：`.ækəˈdemik` → `ˌækəˈdemik`，`ˈæbsəlu:t` → `ˈæbsəluːt` */
export function normalizePhon(phon: string): string {
  if (!phon) return ''
  return phon.replace(/:/g, 'ː').replace(/^\./, 'ˌ').replace(/\s\./g, ' ˌ').trim()
}

/** 秒 → `12 分 30 秒`，结算页用 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '不到 1 分钟'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  if (m <= 0) return `${s} 秒`
  return s ? `${m} 分 ${s} 秒` : `${m} 分钟`
}
