<template>
  <view class="page">
    <view class="hero" :style="{ paddingTop: heroPadTop ? heroPadTop + 'px' : undefined }">
      <view class="hero-halo" />
      <view class="hero-top">
        <view class="brand-wrap">
          <text class="brand">词汇速记</text>
          <text class="brand-sub">CET-4 · {{ view.total }} 词</text>
        </view>
      </view>

      <view class="progress-card">
        <view class="pc-head">
          <view class="pc-label-wrap">
            <text class="pc-label">已学</text>
            <text class="pc-chip">{{ percent }}%</text>
          </view>
          <text class="pc-num"
            >{{ view.learned }}<text class="pc-total"> / {{ view.total }}</text></text
          >
        </view>
        <view class="pc-bar">
          <view class="pc-bar-fill" :style="{ width: percent + '%' }" />
        </view>
        <view class="pc-foot">
          <view class="pc-foot-item">
            <view class="pc-dot master" />
            <text>已掌握 {{ view.mastered }}</text>
          </view>
          <view class="pc-foot-item">
            <view class="pc-dot due" />
            <text>待复习 {{ view.due }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="body">
      <!-- 学习模式 -->
      <view class="modes">
        <view
          v-for="m in MODE_LIST"
          :key="m.key"
          class="mode"
          :class="{ on: view.mode === m.key }"
          @tap="pickMode(m.key)"
        >
          <text class="mode-name">{{ m.name }}</text>
          <text class="mode-meta">{{ m.key === 'custom' ? view.dailyNew : m.dailyNew }} 词/天</text>
        </view>
      </view>

      <!-- 今日任务 -->
      <view class="today" :class="{ done: view.allDone }" hover-class="tap-hover" @tap="start">
        <view class="today-left">
          <view class="today-head">
            <text class="today-tag">{{ view.allDone ? '今日完成' : '今日任务' }}</text>
            <text v-if="!view.allDone && view.estimatedMinutes" class="today-meta"
              >约 {{ view.estimatedMinutes }} 分钟</text
            >
          </view>
          <text class="today-title">
            {{
              view.allDone
                ? '今天的词都过了一遍'
                : `新词 ${view.newRemainingToday} 个 · 复习 ${view.due} 个`
            }}
          </text>
          <text class="today-sub"
            >今日批次 {{ view.newDoneToday }}/{{ view.batchSize }} · {{ view.modeName }}</text
          >
          <text v-if="view.newReduced" class="today-warn">到期复习较多，今日新词已自动调低</text>
        </view>
        <view class="today-btn" :class="{ done: view.allDone }">
          <text>{{ view.allDone ? '看看' : '开始' }}</text>
          <wd-icon
            name="right"
            size="24rpx"
            :color="view.allDone ? '#1b5e4b' : '#ffffff'"
          />
        </view>
      </view>

      <!-- 连续打卡 -->
      <view class="streak">
        <view class="streak-left">
          <view class="streak-num-wrap">
            <text class="streak-num">{{ stats.streak }}</text>
            <text class="streak-unit">天</text>
          </view>
          <text class="streak-label">连续打卡</text>
        </view>
        <view class="dots">
          <view v-for="d in stats.week" :key="d.key" class="dot-wrap">
            <view class="dot" :class="{ on: d.active }" />
            <text class="dot-label" :class="{ on: d.active }">{{ d.label }}</text>
          </view>
        </view>
      </view>

      <!-- 快捷入口 -->
      <view class="sec-head">
        <view class="sec-bar" />
        <text class="sec-title">练一练</text>
        <text class="sec-sub">不想背新词，就做几道</text>
      </view>
      <view class="quick">
        <view class="q-item" hover-class="tap-hover" @tap="goQuiz">
          <view class="q-tile"><wd-icon name="headset" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">听音辨词</text>
          <text class="q-sub">10 题</text>
        </view>
        <view class="q-item" hover-class="tap-hover" @tap="goSpell">
          <view class="q-tile"><wd-icon name="edit" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">听写拼写</text>
          <text class="q-sub">拼 10 词</text>
        </view>
        <view class="q-item" :class="{ off: !listenN }" hover-class="tap-hover" @tap="goListen">
          <view class="q-tile"><wd-icon name="play-circle" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">听词连播</text>
          <text class="q-sub">{{ listenN ? `${listenN} 词` : '暂无词' }}</text>
        </view>
        <view class="q-item" :class="{ off: !view.due }" hover-class="tap-hover" @tap="goReview">
          <view class="q-tile"><wd-icon name="refresh" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">只复习</text>
          <text class="q-sub">{{ view.due ? `${view.due} 个到期` : '暂无到期' }}</text>
        </view>
        <view class="q-item" :class="{ off: !wrongN }" hover-class="tap-hover" @tap="goWrong">
          <view class="q-tile"><wd-icon name="book" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">错词本</text>
          <text class="q-sub">{{ wrongN ? `${wrongN} 个词` : '还没有错词' }}</text>
        </view>
        <view class="q-item" hover-class="tap-hover" @tap="goShare">
          <view class="q-tile"><wd-icon name="image" size="44rpx" color="#1b5e4b" /></view>
          <text class="q-title">分享卡片</text>
          <text class="q-sub">打卡 / 单词</text>
        </view>
      </view>

      <!-- 音标馆 -->
      <view class="phon-entry" hover-class="tap-hover" @tap="goPhonetic">
        <view class="pe-icon"><wd-icon name="sound" size="40rpx" color="#1b5e4b" /></view>
        <view class="pe-left">
          <text class="pe-title">音标馆</text>
          <text class="pe-sub">48 个音标，配着你在背的词一起练</text>
        </view>
        <text class="pe-progress">{{ phonemeProgress }}</text>
        <wd-icon class="pe-arrow" name="right" size="32rpx" color="#c7ccd1" />
      </view>

      <!-- 语法基础 -->
      <view class="base-entry" hover-class="tap-hover" @tap="goGrammarBase">
        <view class="pe-icon"><wd-icon name="book" size="40rpx" color="#1b5e4b" /></view>
        <view class="pe-left">
          <text class="pe-title">语法基础</text>
          <text class="pe-sub">{{ grammarBaseSub }}</text>
        </view>
        <text class="pe-progress">{{ grammarBaseProgress }}</text>
        <wd-icon name="right" size="32rpx" color="#c7ccd1" />
      </view>

      <!-- 语法结构 -->
      <view class="gram-entry" hover-class="tap-hover" @tap="goGrammar">
        <view class="pe-icon"><wd-icon name="edit" size="40rpx" color="#1b5e4b" /></view>
        <view class="pe-left">
          <text class="pe-title">语法结构</text>
          <text class="pe-sub">非谓语、从句、虚拟语气，练句法规则</text>
        </view>
        <text class="pe-progress">{{ grammarProgress }}</text>
        <wd-icon name="right" size="32rpx" color="#c7ccd1" />
      </view>

      <!-- 句子认词 -->
      <view class="sent-entry" hover-class="tap-hover" @tap="goSentence">
        <view class="pe-icon"><wd-icon name="message" size="40rpx" color="#1b5e4b" /></view>
        <view class="pe-left">
          <text class="pe-title">句子认词</text>
          <text class="pe-sub">把词放回句子里，练搭配和同义替换</text>
        </view>
        <text class="pe-progress">{{ sentenceProgress }}</text>
        <wd-icon name="right" size="32rpx" color="#c7ccd1" />
      </view>



      <!-- 搜词 -->
      <view class="search">
        <wd-search
          v-model="keyword"
          placeholder="搜单词或中文释义，可直接加入今日学习"
          hide-cancel
        />
        <view v-if="keyword.trim()" class="s-body">
          <view v-if="results.length" class="s-list">
            <view v-for="row in results" :key="row[4]" class="s-row" @tap="speak(row)">
              <view class="s-main">
                <view class="s-line">
                  <text class="s-word">{{ row[0] }}</text>
                  <text class="s-phon">/{{ normalizePhon(row[1]) }}/</text>
                  <text v-if="tagText(row[3])" class="s-tag">{{ tagText(row[3]) }}</text>
                </view>
                <text class="s-mean">{{ gloss(row[2]) }}</text>
              </view>
              <view
                v-if="!memories[row[4]]"
                class="s-add"
                :class="{ on: inBatch(row[4]) }"
                @tap.stop="addWord(row[4])"
              >
                {{ inBatch(row[4]) ? '已在今日' : '加入今日' }}
              </view>
              <text v-else class="s-state">{{ stateOf(row[4]) }}</text>
            </view>
            <text v-if="hasMore" class="s-more">只显示前 20 个匹配，继续输入缩小范围</text>
          </view>
          <text v-else class="s-empty">词库里没找到「{{ keyword.trim() }}」</text>
        </view>
      </view>

      <!-- 计划 -->
      <view class="sec-head">
        <view class="sec-bar" />
        <text class="sec-title">备考计划</text>
        <text v-if="view.examDaysLeft !== null" class="sec-sub"
          >距考试 {{ view.examDaysLeft }} 天</text
        >
      </view>
      <view class="plan">
        <view class="plan-row">
          <text class="plan-k">当前计划</text>
          <text class="plan-v">{{ view.modeDesc }}</text>
        </view>
        <view class="plan-row">
          <text class="plan-k">考试日期</text>
          <text class="plan-v" :class="{ muted: view.examDaysLeft === null }">{{ examText }}</text>
        </view>
        <view class="plan-row">
          <text class="plan-k">剩余词数</text>
          <text class="plan-v">{{ view.remaining }} 词 · 约 {{ view.daysLeft }} 天</text>
        </view>
        <view class="plan-row">
          <text class="plan-k">每日新词</text>
          <text class="plan-v">{{ view.dailyNew }} 个（可在上方切换）</text>
        </view>
      </view>

      <view class="tips">
        <text class="tip-line"
          >每个词按「认识 / 模糊 / 不认识」作答，系统按记忆曲线安排下次复习</text
        >
        <text class="tip-line"
          >音频都在小程序包内，首次进入某个音频分包需下载约 1.5MB，之后离线可听</text
        >
        <text class="tip-line">学习记录只存在本机，换手机或清缓存会重来</text>
      </view>
    </view>

    <!-- 首启引导 -->
    <wd-popup v-model="showOnboard" position="center" :close-on-click-modal="false">
      <view class="ob">
        <text class="ob-title">先定个小目标</text>
        <text class="ob-sub"
          >选好考试日期，帮你算每天要学多少词（当前词库为四级 {{ view.total }} 词）</text
        >

        <view class="ob-block">
          <text class="ob-label">四级考试日期</text>
          <view class="ob-date" :class="{ on: !!pickedDate }" @tap="openPicker">
            <text>{{ pickedDate || '点击选择日期' }}</text>
            <text v-if="pickedDays !== null" class="ob-days">还有 {{ pickedDays }} 天</text>
          </view>
          <text v-if="pickedDate" class="ob-clear" @tap="clearDate">暂不设置考试日期</text>
        </view>

        <view class="ob-block">
          <view class="ob-label-row">
            <text class="ob-label">每天新词量</text>
            <text v-if="recommended" class="ob-rec">按考试日期推荐 {{ recommended }} 词</text>
          </view>
          <view class="ob-chips">
            <view
              v-for="n in dailyChoices"
              :key="n"
              class="ob-chip"
              :class="{ on: pickedDaily === n }"
              @tap="pickedDaily = n"
            >
              <text class="ob-chip-main">{{ n }} 词/天</text>
              <text class="ob-chip-sub">约 {{ perDayMinutes(n) }} 分钟</text>
            </view>
          </view>
        </view>

        <view class="ob-btn" @tap="finishOnboard">开始学习</view>
        <text class="ob-skip" @tap="skipOnboard">先随便看看，稍后再设置</text>
      </view>
    </wd-popup>

    <wd-datetime-picker
      v-model="pickerTs"
      type="date"
      :visible="pickerVisible"
      :min-date="pickerMin"
      @confirm="onDateConfirm"
      @cancel="pickerVisible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import {
  DAILY_OPTIONS,
  MODE_LIST,
  MODE_META,
  addToBatch,
  buildListenList,
  completeOnboarding,
  dateStrOf,
  dayBatch,
  daysUntilDate,
  estimateDailyNew,
  planSetting,
  planView,
  refreshPlan,
  setDailyNew,
  setMode,
  skipOnboarding,
  type StudyMode
} from '@/composables/usePlan'
import { memories } from '@/composables/useProgress'
import { wrongCount } from '@/composables/useWrongBook'
import { grammarProgressText, sentenceProgressText } from '@/composables/useSentenceQuiz'
import { GRAMMAR_TOTAL } from '@/data/grammar'
import { phonemeProgressText } from '@/composables/usePhonetic'
import { pkgOf, searchWords, tagText } from '@/composables/useVocab'
import { refreshStats, statsView } from '@/utils/analytics'
import { playWord, stopWord, warmupAudio } from '@/utils/audio'
import type { WordRow } from '@/utils/audio'
import { normalizePhon, splitMeaning } from '@/utils/word'

