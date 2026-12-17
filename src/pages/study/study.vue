<template>
  <view class="page">
    <!-- 学习卡片 -->
    <view v-if="!finished" class="study">
      <view class="bar">
        <text class="bar-btn" @tap="leave">‹ 返回</text>
        <view class="bar-mid">
          <text v-if="sourceTag" class="bar-tag">{{ sourceTag }}</text>
          <text class="bar-pos">{{ index + 1 }} / {{ total }}</text>
        </view>
        <view class="bar-right">
          <text class="bar-btn" :class="{ disabled: !history.length }" @tap="undo">撤销</text>
          <button class="bar-share" open-type="share">分享</button>
        </view>
      </view>

      <view class="progress">
        <view class="track">
          <view class="fill" :style="{ width: percent + '%' }" />
        </view>
        <text class="progress-text">{{ progressText }}</text>
      </view>

      <view v-if="current" class="stage">
        <view class="card">
          <view class="card-head">
            <text class="kind" :class="current.kind">{{ kindText }}</text>
            <text v-if="tagText(current.row[3])" class="badge">{{ tagText(current.row[3]) }}</text>
          </view>

          <view class="word-wrap" @tap="speak">
            <text class="word">{{ current.row[0] }}</text>
            <view class="phon-row">
              <text class="phon">/{{ normalizePhon(current.row[1]) }}/</text>
              <text class="speaker">🔊</text>
            </view>
          </view>

          <view class="audio-row">
            <text class="audio-state" :class="audioState">
              {{ audioHint }}
            </text>
            <text class="rate-chip" @tap="cycleRate">语速 {{ rateLabel() }}</text>
          </view>

          <view v-if="revealed" class="meaning">
            <text v-for="(line, i) in meaningLines" :key="i" class="meaning-line">{{ line }}</text>
          </view>
          <view v-else class="mask">
            <text class="mask-text">先回想它的意思</text>
            <text class="mask-sub">想不起来也没关系，看完答案再判断</text>
          </view>
        </view>
      </view>

      <view class="actions">
        <template v-if="!revealed">
          <view class="btn ghost" @tap="speak">再听一遍</view>
          <view class="btn primary" @tap="reveal">看释义</view>
        </template>
        <template v-else>
          <view class="grade again" @tap="grade('again')">
            <text class="g-title">不认识</text>
            <text class="g-sub">10 分钟后再来</text>
          </view>
          <view class="grade hard" @tap="grade('hard')">
            <text class="g-title">模糊</text>
            <text class="g-sub">明天再练</text>
          </view>
          <view class="grade good" @tap="grade('good')">
            <text class="g-title">认识</text>
            <text class="g-sub">按记忆曲线</text>
          </view>
        </template>
      </view>
    </view>

    <!-- 结算 -->
    <view v-else class="done">
      <text class="done-emoji">{{ doneEmoji }}</text>
      <text class="done-title">{{ doneTitle }}</text>
      <text class="done-sub">{{ doneSub }}</text>

      <view v-if="hasTask" class="done-grid">
        <view class="dg-item">
          <text class="dg-num">{{ stat.newDone }}</text>
          <text class="dg-label">新词</text>
        </view>
        <view class="dg-item">
          <text class="dg-num">{{ stat.reviewDone }}</text>
          <text class="dg-label">复习</text>
        </view>
        <view class="dg-item">
          <text class="dg-num">{{ stat.good + stat.hard }}</text>
          <text class="dg-label">认得</text>
        </view>
        <view class="dg-item">
          <text class="dg-num">{{ stat.again }}</text>
          <text class="dg-label">回炉</text>
        </view>
      </view>

      <text v-if="hasTask" class="done-time">用时 {{ durationText }}</text>

      <view class="done-actions">
        <view class="btn ghost" @tap="undo" v-if="history.length">撤销上一张</view>
        <view class="btn ghost" @tap="goQuiz">做 10 题听音辨词</view>
        <view class="btn ghost" @tap="refill" v-if="source === 'plan'">再学 20 个</view>
        <button class="btn ghost btn-share" open-type="share">分享成果</button>
        <view class="btn primary" @tap="leave">返回首页</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import type { Grade, WordMemory } from '@/composables/useProgress'
