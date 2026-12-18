import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

async function loadPlan() {
  return await import('@/composables/usePlan')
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

describe('学习计划', () => {
  it('默认长线模式，重点词前置，今日批次按同日种子稳定打散', async () => {
    const plan = await loadPlan()
    const byFile = new Map(ALL_WORDS.map((r) => [r[4], r]))

    expect(plan.planSetting.value).toEqual({
      mode: 'long',
      dailyNew: 60,
      examDate: '',
      onboarded: false
    })
    const files = plan.dayBatch.value.files
    expect(files).toHaveLength(60)
    expect(new Set(files).size).toBe(60)
    // 重点词（tag=2）共 84 个，全部排在高频/普通词前面，第一天取到的都是重点
    for (const file of files) expect(byFile.get(file)?.[3]).toBe(2)

    // 清掉落盘批次重新生成，同一天顺序应完全一致
    store = {}
    vi.resetModules()
    stubUni()
    const again = await loadPlan()
    expect(again.dayBatch.value.files).toEqual(files)
  })

  it('冲刺模式只用高频与重点词，每天仍是 60 个，重点词排最前', async () => {
    const plan = await loadPlan()
    const byFile = new Map(ALL_WORDS.map((r) => [r[4], r]))
    plan.setMode('sprint')

    expect(plan.planSetting.value).toMatchObject({ mode: 'sprint', dailyNew: 60 })
    expect(plan.dayBatch.value.files).toHaveLength(60)
    for (const file of plan.dayBatch.value.files) {
      expect(byFile.get(file)?.[3]).toBeGreaterThanOrEqual(1)
    }
    expect(byFile.get(plan.dayBatch.value.files[0])?.[3]).toBe(2)
    expect(plan.planView.value.total).toBe(579)
    expect(plan.planView.value.daysLeft).toBe(10)
  })

  it('自定义 20 词/天，批次随之变小', async () => {
    const plan = await loadPlan()
    plan.setDailyNew(20)

    expect(plan.planSetting.value).toMatchObject({ mode: 'custom', dailyNew: 20 })
    expect(plan.dayBatch.value.files).toHaveLength(20)
  })

  it('今天的队列先新词后复习，答过的词不再进新词', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    expect(plan.buildSession()).toHaveLength(60)

    const first = plan.dayBatch.value.files[0]
    progress.answer(first, 'good')
    const session = plan.buildSession()

    expect(session).toHaveLength(59)
    expect(session.every((i) => i.kind === 'new')).toBe(true)
  })

  it('切换模式不会丢已学记录', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    const file = plan.dayBatch.value.files[0]
    progress.answer(file, 'good')
    plan.setMode('sprint')

    expect(progress.memories.value[file]).toBeTruthy()
    expect(plan.planView.value.learned).toBe(1)
  })

  it('「再学 20 个」在今日批次末尾追加', async () => {
    const plan = await loadPlan()
    const before = [...plan.dayBatch.value.files]

    plan.extendBatch(20)

    expect(plan.dayBatch.value.files).toHaveLength(80)
    expect(plan.dayBatch.value.files.slice(0, 60)).toEqual(before)
    expect(new Set(plan.dayBatch.value.files).size).toBe(80)
  })

  it('只复习模式不带新词，只回到期词', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    const files = plan.dayBatch.value.files.slice(0, 3)
    const now = Date.now()
    for (const file of files) progress.answer(file, 'again', now)

    const session = plan.buildSession(now + 11 * 60 * 1000, true)
    expect(session).toHaveLength(3)
    expect(session.every((i) => i.kind === 'review')).toBe(true)
    expect(session.map((i) => i.file).sort()).toEqual([...files].sort())
  })

  it('同一天改设置重建批次，不会重置今日新词额度', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    plan.setDailyNew(20)
    for (const file of plan.dayBatch.value.files) progress.answer(file, 'good')

    const newCount = () => plan.buildSession().filter((i) => i.kind === 'new').length
    expect(newCount()).toBe(0)

    // 重选同样的词量 / 切模式 / 再走一次引导 / 改考试日期，都不该白送新词
    plan.setDailyNew(20)
    expect(newCount()).toBe(0)
    plan.setMode('custom')
    expect(newCount()).toBe(0)
    plan.completeOnboarding({ dailyNew: 20 })
    expect(newCount()).toBe(0)
    plan.setExamDate(plan.dateStrOf(Date.now() + 250 * 86400000))
    expect(newCount()).toBe(0)
    expect(plan.planView.value.newDoneToday).toBe(20)
  })

  it('重建批次后到期复习词照常出现', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()
    const now = Date.now()

    plan.setDailyNew(20)
    for (const file of plan.dayBatch.value.files.slice(0, 5)) progress.answer(file, 'again', now)

    plan.setDailyNew(20)
    const session = plan.buildSession(now + 11 * 60 * 1000)

    expect(session.filter((i) => i.kind === 'review')).toHaveLength(5)
    expect(session.filter((i) => i.kind === 'new')).toHaveLength(15)
  })

  it('「再学 20 个」的追加额度在同一天改设置后仍保留', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    plan.setDailyNew(20)
    for (const file of plan.dayBatch.value.files) progress.answer(file, 'good')
    plan.extendBatch(20)

    plan.setDailyNew(20)
    const session = plan.buildSession()
    expect(session.filter((i) => i.kind === 'new')).toHaveLength(20)

    for (const item of session) progress.answer(item.file, 'good')
    expect(plan.buildSession().filter((i) => i.kind === 'new')).toHaveLength(0)
  })

  it('学完今日批次后标记为已完成', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()

    for (const file of plan.dayBatch.value.files) progress.answer(file, 'good')

    expect(plan.planView.value.newRemainingToday).toBe(0)
    expect(plan.planView.value.newDoneToday).toBe(60)
    expect(plan.planView.value.allDone).toBe(true)
  })

  it('默认节奏下给出用时预估', async () => {
    const plan = await loadPlan()
    // 60 个新词 × 18 秒 = 1080 秒 → 18 分钟
    expect(plan.planView.value.estimatedMinutes).toBe(18)
  })

  it('到期复习超过 60 个时，今日新词自动减半', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()
    const batch = new Set(plan.dayBatch.value.files)
    const past = Date.now() - 20 * 60 * 1000
    const extra = ALL_WORDS.filter((r) => !batch.has(r[4])).slice(0, 61)
    for (const row of extra) progress.answer(row[4], 'again', past)

    const session = plan.buildSession()
    expect(session.filter((i) => i.kind === 'new')).toHaveLength(30)
    expect(session.filter((i) => i.kind === 'review')).toHaveLength(61)
    expect(plan.planView.value.newRemainingToday).toBe(30)
    expect(plan.planView.value.newReduced).toBe(true)
  })

  it('自适应额度：到期 121 个时新词降到四分之一，最少 10 个', async () => {
    const plan = await loadPlan()
    expect(plan.adaptiveNewLimit(60, 0)).toBe(60)
    expect(plan.adaptiveNewLimit(60, 60)).toBe(60)
    expect(plan.adaptiveNewLimit(60, 61)).toBe(30)
    expect(plan.adaptiveNewLimit(60, 120)).toBe(30)
    expect(plan.adaptiveNewLimit(60, 121)).toBe(15)
    expect(plan.adaptiveNewLimit(20, 121)).toBe(10)
  })

  it('设置考试日期后按剩余词数自动给出每日词量', async () => {
    const plan = await loadPlan()
    // examDaysLeft 内部用当天真实日期计算，这里按「现在 + 100 天」写考试日期，避免测试被日期写死
    const now = Date.now()
    const examDate = plan.dateStrOf(now + 100 * 24 * 60 * 60 * 1000)
    plan.setExamDate(examDate, now)

    expect(plan.planSetting.value.examDate).toBe(examDate)
    expect(plan.planSetting.value.mode).toBe('custom')
    // 4450 词 / 100 天 = 44.5 → 45
    expect(plan.planSetting.value.dailyNew).toBe(45)
    expect(plan.planView.value.examDaysLeft).toBe(100)
    expect(plan.dayBatch.value.files).toHaveLength(45)
  })

  it('每日词量估算限制在 10..120', async () => {
    const plan = await loadPlan()
    expect(plan.estimateDailyNew(4450, 10)).toBe(120)
    expect(plan.estimateDailyNew(1000, 30)).toBe(34)
    expect(plan.estimateDailyNew(100, 50)).toBe(10)
    expect(plan.estimateDailyNew(0, 30)).toBe(10)
  })

  it('首启引导完成：写入考试日期与每日词量并结束引导', async () => {
    const plan = await loadPlan()
    plan.completeOnboarding({ examDate: '2027-06-19', dailyNew: 40 })

    expect(plan.planSetting.value).toEqual({
      mode: 'custom',
      dailyNew: 40,
      examDate: '2027-06-19',
      onboarded: true
    })
    expect(plan.dayBatch.value.files).toHaveLength(40)
  })

  it('跳过首启引导：保留默认计划，只标记已看过', async () => {
    const plan = await loadPlan()
    plan.skipOnboarding()

    expect(plan.planSetting.value).toEqual({
      mode: 'long',
      dailyNew: 60,
      examDate: '',
      onboarded: true
    })
  })

  it('搜词加入今日：排在最前，算额外名额且不重复加入', async () => {
    const plan = await loadPlan()
    const batch = new Set(plan.dayBatch.value.files)
    const row = ALL_WORDS.find((r) => !batch.has(r[4]))
    expect(row).toBeTruthy()

    expect(plan.addToBatch(row![4])).toBe(true)
    expect(plan.dayBatch.value.files[0]).toBe(row![4])
    expect(plan.dayBatch.value.files).toHaveLength(61)
    expect(plan.dayBatch.value.extra).toBe(1)
    expect(plan.planView.value.newRemainingToday).toBe(61)

    expect(plan.addToBatch(row![4])).toBe(false)
    expect(plan.dayBatch.value.files).toHaveLength(61)
  })

  it('已学过的词不能通过搜词再加入今日', async () => {
    const progress = await import('@/composables/useProgress')
    const plan = await loadPlan()
    const learned = ALL_WORDS.find((r) => !plan.dayBatch.value.files.includes(r[4]))
    expect(learned).toBeTruthy()

    progress.answer(learned![4], 'good')
    expect(plan.addToBatch(learned![4])).toBe(false)
  })
})

describe('听词连播队列', () => {
  it('今日批次按原顺序排在前面', async () => {
    const plan = await loadPlan()
    const files = plan.buildListenList().map((r) => r[4])
    expect(files).toEqual(plan.dayBatch.value.files)
  })

  it('到期复习词补在后面，并与今日批次去重', async () => {
    const plan = await loadPlan()
    const progress = await import('@/composables/useProgress')
    const batch = plan.dayBatch.value.files
    const extra = ALL_WORDS.find((r) => !batch.includes(r[4]))
    expect(extra).toBeTruthy()

    progress.answer(extra![4], 'again', Date.now() - 3600000)
    progress.answer(batch[0], 'again', Date.now() - 3600000)

    const files = plan.buildListenList().map((r) => r[4])
    expect(files.slice(0, batch.length)).toEqual(batch)
    expect(files).toContain(extra![4])
    expect(files.filter((f) => f === batch[0])).toHaveLength(1)
    expect(new Set(files).size).toBe(files.length)
  })
})