const view = planView
const stats = statsView
const wrongN = wrongCount
const phonemeProgress = phonemeProgressText
const listenN = computed(() => buildListenList().length)
const sentenceProgress = sentenceProgressText
const grammarProgress = grammarProgressText
/** 语法基础是纯讲解页，没有进度，只显示条目数 */
const grammarBaseProgress = `${GRAMMAR_TOTAL} 条`
const grammarBaseSub = `主语谓语介词是什么，${GRAMMAR_TOTAL} 条认全`

/** 自定义导航栏整体下移到胶囊按钮下方（H5 没有胶囊，保持默认间距） */
const heroPadTop = ref(0)
function readCapsule() {
  try {
    const getMenu = (
      uni as unknown as {
        getMenuButtonBoundingClientRect?: () => {
          top?: number
          bottom?: number
          height?: number
        } | null
      }
    ).getMenuButtonBoundingClientRect
    if (typeof getMenu !== 'function') return
    const menu = getMenu.call(uni)
    if (!menu) return
    const bottom = menu.bottom ?? (menu.top !== undefined && menu.height ? menu.top + menu.height : 0)
    if (bottom > 0) heroPadTop.value = Math.max(0, bottom + 8)
  } catch {
    heroPadTop.value = 0
  }
}
readCapsule()
const shareTitle = computed(() => {
  const v = view.value
  if (v.learned > 0) {
    const streak = stats.value.streak
    const tail = streak > 0 ? `连续打卡 ${streak} 天` : `已学 ${v.learned} 词`
    return `词汇速记 · 四级词汇，${tail}`
  }
  return `词汇速记 · 四级 ${v.total} 词，碎片时间背完`
})
const percent = computed(() =>
  view.value.total ? Math.round((view.value.learned / view.value.total) * 100) : 0
)
const examText = computed(() => {
  const v = view.value
  if (!v.examDate || v.examDaysLeft === null) return '未设置（在「我的」里设置）'
  if (v.examDaysLeft === 0) return `${v.examDate} · 考试日已到`
  return `${v.examDate} · 还剩 ${v.examDaysLeft} 天`
})