import { answer, flushProgress, memories, restore } from '@/composables/useProgress'
import { buildSession, buildWrongSession, extendBatch, refreshPlan } from '@/composables/usePlan'
import { glossOf } from '@/composables/useQuiz'
import { tagText } from '@/composables/useVocab'
import { flushStats, trackAnswer, trackStudyEnd, trackStudyStart } from '@/utils/analytics'
import {
  cycleAudioRate,
  destroyAudio,
  loadAudioPackage,
  playWord,
  rateLabel,
  stopWord
} from '@/utils/audio'
import type { WordRow } from '@/utils/audio'
import { formatDuration, normalizePhon, splitMeaning } from '@/utils/word'

/** 本轮词单从哪来：今日计划 / 只复习到期词 / 错词本 */
type StudySource = 'plan' | 'review' | 'wrong'

interface QueueItem {
  file: string
  row: WordRow
  kind: 'new' | 'review'
}

interface AnswerLog {
  file: string
  prev: WordMemory | null
  kind: 'new' | 'review'
  grade: Grade
  pushed: boolean
}

const queue = ref<QueueItem[]>([])
const index = ref(0)
const revealed = ref(false)
const finished = ref(false)
/** 本轮词单来源，`?only=review` / `?only=wrong` 由首页与错词本传入 */
const source = ref<StudySource>('plan')
const history = ref<AnswerLog[]>([])
const startAt = ref(Date.now())
const endAt = ref(0)
const audioState = ref<'idle' | 'loading' | 'ready' | 'fail'>('idle')

const stat = ref({
  newDone: 0,
  newTotal: 0,
  reviewDone: 0,
  reviewTotal: 0,
  again: 0,
  hard: 0,
  good: 0
})

/** 本轮已经重排过的词，避免同一个词反复排队 */
const repeatSet = new Set<string>()

const current = computed(() => queue.value[index.value])
/** 模板只读这两个数字，避免把整个队列塞进 setData */
const total = computed(() => queue.value.length)
const hasTask = computed(() => total.value > 0)
const kindText = computed(() => (current.value?.kind === 'new' ? '新词' : '复习'))
const sourceTag = computed(() =>
  source.value === 'review' ? '复习' : source.value === 'wrong' ? '错词' : ''
)
const progressText = computed(
  () =>
    `新词 ${stat.value.newDone}/${stat.value.newTotal} · 复习 ${stat.value.reviewDone}/${stat.value.reviewTotal}`
)
const meaningLines = computed(() => (current.value ? splitMeaning(current.value.row[2]) : []))
const percent = computed(() =>
  queue.value.length ? Math.round((index.value / queue.value.length) * 100) : 0
)
const durationText = computed(() =>
  formatDuration(((endAt.value || Date.now()) - startAt.value) / 1000)
)
const audioHint = computed(() => {
  if (audioState.value === 'loading') return '音频准备中…'
  if (audioState.value === 'fail') return '音频没加载出来，点词重试'
  return '点单词可以再听一遍'
})
const doneSub = computed(() => {
  if (!hasTask.value) {
    if (source.value === 'wrong') return '错词本已经空了，答对一次就会移出'
    return source.value === 'review'
      ? '到期的词都过完了，明天再来'
      : '新词批次已全部学完，到期复习会自动出现在这里'
  }
  const answered = stat.value.again + stat.value.hard + stat.value.good
  return `共作答 ${answered} 次，其中 ${stat.value.again} 个词进了回炉队列`
})
const doneTitle = computed(() => {
  if (!hasTask.value) {
    if (source.value === 'wrong') return '暂无错词'
    return source.value === 'review' ? '暂时没有要复习的词' : '今天没有待学的词'
  }
  if (source.value === 'wrong') return '错词过完了'
  return source.value === 'review' ? '复习完成' : '今日完成'
})
const doneEmoji = computed(() => (hasTask.value ? '🎉' : '☕️'))
const shareTitle = computed(() => {
  if (finished.value && hasTask.value) {
    return `我在词汇速认学完了 ${stat.value.newDone + stat.value.reviewDone} 个四级词`
  }
  const row = current.value?.row
  if (row) return `四级词汇 · ${row[0]} ${glossOf(row)}`
  return '词汇速认 · 四级词汇速记'
})

function init() {
  refreshPlan()
  const session =
    source.value === 'review'
      ? buildSession(Date.now(), true)
      : source.value === 'wrong'
        ? buildWrongSession()
        : buildSession(Date.now())
  queue.value = session
  index.value = 0
  revealed.value = false
  finished.value = session.length === 0
  startAt.value = Date.now()
  endAt.value = 0
  audioState.value = 'idle'
  repeatSet.clear()
  history.value = []
  stat.value = {
    newDone: 0,
    newTotal: session.filter((i) => i.kind === 'new').length,
    reviewDone: 0,
    reviewTotal: session.filter((i) => i.kind === 'review').length,
    again: 0,
    hard: 0,
    good: 0
  }
  if (session.length) {
    trackStudyStart(session.length, stat.value.reviewTotal, source.value)
    void playCurrent()
  }
}

