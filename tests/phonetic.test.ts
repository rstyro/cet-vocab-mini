import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import words from '@/data/words.json'
import { PHONEMES, PHONEME_COUNT, phonemeOf } from '@/data/phonemes'
import { PHONEME_HITS, PHONEME_WORDS } from '@/data/phonemeWords'
import { normalizePhon, PHONEME_LIST, tokenize } from '../scripts/normalize-phon.mjs'

type Row = [string, string, string, number, string, number]
const ROWS = words as unknown as Row[]

/**
 * 音标里不该再出现的 ASCII 简化写法。
 * 注意不能把 iə / uə 一起禁掉：video 的 iəʊ、usual 的 ʒuə 里确实有这两个字母组合，
 * 它们是词典承认的写法。这两个字符组合由下面的「关键单词读音」逐词锁定。
 */
const LEGACY_PATTERNS = [/ei/, /ai/, /əu/, /au/, /ɔi/, /ɛ/, /ɚ/, /əː/, /:/]

/** 规范化最容易翻车的几个词，逐词钉住读音 */
const EXPECTED: Record<string, string> = {
  accelerate: 'ækˈseləreɪt',
  appreciate: 'əˈpriːʃieɪt',
  city: 'ˈsɪti',
  agency: 'ˈeɪdʒənsi',
  video: 'ˈvɪdiəʊ',
  radio: 'ˈreɪdiəʊ',
  usual: 'ˈjuːʒuəl',
  annual: 'ˈænjuəl',
  sure: 'ʃʊə',
  tour: 'tʊə',
  evaluate: 'ɪˈvæljueɪt',
  genuine: 'ˈdʒenjuɪn'
}

function createUniStorageMock(initial: Record<string, unknown> = {}) {
  const store = new Map(Object.entries(initial))
  return {
    getStorageSync: (key: string) => store.get(key) ?? '',
    setStorageSync: (key: string, value: unknown) => {
      store.set(key, value)
    },
    removeStorageSync: (key: string) => {
      store.delete(key)
    }
  }
}

describe('音标规范化', () => {
  it('把 ASCII 双元音写成标准 IPA', () => {
    expect(normalizePhon('ækˈseləreit')).toBe('ækˈseləreɪt')
    expect(normalizePhon('əˈkwaiz')).toBe('əˈkwaɪz')
    expect(normalizePhon('həum')).toBe('həʊm')
    expect(normalizePhon('əˈrauz')).toBe('əˈraʊz')
    expect(normalizePhon('əˈpɔint')).toBe('əˈpɔɪnt')
  })

  it('词尾 happy 元音保留 i，词中短元音改成 ɪ', () => {
    expect(normalizePhon('ˈsiti')).toBe('ˈsɪti')
    expect(normalizePhon('ˈeidʒənsi')).toBe('ˈeɪdʒənsi')
    expect(normalizePhon('ʃip')).toBe('ʃɪp')
  })

  it('i 后面紧跟元音时保持原样', () => {
    expect(normalizePhon('əˈpriːʃieit')).toBe('əˈpriːʃieɪt')
    expect(normalizePhon('aiˈdiə')).toBe('aɪˈdɪə')
  })

  it('豁免 iəʊ / juə / ʒuə，不并成 ɪə / ʊə', () => {
    expect(normalizePhon('ˈreidiəu')).toBe('ˈreɪdiəʊ')
    expect(normalizePhon('ˈvidiəu')).toBe('ˈvɪdiəʊ')
    expect(normalizePhon('ˈænjuəl')).toBe('ˈænjuəl')
    expect(normalizePhon('ˈjuːʒuəl')).toBe('ˈjuːʒuəl')
  })

  it('真 /ʊə/ 正常转换', () => {
    expect(normalizePhon('ʃuə')).toBe('ʃʊə')
    expect(normalizePhon('puə')).toBe('pʊə')
    expect(normalizePhon('tuə')).toBe('tʊə')
  })

  it('清掉多音标注、括号和多余符号', () => {
    expect(normalizePhon('əˈdʌlt, ˈædʌlt')).toBe('əˈdʌlt')
    expect(normalizePhon('ˈɑːdʌlt（美）')).toBe('ˈɑːdʌlt')
    expect(normalizePhon('ˌækəˈdemik')).toBe('ˌækəˈdemɪk')
    expect(normalizePhon('')).toBe('')
  })

  it('可以反复跑，结果不变', () => {
    ROWS.slice(0, 200).forEach((row) => {
      const once = normalizePhon(row[1])
      expect(normalizePhon(once)).toBe(once)
    })
  })
})

