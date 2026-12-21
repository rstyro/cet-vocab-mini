<template>
  <view class="page">
    <!-- 学习卡片 -->
    <view v-if="!finished" class="study">
      <view class="bar">
        <view class="bar-left">
          <text v-if="sourceTag" class="bar-tag">{{ sourceTag }}</text>
          <text class="bar-pos">{{ index + 1 }} / {{ total }}</text>
        </view>
        <text class="bar-btn" :class="{ disabled: !history.length }" @tap="undo">撤销</text>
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
            <text v-if="tagText(current.row[3])" class="tag">{{ tagText(current.row[3]) }}</text>
          </view>

          <view class="word-wrap" @tap="speak">
            <text class="word">{{ current.row[0] }}</text>
            <view class="phon-row">
              <text class="phon">/{{ normalizePhon(current.row[1]) }}/</text>
              <wd-icon class="speaker" name="play-circle" size="32rpx" color="#1b5e4b" />
            </view>
          </view>

          <view class="audio-row">
            <text class="audio-state" :class="audioState">
              {{ audioHint }}
            </text>
            <text class="audio-state">· {{ packageAudioStateText }}</text>
            <text class="rate-chip" @tap="cycleRate">语速 {{ rateLabel() }}</text>
          </view>

          <view v-if="revealed && weakTip" class="phon-tip">
            <text class="phon-tip-sym">/{{ weakTip.sym }}/</text>
            <text class="phon-tip-text">{{ weakTip.mouth }}</text>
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

    <!-- 结算 / 空状态 -->
    <view v-else class="done">
      <view class="result-head">
        <view class="badge">
          <view class="badge-ring" />
          <view class="badge-core" :class="{ ok: hasTask }">
            <wd-icon
              :name="hasTask ? 'check-circle' : 'book'"
              size="52rpx"
              color="#1b5e4b"
            />
          </view>
          <view v-if="!hasTask" class="badge-dot" />
        </view>
        <text class="result-title">{{ doneTitle }}</text>
        <text class="result-sub">{{ doneSub }}</text>
      </view>

      <view v-if="hasTask" class="stat-card">
        <view class="stat-grid">
          <view class="sg-item">
            <text class="sg-num">{{ stat.newDone }}</text>
            <text class="sg-label">新词</text>
          </view>
          <view class="sg-item">
            <text class="sg-num">{{ stat.reviewDone }}</text>
            <text class="sg-label">复习</text>
          </view>
          <view class="sg-item">
            <text class="sg-num">{{ stat.good + stat.hard }}</text>
            <text class="sg-label">认得</text>
          </view>
          <view class="sg-item">
            <text class="sg-num warn">{{ stat.again }}</text>
            <text class="sg-label">回炉</text>
          </view>
        </view>
        <view class="stat-foot">
          <text class="stat-foot-item">用时 {{ durationText }}</text>
        </view>
      </view>

      <!-- 空状态主行动：一个明确的去处，而不是并排的按钮 -->
      <view v-if="!hasTask" class="cta" @tap="goQuiz">
        <view class="cta-icon">
          <wd-icon name="headset" size="40rpx" color="#1b5e4b" />
        </view>
        <view class="cta-main">
          <text class="cta-title">做 10 题听音辨词</text>
          <text class="cta-sub">用学过的词测一遍，答错自动进复习</text>
        </view>
        <wd-icon
          class="cta-arrow"
          name="right"
          size="32rpx"
          color="rgba(255, 255, 255, 0.55)"
        />
      </view>

      <view class="tiles">
        <view v-if="hasTask" class="tile" @tap="goQuiz">
          <view class="tile-icon">
            <wd-icon name="headset" size="32rpx" color="#1b5e4b" />
          </view>
          <view class="tile-main">
            <text class="tile-title">做 10 题</text>
            <text class="tile-sub">听音辨词</text>
          </view>
        </view>
        <view v-if="source === 'plan'" class="tile" @tap="refill">
          <view class="tile-icon">
            <wd-icon name="book" size="32rpx" color="#1b5e4b" />
          </view>
          <view class="tile-main">
            <text class="tile-title">再学 20 个</text>
            <text class="tile-sub">{{ hasTask ? '趁热多学一批' : '提前多背一批' }}</text>
          </view>
        </view>
        <button class="tile tile-share" open-type="share">
          <view class="tile-icon">
            <wd-icon name="share-alt" size="32rpx" color="#1b5e4b" />
          </view>
          <view class="tile-main">
            <text class="tile-title">分享成果</text>
            <text class="tile-sub">生成打卡卡片</text>
          </view>
        </button>
      </view>

      <view class="done-foot">
        <text v-if="hasTask && history.length" class="foot-link" @tap="undo">撤销上一张</text>
        <view v-if="hasTask" class="btn primary" @tap="leave">返回首页</view>
        <text v-else class="foot-link" @tap="leave">返回首页</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import type { Grade, WordMemory } from '@/composables/useProgress'