/* 首启引导 */
const showOnboard = ref(!planSetting.value.onboarded)
const pickedDate = ref('')
const pickedDaily = ref(60)
const pickerTs = ref(Date.now() + 90 * 86400000)
const pickerVisible = ref(false)
const pickerMin = Date.now()
const pickedDays = computed(() => {
  if (!pickedDate.value) return null
  const days = daysUntilDate(pickedDate.value)
  return days === null ? null : Math.max(0, days)
})
const recommended = computed(() => {
  const days = pickedDays.value
  if (!pickedDate.value || days === null) return 0
  return estimateDailyNew(view.value.remaining, Math.max(1, days))
})
const dailyChoices = computed(() => {
  const list = [...DAILY_OPTIONS]
  if (recommended.value && !list.includes(recommended.value)) list.push(recommended.value)
  return list.sort((a, b) => a - b)
})
function perDayMinutes(n: number): number {
  return Math.max(5, Math.round(n / 2))
}
function openPicker() {
  pickerVisible.value = true
}
function clearDate() {
  pickedDate.value = ''
}
function onDateConfirm(e: { value?: number | string }) {
  const ts = Number(e?.value)
  pickerVisible.value = false
  if (!Number.isFinite(ts)) return
  pickerTs.value = ts
  const date = dateStrOf(ts)
  pickedDate.value = date
  const days = daysUntilDate(date)
  if (days !== null) {
    pickedDaily.value = estimateDailyNew(view.value.remaining, Math.max(1, days))
  }
}
function finishOnboard() {
  completeOnboarding({ examDate: pickedDate.value, dailyNew: pickedDaily.value })
  showOnboard.value = false
  uni.showToast({ title: '计划已生成', icon: 'none' })
}
function skipOnboard() {
  skipOnboarding()
  showOnboard.value = false
}