describe('词库音标数据', () => {
  it('除缩写 a.m 外每个词都有音标', () => {
    const empty = ROWS.filter((row) => !row[1])
    expect(empty.map((row) => row[0])).toEqual(['a.m'])
  })

  it('没有残留的 ASCII 简化写法', () => {
    const bad = ROWS.filter((row) => row[1] && LEGACY_PATTERNS.some((re) => re.test(row[1])))
    expect(bad.map((row) => `${row[0]} /${row[1]}/`)).toEqual([])
  })

  it('容易改错的词读音正确', () => {
    const actual = new Map(ROWS.map((row) => [row[0], row[1]]))
    Object.entries(EXPECTED).forEach(([word, phon]) => {
      expect(actual.get(word), word).toBe(phon)
    })
  })

  it('每个音标都只由合法 IPA 符号组成', () => {
    const bad: string[] = []
    ROWS.forEach((row) => {
      if (!row[1]) return
      const { bad: extra } = tokenize(row[1])
      if (extra.length) bad.push(`${row[0]} /${row[1]}/ 含 ${extra.join('')}`)
    })
    expect(bad).toEqual([])
  })
})

describe('音标元数据', () => {
  it('48 个音素齐全，分组数量对得上教材', () => {
    expect(PHONEME_COUNT).toBe(48)
    expect(PHONEMES.filter((p) => p.group === 'mono')).toHaveLength(12)
    expect(PHONEMES.filter((p) => p.group === 'diph')).toHaveLength(8)
    expect(PHONEMES.filter((p) => p.group === 'cons')).toHaveLength(28)
  })

  it('符号不重复，且和索引脚本的音素表一致', () => {
    const syms = PHONEMES.map((p) => p.sym)
    expect(new Set(syms).size).toBe(48)
    expect([...syms].sort()).toEqual([...PHONEME_LIST].sort())
  })

  it('每条都有中文近似和口型说明', () => {
    PHONEMES.forEach((p) => {
      expect(p.chinese.length).toBeGreaterThan(0)
      expect(p.mouth.length).toBeGreaterThan(0)
    })
  })

  it('中文谐音是宫格用的短标签，必须是能读出声的字', () => {
    PHONEMES.forEach((p) => {
      expect(p.chinese.length, `${p.sym} 的中文谐音太长`).toBeLessThanOrEqual(8)
      expect(p.chinese.startsWith('（'), `${p.sym} 别只用括号描述`).toBe(false)
      expect(/[\u4e00-\u9fa5]/.test(p.chinese), `${p.sym} 要给一个汉字谐音`).toBe(true)
      expect(/[。；、]/.test(p.chinese), `${p.sym} 中文谐音里不要带句读`).toBe(false)
    })
  })

  it('半元音和中文没有的音，不能借用带元音的字', () => {
    // /w/ 写成「哇」会被读成 w-a，/j/ 写成「耶」会被读成 j-e
    expect(phonemeOf('w')?.chinese).toBe('乌（开头）')
    expect(phonemeOf('j')?.chinese).toBe('衣（开头）')
    // 中文没有 v，谐音只能借 f 的「夫」，靠括号说明咬唇和浊
    expect(phonemeOf('v')?.chinese).toBe('夫（咬唇，浊）')
    // 中文 z 是 ts，用「兹」会把浊擦音读成塞擦音
    expect(phonemeOf('z')?.chinese).toBe('丝（浊）')
    // θ / ð 共用「丝」的参照，靠括号区分咬舌和清浊
    expect(phonemeOf('θ')?.chinese).toBe('丝（咬舌，清）')
    expect(phonemeOf('ð')?.chinese).toBe('丝（咬舌，浊）')
    // r 借「日」的舌位，但要求不摩擦
    expect(phonemeOf('r')?.chinese).toBe('日（卷舌，轻）')
    // tr/dr 不是中文的卷舌音，只是 t/d 与 r 连发
    expect(phonemeOf('tr')?.chinese).toBe('t+r 连发')
    expect(phonemeOf('dr')?.chinese).toBe('d+r 连发')
  })

  it('清浊配对指向的符号真实存在', () => {
    PHONEMES.forEach((p) => {
      if (!p.pair) return
      const mate = phonemeOf(p.pair)
      expect(mate, `${p.sym} 的配对 ${p.pair}`).toBeTruthy()
      expect(mate?.pair).toBe(p.sym)
    })
  })
})