import { answer, flushProgress, memories, restore } from '@/composables/useProgress'
import { weakHint } from '@/composables/usePhonetic'
import { buildSession, buildWrongSession, extendBatch, refreshPlan } from '@/composables/usePlan'
import { glossOf } from '@/composables/useQuiz'
import { tagText } from '@/composables/useVocab'
import { flushStats, trackAnswer, trackStudyEnd, trackStudyStart } from '@/utils/analytics'
import {
  cycleAudioRate,
  destroyAudio,
  packageAudioStateText,
  playWord,
  preloadAudioFiles,
  rateLabel,
  stopWord,
  warmupAudio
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
/** 这个词里有拼读闯关练错过的音，就顺手提示一下口型 */
const weakTip = computed(() => (current.value ? weakHint(current.value.row[1]) : null))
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
const shareTitle = computed(() => {
  if (finished.value && hasTask.value) {
    return `我在词汇速记学完了 ${stat.value.newDone + stat.value.reviewDone} 个四级词`
  }
  const row = current.value?.row
  if (row) return `四级词汇 · ${row[0]} ${glossOf(row)}`
  return '词汇速记 · 四级词汇速记'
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
    // 开局就把首张所在分包的播放器和前几个词先备好，省掉第一次点击的等待
    void warmupAudio(
      session[0].row[5],
      session.slice(0, 4).map((i) => i.row[4])
    )
    void playCurrent()
  }
}

/** 本轮里属于某个包、且还没播到的音频文件名（用于提前落盘） */
function pendingFilesOf(pkg: number, file: string): string[] {
  const files: string[] = []
  for (let i = index.value + 1; i < queue.value.length; i++) {
    const row = queue.value[i].row
    if (row[5] === pkg && row[4] !== file) files.push(row[4])
  }
  return files
}

async function playCurrent() {
  const item = current.value
  if (!item) return
  audioState.value = 'loading'
  try {
    await playWord(item.row)
    audioState.value = 'ready'
  } catch (err) {
    audioState.value = 'fail'
    const message = err instanceof Error && err.message ? err.message : '音频没加载出来，点词重试'
    uni.showToast({ title: message, icon: 'none' })
  }
  // 首播之后再批量落盘本包剩下的词（后台小批搬，不抢当前这一下的 IO）
  preloadAudioFiles(item.row[5], pendingFilesOf(item.row[5], item.row[4]))
  // 下一张如果换了包：包下载、播放器注入、文件落盘一起提前做掉
  const next = queue.value[index.value + 1]
  if (next) void warmupAudio(next.row[5], [next.row[4]])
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
  padding: 28rpx 32rpx 10rpx;
}
.bar-btn {
  font-size: 26rpx;
  color: #1b5e4b;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
  background: #eaf2ee;
}
.bar-btn.disabled {
  color: #c4c8cc;
  background: #f1efe8;
}
.bar-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.bar-tag {
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #fdf1e3;
  color: #b57a1e;
  letter-spacing: 1rpx;
}
.bar-pos {
  font-size: 24rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}

.progress {
  padding: 8rpx 32rpx 0;
}
.track {
  height: 10rpx;
  background: #ece9e0;
  border-radius: 999rpx;
  overflow: hidden;
}
.fill {
  height: 100%;
  background: linear-gradient(90deg, #1b5e4b 0%, #2f7f66 100%);
  border-radius: 999rpx;
  transition: width 0.25s;
}
.progress-text {
  display: block;
  margin-top: 14rpx;
  font-size: 20rpx;
  color: #a8aeb3;
  letter-spacing: 1rpx;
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
  border: 1rpx solid #ece8de;
  border-radius: 32rpx;
  box-shadow: 0 18rpx 44rpx rgba(24, 56, 44, 0.07);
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
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #eef3f1;
  color: #4c7166;
  letter-spacing: 1rpx;
}
.kind.review {
  background: #fdf1e3;
  color: #b57a1e;
}
.tag {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #fbf1de;
  color: #b57a1e;
  letter-spacing: 1rpx;
}

.word-wrap {
  margin-top: 56rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
}
.word {
  font-size: 78rpx;
  font-weight: 600;
  color: #1f2529;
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
  color: #97a09d;
  letter-spacing: 1rpx;
}
.speaker {
  flex-shrink: 0;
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
  padding: 8rpx 18rpx;
  font-size: 20rpx;
  font-weight: 600;
  color: #1b5e4b;
  background: #eaf2ee;
  border-radius: 999rpx;
}

.phon-tip {
  margin-top: 28rpx;
  padding: 18rpx 22rpx;
  background: #fdf6e8;
  border: 1rpx solid #f4e4c6;
  border-radius: 18rpx;
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}
.phon-tip-sym {
  flex-shrink: 0;
  font-size: 26rpx;
  font-weight: 600;
  color: #b57a1e;
}
.phon-tip-text {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  line-height: 1.55;
  color: #8a6a2a;
}

.meaning {
  flex: 1;
  justify-content: center;
  margin-top: 36rpx;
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
  flex: 1;
  justify-content: center;
  margin-top: 36rpx;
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
  padding: 16rpx 32rpx 44rpx;
}
.btn {
  flex: 1;
  height: 96rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  letter-spacing: 1rpx;
}
.btn.ghost {
  background: #fff;
  border: 1rpx solid #ece8de;
  color: #4a5057;
  box-shadow: 0 8rpx 20rpx rgba(24, 56, 44, 0.04);
}
.btn.primary {
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
}
.grade {
  flex: 1;
  height: 124rpx;
  border-radius: 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 1rpx solid transparent;
  transition: transform 0.15s ease;
}
.grade:active {
  transform: scale(0.98);
}
.grade.again {
  background: #fdf1ef;
  border-color: #f6ded9;
  color: #c0392b;
}
.grade.hard {
  background: #fdf6e8;
  border-color: #f4e4c6;
  color: #b57a1e;
}
.grade.good {
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
}
.g-title {
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.g-sub {
  font-size: 18rpx;
  opacity: 0.72;
}

.done {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 88rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
}

/* 状态头：虚线外圈 + 白底图标 + 强调色小圆点 */
.result-head {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.badge {
  position: relative;
  width: 176rpx;
  height: 176rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.badge-ring {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  border: 1rpx dashed #ddd8c9;
  border-radius: 50%;
  box-sizing: border-box;
}
.badge-core {
  width: 116rpx;
  height: 116rpx;
  border-radius: 50%;
  background: #fff;
  border: 1rpx solid #ece8de;
  box-shadow: 0 14rpx 30rpx rgba(24, 56, 44, 0.09);
  display: flex;
  align-items: center;
  justify-content: center;
}
.badge-core.ok {
  background: linear-gradient(160deg, #f2f8f4 0%, #e3efe9 100%);
}
.badge-dot {
  position: absolute;
  right: 16rpx;
  top: 14rpx;
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background: #f2d27a;
  border: 4rpx solid #f6f5f1;
  box-sizing: border-box;
}
.result-title {
  margin-top: 30rpx;
  font-size: 42rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: #20262b;
}
.result-sub {
  margin-top: 16rpx;
  max-width: 560rpx;
  font-size: 24rpx;
  line-height: 1.65;
  color: #8a9298;
  text-align: center;
}

/* 学完后的数据卡 */
.stat-card {
  margin-top: 48rpx;
  padding: 30rpx 0 22rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  box-shadow: 0 14rpx 34rpx rgba(24, 56, 44, 0.06);
}
.stat-grid {
  display: flex;
}
.sg-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.sg-num {
  font-size: 40rpx;
  font-weight: 600;
  color: #1b5e4b;
}
.sg-num.warn {
  color: #c0392b;
}
.sg-label {
  font-size: 20rpx;
  color: #a8aeb3;
}
.stat-foot {
  margin: 22rpx 28rpx 0;
  padding-top: 20rpx;
  border-top: 1rpx dashed #ece9e0;
  display: flex;
  justify-content: center;
}
.stat-foot-item {
  font-size: 22rpx;
  color: #a8aeb3;
}

/* 空状态主行动卡 */
.cta {
  margin-top: 48rpx;
  padding: 26rpx;
  display: flex;
  align-items: center;
  gap: 22rpx;
  background: linear-gradient(140deg, #174a3c 0%, #1b5e4b 52%, #2b7a62 100%);
  border-radius: 28rpx;
  box-shadow: 0 18rpx 36rpx rgba(27, 94, 75, 0.22);
}
.cta:active {
  opacity: 0.92;
}
.cta-icon {
  flex-shrink: 0;
  width: 84rpx;
  height: 84rpx;
  border-radius: 24rpx;
  background: linear-gradient(160deg, #f8e2a6 0%, #f2d27a 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.cta-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.cta-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #fff;
}
.cta-sub {
  font-size: 20rpx;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.7);
}
.cta-arrow {
  flex-shrink: 0;
  padding-right: 4rpx;
}

/* 次级操作：两列小卡，落单时自动占满一行 */
.tiles {
  margin-top: 48rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
}
.cta + .tiles {
  margin-top: 20rpx;
}
.tile {
  flex: 1 1 calc(50% - 10rpx);
  min-width: calc(50% - 10rpx);
  box-sizing: border-box;
  margin: 0;
  padding: 24rpx 22rpx;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 10rpx 24rpx rgba(24, 56, 44, 0.045);
  line-height: 1.4;
}
.tile:active {
  background: #fbfaf6;
}
/* 落单的次级操作改成横排，避免整行卡片里大片留白 */
.tile:last-child:nth-child(odd) {
  flex-basis: 100%;
  min-width: 100%;
  flex-direction: row;
  align-items: center;
  gap: 20rpx;
}
.tile:last-child:nth-child(odd) .tile-icon {
  margin-bottom: 0;
}
.tile-main {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.tile:last-child:nth-child(odd) .tile-main {
  flex: 1;
}
.tile-icon {
  width: 64rpx;
  height: 64rpx;
  margin-bottom: 4rpx;
  border-radius: 20rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #e3efe9 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.tile-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #20262b;
}
.tile-sub {
  font-size: 20rpx;
  color: #a8aeb3;
}
.tile-share {
  width: auto;
  font-size: inherit;
  color: inherit;
  text-align: left;
}
.tile-share::after {
  border: none;
}

.done-foot {
  margin-top: 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}
.foot-link {
  padding: 10rpx 24rpx;
  font-size: 24rpx;
  color: #8a9298;
}
.done-foot .btn.primary {
  width: 100%;
  flex: none;
}
</style>