async function playCurrent() {
  const item = current.value
  if (!item) return
  audioState.value = 'loading'
  try {
    await playWord(item.row)
    audioState.value = 'ready'
  } catch {
    audioState.value = 'fail'
    uni.showToast({ title: '音频没加载出来，点词重试', icon: 'none' })
  }
  // 顺手预取下一张所在的分包，翻天不用等
  const next = queue.value[index.value + 1]
  if (next) loadAudioPackage(next.row[5]).catch(() => undefined)
}

function speak() {
  void playCurrent()
}

function cycleRate() {
  const next = cycleAudioRate()
  uni.showToast({ title: `语速 ${rateLabel(next)}`, icon: 'none' })
}

function reveal() {
  revealed.value = true
}

function grade(g: Grade) {
  const item = current.value
  if (!item) return
  const prev = memories.value[item.file] ?? null
  answer(item.file, g)

  // 「不认识」的词在本轮末尾再来一次，每个词只补一次
  const pushed = g === 'again' && !repeatSet.has(item.file)
  if (pushed) {
    repeatSet.add(item.file)
    queue.value = [...queue.value, { file: item.file, row: item.row, kind: 'review' }]
    stat.value.reviewTotal += 1
  }

  history.value.push({ file: item.file, prev, kind: item.kind, grade: g, pushed })
  if (item.kind === 'new') stat.value.newDone += 1
  else stat.value.reviewDone += 1
  stat.value[g] += 1
  trackAnswer(g, item.kind)

  stopWord()
  advance()
}

function advance() {
  revealed.value = false
  if (index.value + 1 >= queue.value.length) {
    endAt.value = Date.now()
    finished.value = true
    flushProgress()
    flushStats()
    trackStudyEnd({
      answered: stat.value.again + stat.value.hard + stat.value.good,
      good: stat.value.good,
      hard: stat.value.hard,
      again: stat.value.again,
      seconds: (endAt.value - startAt.value) / 1000
    })
    return
  }
  index.value += 1
  void playCurrent()
}

function undo() {
  const log = history.value.pop()
  if (!log) return
  const wasFinished = finished.value
  restore(log.file, log.prev)
  if (log.kind === 'new') stat.value.newDone = Math.max(0, stat.value.newDone - 1)
  else stat.value.reviewDone = Math.max(0, stat.value.reviewDone - 1)
  stat.value[log.grade] = Math.max(0, stat.value[log.grade] - 1)

  if (log.pushed) {
    const at = queue.value.findIndex((q, i) => i > index.value && q.file === log.file)
    if (at >= 0) {
      queue.value.splice(at, 1)
      stat.value.reviewTotal = Math.max(0, stat.value.reviewTotal - 1)
      repeatSet.delete(log.file)
    }
  }

  finished.value = false
  revealed.value = false
  // 结算页撤销时，卡片还停在最后一张，不能再往前退；学习中撤销才需要回退一格
  if (!wasFinished) index.value = Math.max(0, index.value - 1)
  stopWord()
}

/** 结算页「再学 20 个」：往今天的批次里追加，然后重新组队 */
function refill() {
  extendBatch(20)
  init()
}

/** 学完直接去小测，测完返回首页，不再回到结算页 */
function goQuiz() {
  flushProgress()
  uni.redirectTo({ url: '/pages/quiz/quiz?type=listen' })
}

