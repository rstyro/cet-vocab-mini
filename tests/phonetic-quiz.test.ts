import { beforeEach, describe, expect, it } from 'vitest'
import { hasPhoneme, phonemesOf, splitPhon, syllableInfo } from '@/utils/ipa'
import { buildPhonQuiz, MIN_PHON_QUIZ_WORDS } from '@/composables/usePhoneticQuiz'
import { ALL_WORDS } from '@/composables/useVocab'

/** 固定种子的随机数，保证同一份种子出同一组题（不依赖 Math.random） */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('音标切分与音节', () => {
  it('最长匹配，不把 tʃ 切成 t + ʃ', () => {
    expect(splitPhon('tʃeɪn').tokens).toEqual(['tʃ', 'eɪ', 'n'])
    expect(splitPhon('dʒʌdʒ').tokens).toEqual(['dʒ', 'ʌ', 'dʒ'])
  })

  it('重音标记留在 tokens 里，但不算音素', () => {
    const { tokens } = splitPhon('ˌækəˈdemɪk')
    expect(tokens).toContain('ˈ')
    expect(phonemesOf('ˌækəˈdemɪk')).not.toContain('ˈ')
  })

  it('遇到不认识的字符放进 bad，不抛错', () => {
    expect(splitPhon('æ?b').bad).toEqual(['?'])
  })

  it('音节数与主重音位置', () => {
    expect(syllableInfo('ˈæbsəluːt')).toEqual({ syllables: 3, stress: 1 })
    expect(syllableInfo('ˌækəˈdemɪk')).toEqual({ syllables: 4, stress: 3 })
    expect(syllableInfo('kæt')).toEqual({ syllables: 1, stress: null })
    expect(syllableInfo('ˈsɪti')).toEqual({ syllables: 2, stress: 1 })
  })

  it('happy 元音 i 和 ju 里的 u 也算一个音节', () => {
    expect(syllableInfo('ˈsɪti').syllables).toBe(2)
    expect(syllableInfo('ɪˈvæljueɪt').syllables).toBe(4)
  })
})

describe('拼读闯关出题', () => {
  let quiz: ReturnType<typeof buildPhonQuiz>

  beforeEach(() => {
    quiz = buildPhonQuiz(10, seeded(20261221))
  })

  it('词库够词时出满 10 道', () => {
    expect(ALL_WORDS.length).toBeGreaterThan(MIN_PHON_QUIZ_WORDS)
    expect(quiz).toHaveLength(10)
  })

  it('三种题型轮流出，都练到', () => {
    const kinds = quiz.map((q) => q.kind)
    expect(kinds).toEqual(['read', 'find', 'stress', 'read', 'find', 'stress', 'read', 'find', 'stress', 'read'])
  })

  it('每道题只有一个正确答案', () => {
    for (const q of quiz) {
      expect(q.options.filter((o) => o.right)).toHaveLength(1)
    }
  })

  it('选项不重复、不出同一个词', () => {
    for (const q of quiz) {
      const labels = q.options.map((o) => o.label)
      expect(new Set(labels).size).toBe(labels.length)
    }
  })

  it('看音标选词：题干就是答案词的音标，其余选项读音不同', () => {
    for (const q of quiz.filter((item) => item.kind === 'read')) {
      const right = q.options.find((o) => o.right)
      expect(q.prompt).toBe(`/${q.row[1]}/`)
      expect(right?.row?.[0]).toBe(q.row[0])
      for (const opt of q.options.filter((o) => !o.right)) {
        expect(opt.row?.[1]).not.toBe(q.row[1])
      }
    }
  })

  it('找不同音：答案词含目标音，干扰词都不含', () => {
    for (const q of quiz.filter((item) => item.kind === 'find')) {
      expect(q.target).toBeTruthy()
      const target = q.target as string
      expect(hasPhoneme(q.row[1], target)).toBe(true)
      for (const opt of q.options.filter((o) => !o.right)) {
        expect(hasPhoneme(opt.row?.[1] ?? '', target)).toBe(false)
      }
    }
  })

  it('数重音位：选项个数等于音节数，正确项对应主重音', () => {
    for (const q of quiz.filter((item) => item.kind === 'stress')) {
      const { syllables, stress } = syllableInfo(q.row[1])
      expect(q.options).toHaveLength(syllables)
      const right = q.options.find((o) => o.right)
      expect(right?.label).toBe(`第 ${stress} 个音节`)
      expect(q.target).toBeUndefined()
    }
  })

  it('一组题里不重复考同一个词', () => {
    const files = quiz.map((q) => q.row[4])
    expect(new Set(files).size).toBe(files.length)
  })

  it('同一种子出同一组题', () => {
    const again = buildPhonQuiz(10, seeded(20261221))
    expect(again.map((q) => q.prompt)).toEqual(quiz.map((q) => q.prompt))
  })

  it('不同种子出不同的题', () => {
    const other = buildPhonQuiz(10, seeded(7))
    expect(other.map((q) => q.row[4])).not.toEqual(quiz.map((q) => q.row[4]))
  })

  it('要 3 道就只出 3 道', () => {
    expect(buildPhonQuiz(3, seeded(1))).toHaveLength(3)
  })

  it('题数可以为 0 时不报错', () => {
    expect(buildPhonQuiz(0, seeded(1))).toEqual([])
  })
})