describe('音标例词索引', () => {
  it('每个音素都有例词，且例词确实含这个音', () => {
    const fileToPhon = new Map(ROWS.map((row) => [row[4], row[1]]))
    PHONEME_LIST.forEach((sym) => {
      const files = PHONEME_WORDS[sym] ?? []
      expect(files.length, `${sym} 没有例词`).toBeGreaterThan(0)
      files.forEach((file) => {
        const phon = fileToPhon.get(file)
        expect(phon, `${sym} 的例词 ${file} 不在词库里`).toBeTruthy()
        expect(tokenize(normalizePhon(phon ?? '')).phonemes).toContain(sym)
      })
    })
  })

  it('例词不超过 6 个，且没有重复的词形', () => {
    PHONEME_LIST.forEach((sym) => {
      const files = PHONEME_WORDS[sym] ?? []
      expect(files.length).toBeLessThanOrEqual(6)
      expect(new Set(files).size).toBe(files.length)
    })
  })

  it('统计出来的词数大于 0，且不少于展示的例词数', () => {
    PHONEME_LIST.forEach((sym) => {
      expect(PHONEME_HITS[sym], sym).toBeGreaterThan(0)
      expect(PHONEME_HITS[sym]).toBeGreaterThanOrEqual((PHONEME_WORDS[sym] ?? []).length)
    })
  })
})

describe('音标学习状态', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('标记与取消标记都写进 cet4-phonetic-v1', async () => {
    const uni = createUniStorageMock()
    vi.stubGlobal('uni', uni)
    const mod = await import('@/composables/usePhonetic')

    expect(mod.isLearned('æ')).toBe(false)
    mod.markLearned('æ')
    expect(mod.isLearned('æ')).toBe(true)
    mod.flushPhonetic()
    const saved = uni.getStorageSync('cet4-phonetic-v1') as { version: number; done: object }
    expect(saved.version).toBe(1)
    expect(Object.keys(saved.done)).toEqual(['æ'])

    mod.markLearned('æ', false)
    expect(mod.isLearned('æ')).toBe(false)
  })

  it('存储损坏时按没学过处理，不抛错', async () => {
    vi.stubGlobal(
      'uni',
      createUniStorageMock({ 'cet4-phonetic-v1': { version: 99, done: '坏数据' } })
    )
    const mod = await import('@/composables/usePhonetic')
    expect(mod.learnedCount.value).toBe(0)
  })

  it('能读回上次的进度', async () => {
    vi.stubGlobal(
      'uni',
      createUniStorageMock({
        'cet4-phonetic-v1': { version: 1, updatedAt: 1, done: { 'θ': { t: 1 }, 'ð': { t: 2 } } }
      })
    )
    const mod = await import('@/composables/usePhonetic')
    expect(mod.learnedCount.value).toBe(2)
    expect(mod.isLearned('θ')).toBe(true)
  })

  it('清空后存储键被删掉', async () => {
    const uni = createUniStorageMock()
    vi.stubGlobal('uni', uni)
    const mod = await import('@/composables/usePhonetic')
    mod.markLearned('ʃ')
    mod.flushPhonetic()
    mod.resetPhonetic()
    expect(mod.isLearned('ʃ')).toBe(false)
    expect(uni.getStorageSync('cet4-phonetic-v1')).toBe('')
  })

  it('例词能换回完整词条，可以直接交给播放器', async () => {
    vi.stubGlobal('uni', createUniStorageMock())
    const mod = await import('@/composables/usePhonetic')
    const rows = mod.wordsOf('θ')
    expect(rows.length).toBeGreaterThan(0)
    const row = rows[0]
    expect(row).toHaveLength(6)
    expect(typeof row[0]).toBe('string')
    expect(typeof row[5]).toBe('number')
  })
})