/* 搜词 */
const keyword = ref('')
const rawResults = computed(() => searchWords(keyword.value, 21))
const results = computed(() => rawResults.value.slice(0, 20))
const hasMore = computed(() => rawResults.value.length > 20)
function gloss(mean: string): string {
  const first = splitMeaning(mean)[0] ?? mean
  return first.length > 36 ? `${first.slice(0, 36)}…` : first
}
function inBatch(file: string): boolean {
  return dayBatch.value.files.includes(file)
}
function stateOf(file: string): string {
  const m = memories.value[file]
  if (!m) return ''
  if (m.b >= 3) return '已掌握'
  if (m.d <= Date.now()) return '待复习'
  return '已学'
}
function speak(row: WordRow) {
  void playWord(row).catch((err: Error) =>
    uni.showToast({ title: err?.message || '音频没加载出来', icon: 'none' })
  )
}
function addWord(file: string) {
  if (inBatch(file)) return
  if (!addToBatch(file)) return
  refreshPlan()
  uni.showToast({ title: '已加入今日学习', icon: 'none' })
}

function pickMode(mode: StudyMode) {
  if (mode === view.value.mode) return
  if (mode === 'custom') {
    uni.showActionSheet({
      itemList: DAILY_OPTIONS.map((n) => `${n} 词/天`),
      success: ({ tapIndex }) => {
        const n = DAILY_OPTIONS[tapIndex]
        if (!n) return
        setDailyNew(n)
        uni.showToast({ title: `已改为每天 ${n} 个`, icon: 'none' })
      }
    })
    return
  }
  uni.showModal({
    title: `切换到${MODE_META[mode].name}`,
    content: `${MODE_META[mode].desc}。已学记录全部保留，今天的批次会按新节奏重新安排。`,
    confirmText: '切换',
    success: (res) => {
      if (!res.confirm) return
      setMode(mode)
      uni.showToast({ title: '已切换', icon: 'none' })
    }
  })
}

