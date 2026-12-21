import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SENTENCE_ITEMS, SENTENCE_TOTAL, sentenceById } from '@/data/sentences'
import { ALL_WORDS } from '@/composables/useVocab'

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
  // 把防抖里的记录落盘，避免定时器跨用例污染
  const sentence = await import('@/composables/useSentenceQuiz')
  const progress = await import('@/composables/useProgress')
  sentence.flushSentenceBook()
  progress.flushProgress()
  vi.unstubAllGlobals()
})

describe('句子认词题库', () => {
  const wordOf = new Map(ALL_WORDS.map((row) => [row[4], row[0]]))

  it('题目数量与导出的总数一致，id 不重复', () => {
    expect(SENTENCE_ITEMS).toHaveLength(SENTENCE_TOTAL)
    expect(new Set(SENTENCE_ITEMS.map((i) => i.id)).size).toBe(SENTENCE_TOTAL)
  })

  it('认词题都指向词库里真实存在的词，语法题不指向任何词', () => {
    for (const item of SENTENCE_ITEMS) {
      if (item.tag === 'grammar') {
        expect(item.file, `${item.id} 不该有 file`).toBeUndefined()
        continue
      }
      expect(item.file, `${item.id} 缺少 file`).toBeTruthy()
      expect(wordOf.has(item.file!), `${item.id} 的 ${item.file} 不在词库`).toBe(true)
    }
  })

  it('选项四个、互不重复，答案指向正确词形或词块', () => {
    for (const item of SENTENCE_ITEMS) {
      expect(item.options, item.id).toHaveLength(4)
      expect(new Set(item.options).size, item.id).toBe(4)
      expect(item.answer, item.id).toBeGreaterThanOrEqual(0)
      expect(item.answer, item.id).toBeLessThan(4)
      // 词块题填整段短语、语法题填语法形式，只有单词题才要求等于词库词形
      expect(item.options[item.answer], item.id).toBe(item.blank ?? wordOf.get(item.file!))
    }
  })

  it('词块题的 blank 是多词短语，且能对上锚点词', () => {
    const phrases = SENTENCE_ITEMS.filter((item) => item.tag === 'phrase')
    expect(phrases.length).toBeGreaterThan(0)

    for (const item of phrases) {
      expect(item.blank, item.id).toBeTruthy()
      expect(item.blank, item.id).toContain(' ')
      // 锚点词要出现在短语里，否则记忆盒记到的词和考的词块无关
      const word = wordOf.get(item.file!) ?? ''
      const stem = word.slice(0, Math.min(4, word.length)).toLowerCase()
      expect(item.blank!.toLowerCase(), `${item.id} 的 blank 里找不到 ${word}`).toContain(stem)
    }
  })

  it('题干有空格占位，译文与解析都不为空', () => {
    for (const item of SENTENCE_ITEMS) {
      expect(item.sentence.includes('___'), item.id).toBe(true)
      // 只有一处空格，切分才不会歧义
      expect(item.sentence.split('___'), item.id).toHaveLength(2)
      expect(item.translation.trim().length, item.id).toBeGreaterThan(0)
      expect(item.note.trim().length, item.id).toBeGreaterThan(0)
      expect(
        ['collocation', 'synonym', 'confusable', 'context', 'phrase', 'grammar'],
        item.id
      ).toContain(item.tag)
    }
  })

  it('题干占位符格式正确：两侧留空格、后面不紧跟标点', () => {
    for (const item of SENTENCE_ITEMS) {
      // 占位符两侧要么是空格、要么是句子两端，不能直接贴字母
      expect(/[A-Za-z]___|___[A-Za-z]/.test(item.sentence), item.id).toBe(false)
      // 填完的空是句子成分，后面不该再留空格（否则渲染成「word .」）
      expect(/___ [,.?!]/.test(item.sentence), item.id).toBe(false)
      expect(/ {2,}/.test(item.sentence), item.id).toBe(false)
    }
  })

  it('能按 id 找回题目', () => {
    expect(sentenceById('s01')?.file).toBe('adapt.mp3')
    expect(sentenceById('not-exist')).toBeUndefined()
  })
})

