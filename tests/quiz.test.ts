import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Store = Record<string, unknown>

let store: Store

function stubUni() {
  vi.stubGlobal('uni', {
    getStorageSync: (key: string) => (key in store ? store[key] : ''),
    setStorageSync: (key: string, value: unknown) => {
      store[key] = value
    },
    removeStorageSync: (key: string) => {
      delete store[key]
    },
    showToast: vi.fn()
  })
}

beforeEach(() => {
  store = {}
  vi.resetModules()
  stubUni()
})

afterEach(async () => {
  // 把防抖中的进度立刻落盘，避免定时器跑到下一个用例污染存储
  const progress = await import('@/composables/useProgress')
  progress.flushProgress()
  vi.unstubAllGlobals()
})

/** 学 n 个词，再出题 */
async function learnWords(n: number) {
  const plan = await import('@/composables/usePlan')
  const progress = await import('@/composables/useProgress')
  const files = plan.dayBatch.value.files.slice(0, n)
  for (const file of files) progress.answer(file, 'good')
  return files
}

describe('小测出题', () => {
  it('学过的词不足 4 个时不出题', async () => {
    await learnWords(3)
    const quiz = await import('@/composables/useQuiz')

    expect(quiz.buildQuiz(10)).toEqual([])
  })

  it('出 10 道题，每题 4 个不重复的选项，且答案在选项里', async () => {
    await learnWords(20)
    const quiz = await import('@/composables/useQuiz')
    const questions = quiz.buildQuiz(10)

    expect(questions).toHaveLength(10)
    for (const q of questions) {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options).size).toBe(4)
      expect(q.options[q.answer]).toBe(quiz.glossOf(q.word))
      expect(q.options[q.answer].length).toBeGreaterThan(0)
    }
  })

  it('题目不重复，题型按参数生成', async () => {
    await learnWords(20)
    const quiz = await import('@/composables/useQuiz')

    const listen = quiz.buildQuiz(10, 'listen')
    expect(listen.every((q) => q.type === 'listen')).toBe(true)
    expect(new Set(listen.map((q) => q.word[4])).size).toBe(listen.length)

    const read = quiz.buildQuiz(10, 'read')
    expect(read.every((q) => q.type === 'read')).toBe(true)

    const mix = quiz.buildQuiz(10, 'mix')
    expect(mix.some((q) => q.type === 'listen')).toBe(true)
    expect(mix.some((q) => q.type === 'read')).toBe(true)
  })

  it('只从学过的词里出题', async () => {
    const learned = await learnWords(12)
    const quiz = await import('@/composables/useQuiz')
    const questions = quiz.buildQuiz(10)

    for (const q of questions) {
      expect(learned).toContain(q.word[4])
    }
  })
})

describe('听写拼写', () => {
  it('学过的词不足 1 个时不出题', async () => {
    const quiz = await import('@/composables/useQuiz')
    expect(quiz.buildDictation(10)).toEqual([])
  })

  it('学 1 个词就能出题，只从学过的词里抽', async () => {
    const learned = await learnWords(1)
    const quiz = await import('@/composables/useQuiz')

    const rows = quiz.buildDictation(10)
    expect(rows).toHaveLength(1)
    expect(rows[0][4]).toBe(learned[0])
  })

  it('题量不超过 count，且不重复', async () => {
    const learned = await learnWords(6)
    const quiz = await import('@/composables/useQuiz')

    const rows = quiz.buildDictation(10)
    expect(rows).toHaveLength(6)
    expect(new Set(rows.map((row) => row[4])).size).toBe(6)
    for (const row of rows) expect(learned).toContain(row[4])
    expect(quiz.buildDictation(2)).toHaveLength(2)
  })

  it('拼写判定忽略大小写与首尾空白，拼错即错', async () => {
    const { checkSpelling } = await import('@/composables/useQuiz')

    expect(checkSpelling('  Abandon ', 'abandon')).toBe(true)
    expect(checkSpelling('ice   cream', 'ice cream')).toBe(true)
    expect(checkSpelling('don’t', "don't")).toBe(true)
    expect(checkSpelling('abandoned', 'abandon')).toBe(false)
    expect(checkSpelling('', 'abandon')).toBe(false)
    expect(checkSpelling('abandn', 'abandon')).toBe(false)
  })
})