function start() {
  uni.navigateTo({ url: '/pages/study/study' })
}

function goQuiz() {
  uni.navigateTo({ url: '/pages/quiz/quiz?type=listen' })
}

function goSentence() {
  uni.navigateTo({ url: '/pages/sentence/sentence' })
}

/** 语法结构和句子认词共用一个页面，靠 tag 参数切成另一个模式 */
function goGrammar() {
  uni.navigateTo({ url: '/pages/sentence/sentence?tag=grammar' })
}

/** 语法基础只是讲解，没有进度，进去了自己看 */
function goGrammarBase() {
  uni.navigateTo({ url: '/pages/grammar/grammar' })
}

function goSpell() {
  uni.navigateTo({ url: '/pages/quiz/quiz?type=spell' })
}

function goListen() {
  if (!listenN.value) {
    uni.showToast({ title: '今天还没有要听的词', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/listen/listen' })
}

function goShare() {
  uni.navigateTo({ url: '/pages/share/share' })
}

function goPhonetic() {
  uni.navigateTo({ url: '/pages/phonetic/phonetic' })
}

function goReview() {
  if (!view.value.due) {
    uni.showToast({ title: '现在没有到期的词', icon: 'none' })
    return
  }
  uni.navigateTo({ url: '/pages/study/study?only=review' })
}

function goWrong() {
  uni.navigateTo({ url: '/pages/wrong/wrong' })
}

onShow(() => {
  readCapsule()
  refreshPlan()
  refreshStats()
  // 首页停留时就把今日词所在分包先下下来（1.4MB 左右），进学习页点词不用等
  const files = dayBatch.value.files
  if (files.length) {
    void warmupAudio(
      pkgOf(files[0]),
      files.slice(0, 3)
    )
  }
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/tab-bar/index/index'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onHide(() => {
  stopWord()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
}

.hero {
  position: relative;
  overflow: hidden;
  padding: calc(var(--status-bar-height) + 32rpx) 32rpx 80rpx;
  background: linear-gradient(158deg, #174a3c 0%, #1b5e4b 46%, #2f7f66 100%);
  border-bottom-left-radius: 44rpx;
  border-bottom-right-radius: 44rpx;
}
.hero-halo {
  position: absolute;
  top: -180rpx;
  right: -140rpx;
  width: 440rpx;
  height: 440rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(242, 210, 122, 0.3) 0%, rgba(242, 210, 122, 0) 68%);
}

.hero-top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.brand-wrap {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.brand {
  font-size: 44rpx;
  font-weight: 600;
  color: #fff;
  letter-spacing: 4rpx;
}
.brand-sub {
  align-self: flex-start;
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.86);
  background: rgba(255, 255, 255, 0.14);
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  letter-spacing: 1rpx;
}

.progress-card {
  position: relative;
  margin-top: 44rpx;
  padding: 28rpx 30rpx 24rpx;
  background: rgba(255, 255, 255, 0.12);
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  border-radius: 26rpx;
}
.pc-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}
.pc-label-wrap {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.pc-label {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.76);
}
.pc-chip {
  font-size: 19rpx;
  font-weight: 600;
  color: #1b3f34;
  background: #f2d27a;
  padding: 3rpx 14rpx;
  border-radius: 999rpx;
}
.pc-num {
  font-size: 48rpx;
  font-weight: 600;
  color: #fff;
  line-height: 1;
}
.pc-total {
  font-size: 24rpx;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.6);
}
.pc-bar {
  height: 12rpx;
  margin: 22rpx 0 18rpx;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999rpx;
  overflow: hidden;
}
.pc-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #f2d27a 0%, #ffe9b4 100%);
  border-radius: 999rpx;
  transition: width 0.35s ease;
}
.pc-foot {
  display: flex;
  justify-content: space-between;
}
.pc-foot-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.72);
}
.pc-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
}
.pc-dot.master {
  background: #f2d27a;
}
.pc-dot.due {
  background: rgba(255, 255, 255, 0.55);
}