describe('句子认词出题', () => {
  it('一个新词没学也能出满一组题', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz()

    expect(questions).toHaveLength(quiz.SENTENCE_BATCH)
    expect(new Set(questions.map((q) => q.item.id)).size).toBe(questions.length)
  })

  it('打乱选项后仍能定位正确项，题干按空格切成两段', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(12)

    for (const q of questions) {
      expect(q.choices).toHaveLength(4)
      expect(new Set(q.choices).size).toBe(4)
      expect(q.choices[q.correctIndex]).toBe(q.item.options[q.item.answer])
      expect(q.head + '___' + q.tail).toBe(q.item.sentence)
      expect(q.head).not.toContain('___')
    }
  })

  it('优先出已学过的词', async () => {
    const progress = await import('@/composables/useProgress')
    const learned = SENTENCE_ITEMS.slice(0, 8).map((i) => i.file!)
    for (const file of learned) progress.answer(file, 'good')

    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(8)

    expect(questions).toHaveLength(8)
    for (const q of questions) expect(learned).toContain(q.item.file)
  })

  it('只练错题时，错题本为空就不出题', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    expect(quiz.buildSentenceQuiz(8, true)).toEqual([])
  })

  it('词块题不会被排到最后：一批题里就有词块', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(150)

    const phrases = questions.filter((q) => q.item.tag === 'phrase')
    expect(phrases.length).toBeGreaterThanOrEqual(20)
  })

  it('answerText 是空里真正要填的内容：词块填整段短语', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(SENTENCE_TOTAL)
    const wordOf = new Map(ALL_WORDS.map((row) => [row[4], row[0]]))

    for (const q of questions) {
      const expected = q.item.blank ?? wordOf.get(q.item.file!)
      expect(q.answerText, q.item.id).toBe(expected)
      // 回填之后应当是一句完整通顺的话，不能残留占位符
      const filled = q.head + q.answerText + q.tail
      expect(filled, q.item.id).not.toContain('___')
      expect(filled, q.item.id).toBe(q.item.sentence.replace('___', q.answerText))
    }
  })
})

describe('句子认词判分', () => {
  async function firstQuestion() {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(SENTENCE_TOTAL)
    const question = questions.find((q) => q.item.id === 's01')
    if (!question) throw new Error('没出到 s01')
    return { quiz, question }
  }

  it('答对不升记忆盒（四选一有猜对概率），并记入练对', async () => {
    const { quiz, question } = await firstQuestion()
    const progress = await import('@/composables/useProgress')

    expect(quiz.gradeSentence(question, question.correctIndex)).toBe(true)

    const memory = progress.memories.value[question.item.file!]
    expect(memory?.b).toBe(1)
    expect(memory?.l).toBe(0)
    expect(quiz.sentenceBook.value.right).toContain('s01')
    expect(quiz.sentenceBook.value.wrong).not.toContain('s01')
  })

  it('答错进错题本，词按「不认识」处理', async () => {
    const { quiz, question } = await firstQuestion()
    const progress = await import('@/composables/useProgress')
    const wrongIndex = (question.correctIndex + 1) % 4

    expect(quiz.gradeSentence(question, wrongIndex)).toBe(false)

    const memory = progress.memories.value[question.item.file!]
    expect(memory?.b).toBe(0)
    expect(memory?.l).toBe(1)
    expect(quiz.sentenceBook.value.wrong).toContain('s01')
    expect(quiz.sentenceBook.value.right).not.toContain('s01')
  })

  it('错题答对后从错题本移出，重练能命中这一题', async () => {
    const { quiz, question } = await firstQuestion()

    quiz.gradeSentence(question, (question.correctIndex + 2) % 4)
    const retry = quiz.buildSentenceQuiz(8, true)
    expect(retry.map((q) => q.item.id)).toContain('s01')

    quiz.gradeSentence(question, question.correctIndex)
    expect(quiz.sentenceBook.value.wrong).not.toContain('s01')
    expect(quiz.buildSentenceQuiz(8, true)).toEqual([])
  })

  it('记录坏了也能启动，旧题 id 会被过滤掉', async () => {
    store['cet4-sentence-v1'] = {
      version: 1,
      right: ['s01', 'gone-away'],
      wrong: ['s02', 42]
    }
    const quiz = await import('@/composables/useSentenceQuiz')

    expect(quiz.sentenceBook.value.right).toEqual(['s01'])
    expect(quiz.sentenceBook.value.wrong).toEqual(['s02'])
    expect(quiz.sentenceStats.value.wrong).toBe(1)
  })

  it('词块题答错，记到锚点词的记忆盒上', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const progress = await import('@/composables/useProgress')
    const question = quiz
      .buildSentenceQuiz(SENTENCE_TOTAL)
      .find((q) => q.item.id === 's151')
    expect(question).toBeTruthy()

    expect(quiz.gradeSentence(question!, (question!.correctIndex + 1) % 4)).toBe(false)

    const memory = progress.memories.value['account.mp3']
    expect(memory?.b).toBe(0)
    expect(memory?.l).toBe(1)
    expect(quiz.sentenceBook.value.wrong).toContain('s151')
  })
})