function leave() {
  flushProgress()
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onLoad((options) => {
  const only = options?.only
  source.value = only === 'review' ? 'review' : only === 'wrong' ? 'wrong' : 'plan'
  init()
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/study/study'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onHide(() => {
  stopWord()
  flushProgress()
  flushStats()
})
onUnload(() => {
  stopWord()
  destroyAudio()
  flushProgress()
  flushStats()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
  display: flex;
  flex-direction: column;
}

.study {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
}

.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 32rpx 8rpx;
}
.bar-btn {
  font-size: 26rpx;
  color: #1b5e4b;
  padding: 8rpx 6rpx;
}
.bar-btn.disabled {
  color: #c4c8cc;
}
.bar-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.bar-share {
  margin: 0;
  padding: 8rpx 22rpx;
  height: auto;
  line-height: 1.4;
  font-size: 24rpx;
  color: #1b5e4b;
  background: #fff;
  border: 1rpx solid #d9ddd9;
  border-radius: 999rpx;
}
.bar-share::after {
  border: none;
}
.bar-mid {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.bar-tag {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  background: #fdf1e3;
  color: #b57a1e;
}
.bar-pos {
  font-size: 24rpx;
  color: #8a9298;
}

.progress {
  padding: 8rpx 32rpx 0;
}
.track {
  height: 8rpx;
  background: #e6e3da;
  border-radius: 999rpx;
  overflow: hidden;
}
.fill {
  height: 100%;
  background: #1b5e4b;
  border-radius: 999rpx;
  transition: width 0.25s;
}
.progress-text {
  display: block;
  margin-top: 12rpx;
  font-size: 20rpx;
  color: #a8aeb3;
}

.stage {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 24rpx 32rpx;
}

.card {
  width: 100%;
  min-height: 620rpx;
  padding: 36rpx 32rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 28rpx;
  box-shadow: 0 12rpx 32rpx rgba(27, 94, 75, 0.06);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
.card-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.kind {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #eef3f1;
  color: #5b7d70;
}
.kind.review {
  background: #fdf1e3;
  color: #b57a1e;
}
.badge {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #fbf1de;
  color: #b57a1e;
}

.word-wrap {
  margin-top: 56rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
}
.word {
  font-size: 76rpx;
  font-weight: 600;
  color: #20262b;
  letter-spacing: 1rpx;
  line-height: 1.2;
  text-align: center;
  word-break: break-word;
}
.phon-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.phon {
  font-size: 30rpx;
  color: #8a9298;
}
.speaker {
  font-size: 30rpx;
}

.audio-row {
  margin-top: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.audio-state {
  font-size: 20rpx;
  color: #b0b6bb;
}
.audio-state.fail {
  color: #c0392b;
}
.rate-chip {
  flex-shrink: 0;
  padding: 6rpx 16rpx;
  font-size: 20rpx;
  color: #1b5e4b;
  background: #eef3f1;
  border-radius: 999rpx;
}

.meaning {
  margin-top: 44rpx;
  padding-top: 32rpx;
  border-top: 1rpx dashed #e6e3da;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.meaning-line {
  font-size: 30rpx;
  line-height: 1.65;
  color: #3c434a;
}

.mask {
  margin-top: 44rpx;
  padding-top: 32rpx;
  border-top: 1rpx dashed #e6e3da;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
}
.mask-text {
  font-size: 26rpx;
  color: #b0b6bb;
}
.mask-sub {
  font-size: 20rpx;
  color: #c7ccd1;
}

.actions {
  display: flex;
  gap: 16rpx;
  padding: 16rpx 32rpx 40rpx;
}
.btn {
  flex: 1;
  height: 96rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
}
.btn.ghost {
  background: #fff;
  border: 1rpx solid #d9ddd9;
  color: #4a5057;
}
.btn.primary {
  background: #1b5e4b;
  color: #fff;
  font-weight: 500;
}
.btn-share {
  width: 100%;
  margin: 0;
  padding: 0;
  line-height: 1;
  font-size: 30rpx;
}
.btn-share::after {
  border: none;
}

.grade {
  flex: 1;
  height: 120rpx;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  border: 1rpx solid transparent;
}
.grade.again {
  background: #fbeeec;
  color: #c0392b;
}
.grade.hard {
  background: #fdf6e8;
  color: #b57a1e;
}
.grade.good {
  background: #1b5e4b;
  color: #fff;
}
.g-title {
  font-size: 30rpx;
  font-weight: 600;
}
.g-sub {
  font-size: 18rpx;
  opacity: 0.7;
}

.done {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx 60rpx;
}
.done-emoji {
  font-size: 88rpx;
}
.done-title {
  margin-top: 24rpx;
  font-size: 44rpx;
  font-weight: 600;
  color: #20262b;
}
.done-sub {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #8a9298;
  text-align: center;
  line-height: 1.6;
}
.done-grid {
  width: 100%;
  margin-top: 56rpx;
  display: flex;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 24rpx;
  padding: 28rpx 0;
}
.dg-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.dg-num {
  font-size: 40rpx;
  font-weight: 600;
  color: #1b5e4b;
}
.dg-label {
  font-size: 20rpx;
  color: #a8aeb3;
}
.done-time {
  margin-top: 24rpx;
  font-size: 22rpx;
  color: #a8aeb3;
}
.done-actions {
  width: 100%;
  margin-top: 56rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
</style>
