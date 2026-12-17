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

async function loadAnalytics() {
  return await import('@/utils/analytics')
}

beforeEach(() => {
  store = {}
  vi.resetModules()
  stubUni()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** 用本地时间构造一个「当天中午」的时间戳，避开时区与 DST 边界 */
function noon(daysAgo: number): number {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(12, 0, 0, 0)
  return d.getTime()
}

describe('本地学习统计', () => {
  it('作答按档位累计，新词单独计数', async () => {
    const { trackAnswer, statDays, dayKey } = await loadAnalytics()
    const now = noon(0)

    trackAnswer('good', 'new', now)
    trackAnswer('again', 'review', now)
    trackAnswer('hard', 'review', now)

    const day = statDays.value[dayKey(now)]
    expect(day.answered).toBe(3)
    expect(day.good).toBe(1)
    expect(day.again).toBe(1)
    expect(day.hard).toBe(1)
    expect(day.newWords).toBe(1)
  })

  it('小测结果记进当天的小测计数', async () => {
    const { trackQuiz, statDays, dayKey } = await loadAnalytics()
    const now = noon(0)
    trackQuiz({ total: 10, correct: 7, type: 0, seconds: 90 }, now)

    const day = statDays.value[dayKey(now)]
    expect(day.quiz).toBe(10)
    expect(day.quizRight).toBe(7)
  })

  it('落盘后下次启动能读回来', async () => {
    const { trackAnswer, flushStats } = await loadAnalytics()
    trackAnswer('good', 'new', noon(0))
    flushStats()

    expect(store['cet4-stat-v1']).toBeTruthy()
    const saved = store['cet4-stat-v1'] as { version: number; days: Record<string, unknown> }
    expect(saved.version).toBe(1)
    expect(Object.keys(saved.days).length).toBe(1)
  })
})

describe('连续打卡', () => {
  function day(answered: number) {
    return {
      answered,
      good: answered,
      hard: 0,
      again: 0,
      quiz: 0,
      quizRight: 0,
      newWords: 0,
      seconds: 0
    }
  }

  it('今天没学但昨天学了，连续天数不清零', async () => {
    const { calcStreak, dayKey } = await loadAnalytics()
    const days = {
      [dayKey(noon(1))]: day(20),
      [dayKey(noon(2))]: day(20)
    }
    expect(calcStreak(days, noon(0))).toBe(2)
  })

  it('中间断一天就从断点停住', async () => {
    const { calcStreak, dayKey } = await loadAnalytics()
    const days = {
      [dayKey(noon(0))]: day(20),
      [dayKey(noon(2))]: day(20),
      [dayKey(noon(3))]: day(20)
    }
    expect(calcStreak(days, noon(0))).toBe(1)
  })

  it('小测也算打卡，好几天没学就是 0', async () => {
    const { calcStreak, dayKey } = await loadAnalytics()
    const onlyQuiz = { ...day(0), quiz: 10, quizRight: 8 }
    expect(calcStreak({ [dayKey(noon(0))]: onlyQuiz }, noon(0))).toBe(1)
    expect(calcStreak({ [dayKey(noon(5))]: day(10) }, noon(0))).toBe(0)
  })
})

describe('最近七天', () => {
  it('返回 7 个点，有学习行为的那天点亮', async () => {
    const { recentDays, trackAnswer, dayKey } = await loadAnalytics()
    trackAnswer('good', 'new', noon(1))

    const week = recentDays(7, noon(0))
    expect(week.length).toBe(7)
    expect(week[6].key).toBe(dayKey(noon(0)))
    expect(week[5].active).toBe(true)
    expect(week[6].active).toBe(false)
  })
})