describe('语法结构模式', () => {
  it('语法题够一组，blank 与答案一致，选项都是语法形式', () => {
    const grammar = SENTENCE_ITEMS.filter((item) => item.tag === 'grammar')
    expect(grammar.length).toBeGreaterThanOrEqual(60)

    for (const item of grammar) {
      expect(item.blank, `${item.id} 缺少 blank`).toBeTruthy()
      expect(item.options[item.answer], item.id).toBe(item.blank)
    }
  })

  it('传入 onlyTag 时只出该模式的题', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(quiz.SENTENCE_BATCH, false, 'grammar')

    expect(questions).toHaveLength(quiz.SENTENCE_BATCH)
    for (const q of questions) expect(q.item.tag).toBe('grammar')
    // answerText 是语法形式，回填后句子完整
    for (const q of questions) {
      expect(q.answerText).toBe(q.item.blank)
      expect(q.head + q.answerText + q.tail).not.toContain('___')
    }
  })

  it('不传 onlyTag 时两种题混在一起出（认词题仍是多数）', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const questions = quiz.buildSentenceQuiz(SENTENCE_TOTAL)
    const grammar = questions.filter((q) => q.item.tag === 'grammar')

    expect(questions).toHaveLength(SENTENCE_TOTAL)
    expect(grammar.length).toBeGreaterThan(0)
    expect(grammar.length).toBeLessThan(questions.length / 2)
  })

  it('语法题答错只进错题本，不写记忆盒', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const progress = await import('@/composables/useProgress')
    const before = Object.keys(progress.memories.value).length
    const question = quiz
      .buildSentenceQuiz(quiz.SENTENCE_BATCH, false, 'grammar')
      .find((q) => !q.item.file)
    expect(question).toBeTruthy()

    expect(quiz.gradeSentence(question!, (question!.correctIndex + 1) % 4)).toBe(false)

    expect(quiz.sentenceBook.value.wrong).toContain(question!.item.id)
    expect(Object.keys(progress.memories.value)).toHaveLength(before)
  })

  it('两种模式的进度分开统计', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const grammar = SENTENCE_ITEMS.filter((item) => item.tag === 'grammar')
    const words = SENTENCE_ITEMS.filter((item) => item.tag !== 'grammar')

    expect(quiz.grammarStats.value.total).toBe(grammar.length)
    expect(quiz.sentenceStats.value.total).toBe(words.length)

    const question = quiz.buildSentenceQuiz(quiz.SENTENCE_BATCH, false, 'grammar')[0]
    quiz.gradeSentence(question, question.correctIndex)

    expect(quiz.grammarStats.value.right).toBe(1)
    expect(quiz.sentenceStats.value.right).toBe(0)
  })

  it('错题重练只重练当前模式的错题', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')
    const grammarQuestion = quiz.buildSentenceQuiz(quiz.SENTENCE_BATCH, false, 'grammar')[0]
    const wordQuestion = quiz
      .buildSentenceQuiz(quiz.SENTENCE_BATCH, false)
      .find((q) => q.item.tag !== 'grammar')
    expect(wordQuestion).toBeTruthy()

    quiz.gradeSentence(grammarQuestion, (grammarQuestion.correctIndex + 1) % 4)
    quiz.gradeSentence(wordQuestion!, (wordQuestion!.correctIndex + 1) % 4)

    const grammarWrong = quiz.buildSentenceQuiz(8, true, 'grammar')
    expect(grammarWrong.map((q) => q.item.id)).toContain(grammarQuestion.item.id)
    expect(grammarWrong.every((q) => q.item.tag === 'grammar')).toBe(true)

    const wordWrong = quiz.buildSentenceQuiz(8, true)
    expect(wordWrong.map((q) => q.item.id)).toContain(wordQuestion!.item.id)
    expect(wordWrong.map((q) => q.item.id)).not.toContain(grammarQuestion.item.id)
  })
})

describe('句子切分', () => {
  it('按 ___ 切成前后两段，没有占位时整句当前段', async () => {
    const quiz = await import('@/composables/useSentenceQuiz')

    expect(quiz.splitSentence('Water is ___ to life.')).toEqual({
      head: 'Water is ',
      tail: ' to life.'
    })
    expect(quiz.splitSentence('No blank here.')).toEqual({ head: 'No blank here.', tail: '' })
  })
})