describe('薄弱音反哺', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('答错累加次数，落盘到 weak 字段', async () => {
    const uni = createUniStorageMock()
    vi.stubGlobal('uni', uni)
    const mod = await import('@/composables/usePhonetic')

    expect(mod.weakOf('θ')).toBe(0)
    mod.recordWeak('θ')
    mod.recordWeak('θ')
    mod.recordWeak('ð')
    expect(mod.weakOf('θ')).toBe(2)
    mod.flushPhonetic()

    const saved = uni.getStorageSync('cet4-phonetic-v1') as { weak: Record<string, number> }
    expect(saved.weak).toEqual({ 'θ': 2, 'ð': 1 })
  })

  it('weakTop 按次数倒序，最多三个，带口型文案', async () => {
    vi.stubGlobal('uni', createUniStorageMock())
    const mod = await import('@/composables/usePhonetic')
    mod.recordWeak('æ')
    mod.recordWeak('θ')
    mod.recordWeak('θ')
    mod.recordWeak('ʃ')
    mod.recordWeak('ʃ')
    mod.recordWeak('ʃ')

    expect(mod.weakTop.value.map((w) => w.sym)).toEqual(['ʃ', 'θ', 'æ'])
    expect(mod.weakTop.value[0].mouth.length).toBeGreaterThan(0)
  })

  it('没练错过时不提示；练错后按词里的弱音给口型', async () => {
    vi.stubGlobal('uni', createUniStorageMock())
    const mod = await import('@/composables/usePhonetic')

    expect(mod.weakHint('θɪk')).toBeNull()

    mod.recordWeak('θ')
    expect(mod.weakHint('θɪk')).toEqual({
      sym: 'θ',
      mouth: phonemeOf('θ')?.mouth
    })
    // 不含弱音的词不打扰
    expect(mod.weakHint('kæt')).toBeNull()
  })

  it('一个词踩了几个弱音时，只提示错得最多的那个', async () => {
    vi.stubGlobal('uni', createUniStorageMock())
    const mod = await import('@/composables/usePhonetic')
    mod.recordWeak('θ')
    mod.recordWeak('ɪ')
    mod.recordWeak('ɪ')

    expect(mod.weakHint('θɪk')?.sym).toBe('ɪ')
  })

  it('清空学习记录时弱音一起清掉', async () => {
    vi.stubGlobal('uni', createUniStorageMock())
    const mod = await import('@/composables/usePhonetic')
    mod.markLearned('θ')
    mod.recordWeak('θ')
    mod.flushPhonetic()
    mod.resetPhonetic()
    expect(mod.weakOf('θ')).toBe(0)
    expect(mod.weakTop.value).toEqual([])
  })
})

describe('音标馆的试听入口', () => {
  it('每个音素的首个例词都有音频，详情页的「听 xxx」才响得出来', () => {
    // 音标本身不配音（合成单音会带偏），所以「听」只能听例词：
    // 只要某个音素在 4450 词里一条都没有，它的详情页就没有任何可听的入口。
    const byFile = new Map(ROWS.map((row) => [row[4], row]))
    PHONEMES.forEach((p) => {
      const first = (PHONEME_WORDS[p.sym] ?? [])[0]
      expect(first, `${p.sym} 没有例词，详情页就没有试听入口`).toBeTruthy()
      const row = byFile.get(first)
      expect(row, `${p.sym} 的首个例词 ${first} 不在词库`).toBeTruthy()
      const file = join(process.cwd(), 'src', `audio-${row?.[5]}`, 'static', 'audio', first)
      expect(existsSync(file), `${p.sym} 的试听词 ${first} 没有音频文件`).toBe(true)
    })
  })
})