.body {
  padding: 0 24rpx 150rpx;
}

.tap-hover {
  transform: scale(0.985);
  opacity: 0.92;
}

.modes {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 12rpx;
  margin-top: -52rpx;
}
.mode {
  flex: 1;
  padding: 20rpx 8rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  box-shadow: 0 10rpx 26rpx rgba(24, 56, 44, 0.08);
  transition: box-shadow 0.15s ease;
}
.mode.on {
  background: linear-gradient(150deg, #1b5e4b 0%, #2b7a62 100%);
  border-color: transparent;
  box-shadow: 0 14rpx 30rpx rgba(27, 94, 75, 0.26);
}
.mode-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #303640;
}
.mode-meta {
  font-size: 18rpx;
  color: #a8aeb3;
}
.mode.on .mode-name {
  color: #fff;
}
.mode.on .mode-meta {
  color: rgba(255, 255, 255, 0.7);
}

.today {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 24rpx;
  padding: 28rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  box-shadow: 0 12rpx 32rpx rgba(24, 56, 44, 0.06);
  transition: transform 0.15s ease;
}
.today.done {
  background: linear-gradient(180deg, #ffffff 0%, #fbfaf5 100%);
}
.today-left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.today-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.today-tag {
  font-size: 19rpx;
  font-weight: 600;
  color: #b57a1e;
  background: #fbf1de;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  letter-spacing: 1rpx;
}
.today-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 0.5rpx;
}
.today-sub {
  font-size: 22rpx;
  color: #8a9298;
}
.today-meta {
  font-size: 20rpx;
  color: #9aa3a2;
}
.today-warn {
  font-size: 20rpx;
  color: #b57a1e;
}
.today-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 2rpx;
  padding: 18rpx 26rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  border-radius: 999rpx;
  box-shadow: 0 10rpx 22rpx rgba(27, 94, 75, 0.26);
}
.today-btn.done {
  background: #eaf2ee;
  color: #1b5e4b;
  box-shadow: none;
}

.streak {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  margin-top: 20rpx;
  padding: 24rpx 28rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 24rpx rgba(24, 56, 44, 0.045);
}
.streak-left {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  flex-shrink: 0;
}
.streak-num-wrap {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
}
.streak-num {
  font-size: 44rpx;
  font-weight: 700;
  color: #1b5e4b;
  line-height: 1;
}
.streak-unit {
  font-size: 20rpx;
  color: #8a9298;
}
.streak-label {
  font-size: 19rpx;
  color: #a8aeb3;
  letter-spacing: 1rpx;
}
.dots {
  display: flex;
  gap: 10rpx;
}
.dot-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.dot {
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  background: #f4f2ec;
  border: 1rpx solid #e6e3da;
}
.dot.on {
  background: linear-gradient(150deg, #1b5e4b 0%, #2f7f66 100%);
  border-color: transparent;
  box-shadow: 0 4rpx 10rpx rgba(27, 94, 75, 0.24);
}
.dot-label {
  font-size: 16rpx;
  color: #c7ccd1;
}
.dot-label.on {
  color: #1b5e4b;
  font-weight: 600;
}

.sec-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin: 32rpx 4rpx 14rpx;
}
.sec-bar {
  width: 6rpx;
  height: 22rpx;
  border-radius: 999rpx;
  background: linear-gradient(180deg, #1b5e4b 0%, #2f7f66 100%);
}
.sec-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #303640;
  letter-spacing: 1rpx;
}
.sec-sub {
  font-size: 20rpx;
  color: #a8aeb3;
}

.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}
.q-item {
  width: calc((100% - 32rpx) / 3);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 24rpx 10rpx 22rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 22rpx rgba(24, 56, 44, 0.045);
  transition: transform 0.15s ease;
}
.q-item.off {
  opacity: 0.55;
}
.q-tile {
  width: 76rpx;
  height: 76rpx;
  border-radius: 24rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #e3efe9 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.q-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #262c31;
}
.q-sub {
  font-size: 18rpx;
  color: #a8aeb3;
}

.phon-entry,
.sent-entry,
.gram-entry,
.base-entry {
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-top: 20rpx;
  padding: 24rpx 26rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 8rpx 24rpx rgba(24, 56, 44, 0.045);
  transition: transform 0.15s ease;
}
.sent-entry .pe-icon,
.gram-entry .pe-icon,
.base-entry .pe-icon {
  background: linear-gradient(160deg, #eff6f2 0%, #e3efe9 100%);
}
.pe-icon {
  flex-shrink: 0;
  width: 72rpx;
  height: 72rpx;
  border-radius: 22rpx;
  background: linear-gradient(160deg, #fdf5e3 0%, #f8e7c0 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.pe-left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.pe-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #262c31;
}
.pe-sub {
  font-size: 20rpx;
  color: #a8aeb3;
}
.pe-progress {
  flex-shrink: 0;
  font-size: 22rpx;
  font-weight: 600;
  color: #1b5e4b;
  background: #eaf2ee;
  border-radius: 999rpx;
  padding: 6rpx 18rpx;
}
.pe-arrow {
  flex-shrink: 0;
}

.search {
  margin-top: 20rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 8rpx 24rpx rgba(24, 56, 44, 0.04);
  overflow: hidden;
  --wot-search-bg: #ffffff;
  --wot-search-input-bg: #ffffff;
  --wot-search-plain-block-border-color: transparent;
  --wot-search-padding: 10rpx 20rpx;
}
.s-body {
  padding: 0 24rpx 8rpx;
}
.s-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 0;
  border-top: 1rpx solid #f3f1ea;
}
.s-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.s-line {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  flex-wrap: wrap;
}
.s-word {
  font-size: 30rpx;
  font-weight: 600;
  color: #20262b;
}
.s-phon {
  font-size: 22rpx;
  color: #8a9298;
}
.s-tag {
  font-size: 18rpx;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: #fbf1de;
  color: #b57a1e;
}
.s-mean {
  font-size: 22rpx;
  color: #6b737a;
  line-height: 1.4;
}
.s-add {
  flex-shrink: 0;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background: #1b5e4b;
  color: #fff;
  font-size: 22rpx;
}
.s-add.on {
  background: #eaf2ee;
  color: #1b5e4b;
}
.s-state {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #a8aeb3;
}
.s-more,
.s-empty {
  display: block;
  padding: 18rpx 0;
  border-top: 1rpx solid #f1efe8;
  font-size: 20rpx;
  color: #a8aeb3;
}

.plan {
  padding: 6rpx 28rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 8rpx 24rpx rgba(24, 56, 44, 0.04);
}
.plan-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #f3f1ea;
}
.plan-row:last-child {
  border-bottom: none;
}
.plan-k {
  font-size: 24rpx;
  color: #8a9298;
  flex-shrink: 0;
}
.plan-v {
  font-size: 24rpx;
  color: #303640;
  font-weight: 500;
  text-align: right;
  line-height: 1.5;
}
.plan-v.muted {
  color: #b0b6bb;
}

.ob {
  width: 640rpx;
  max-width: 86vw;
  padding: 44rpx 36rpx 32rpx;
  background: #fbfaf6;
  border-radius: 32rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.ob-title {
  font-size: 40rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.ob-sub {
  margin-top: 12rpx;
  font-size: 22rpx;
  color: #8a9298;
  line-height: 1.5;
}
.ob-block {
  margin-top: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.ob-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
}
.ob-label {
  font-size: 24rpx;
  color: #5b7d70;
  font-weight: 600;
}
.ob-rec {
  font-size: 20rpx;
  color: #b57a1e;
}
.ob-date {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 24rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 18rpx;
  font-size: 28rpx;
  color: #303640;
}
.ob-date.on {
  border-color: #1b5e4b;
  color: #1b5e4b;
  font-weight: 600;
}
.ob-days {
  font-size: 22rpx;
  font-weight: 400;
  color: #b57a1e;
}
.ob-clear {
  align-self: flex-start;
  font-size: 22rpx;
  color: #8a9298;
  padding: 4rpx 0;
}
.ob-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}
.ob-chip {
  flex: 1;
  min-width: 140rpx;
  padding: 18rpx 8rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 18rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  box-sizing: border-box;
}
.ob-chip.on {
  background: linear-gradient(150deg, #1b5e4b 0%, #2b7a62 100%);
  border-color: transparent;
  box-shadow: 0 10rpx 22rpx rgba(27, 94, 75, 0.22);
}
.ob-chip-main {
  font-size: 24rpx;
  font-weight: 600;
  color: #303640;
}
.ob-chip-sub {
  font-size: 18rpx;
  color: #a8aeb3;
}
.ob-chip.on .ob-chip-main {
  color: #fff;
}
.ob-chip.on .ob-chip-sub {
  color: rgba(255, 255, 255, 0.7);
}
.ob-btn {
  margin-top: 40rpx;
  height: 92rpx;
  border-radius: 24rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 14rpx 26rpx rgba(27, 94, 75, 0.22);
}
.ob-skip {
  margin-top: 20rpx;
  text-align: center;
  font-size: 22rpx;
  color: #8a9298;
}

.tips {
  margin: 28rpx 8rpx 0;
  padding-top: 24rpx;
  border-top: 1rpx solid #e9e5da;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.tip-line {
  font-size: 20rpx;
  color: #a0a8a6;
  line-height: 1.65;
}
</style>
