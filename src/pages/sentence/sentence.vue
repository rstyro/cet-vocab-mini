<template>
  <view class="page">
    <!-- 答题 -->
    <view v-if="!finished && current" class="quiz" :class="{ 'with-result': showResult }">
      <view class="bar">
        <text class="bar-title">{{ pageTitle }}</text>
        <text class="bar-pos">{{ index + 1 }} / {{ total }}</text>
      </view>

      <view class="progress">
        <view class="track">
          <view class="fill" :style="{ width: percent + '%' }" />
        </view>
      </view>

      <view class="tag-row">
        <text class="tag">{{ tagText }}</text>
        <text class="tag-hint">{{ hintText }}</text>
      </view>

      <view class="sentence-card">
        <view class="sentence-line">
          <text class="sen-text">{{ current.head }}</text>
          <view class="blank" :class="blankClass">{{ blankText }}</view>
          <text class="sen-text">{{ current.tail }}</text>
        </view>
      </view>

      <view class="options">
        <view
          v-for="(opt, i) in current.choices"
          :key="i"
          class="option"
          :class="optionClass(i)"
          @tap="choose(i)"
        >
          <text class="idx">{{ LETTERS[i] }}</text>
          <text class="opt-text">{{ opt }}</text>
        </view>
      </view>

      <view v-if="showResult" class="explain">
        <view class="ex-head">
          <text class="ex-word">{{ revealWord }}</text>
          <text v-if="phon" class="ex-phon">/{{ phon }}/</text>
          <view v-if="canSpeak" class="ex-play" @tap="speak">
            <wd-icon name="headset" size="28rpx" color="#1b5e4b" />
          </view>
          <text v-if="pickedText" class="ex-yours">你选的是 {{ pickedText }}</text>
        </view>
        <text v-if="mean" class="ex-mean">{{ mean }}</text>
        <text class="ex-trans">{{ current.item.translation }}</text>
        <text class="ex-note">{{ current.item.note }}</text>
      </view>

      <view class="foot">
        <text v-if="!showResult" class="foot-tip">{{ footTip }}</text>
      </view>

      <!-- 解析可能比一屏长，下一题固定在底部，省得每题都往下翻 -->
      <view v-if="showResult" class="action-bar">
        <text class="foot-hint" :class="{ ok: lastCorrect }">{{ footHint }}</text>
        <view class="next" @tap="next">{{ isLast ? '看结果' : '下一题 ›' }}</view>
      </view>
    </view>

    <!-- 成绩 -->
    <view v-else-if="finished && total > 0" class="done">
      <view class="done-badge">
        <wd-icon :name="accuracy >= 80 ? 'check-circle' : 'edit'" size="64rpx" color="#1b5e4b" />
      </view>
      <text class="done-title">正确率 {{ accuracy }}%</text>
      <text class="done-sub"
        >答对 {{ correctCount }} / {{ answered }} · 用时 {{ durationText }}</text
      >

      <view v-if="wrongs.length" class="wrongs">
        <text class="wrongs-title">答错的 {{ wrongs.length }} 题</text>
        <view v-for="w in wrongs" :key="w.id" class="wrong-row">
          <text class="wrong-word">{{ w.word }}</text>
          <text class="wrong-sentence">{{ w.sentence }}</text>
          <text class="wrong-mean">{{ w.note }}</text>
        </view>
      </view>

      <view class="done-actions">
        <view class="btn ghost" @tap="restart">再来一组</view>
        <view v-if="stats.wrong" class="btn ghost" @tap="restartWrong">重练错题 {{ stats.wrong }} 题</view>
        <button class="btn ghost btn-share" open-type="share">分享成绩</button>
        <view class="btn primary" @tap="leave">返回</view>
      </view>
    </view>

    <!-- 没有题 -->
    <view v-else class="empty">
      <view class="empty-icon">
        <wd-icon name="book" size="56rpx" color="#1b5e4b" />
      </view>
      <text class="empty-title">{{ reviewOnly ? '错题本里还没有题' : '题库没加载出来' }}</text>
      <text class="empty-sub">{{
        reviewOnly ? '先去练一组，答错的题会自动收进来' : '退出重进一下试试'
      }}</text>
      <view v-if="reviewOnly" class="btn primary" @tap="restart">去练一组</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import {
  SENTENCE_BATCH,
  buildSentenceQuiz,
  flushSentenceBook,
  gradeSentence,
  grammarStats,
  hasWord,
  rowOf,
  sentenceStats,
  type SentenceQuestion
} from '@/composables/useSentenceQuiz'
import { SENTENCE_TAG_TEXT, type SentenceTag } from '@/data/sentences'
import { flushProgress } from '@/composables/useProgress'
import { flushStats, trackQuiz } from '@/utils/analytics'
import { destroyAudio, playWord, stopWord } from '@/utils/audio'
import { formatDuration, normalizePhon, splitMeaning } from '@/utils/word'

const LETTERS = ['A', 'B', 'C', 'D']

/** 解析里释义最多显示多少字，长了会挤 */
const MEAN_MAX = 40

const questions = ref<SentenceQuestion[]>([])
const index = ref(0)
const picked = ref(-1)
const showResult = ref(false)
const lastCorrect = ref(false)
const correctCount = ref(0)
const answered = ref(0)
const wrongs = ref<{ id: string; word: string; sentence: string; note: string }[]>([])
const startedAt = ref(Date.now())
const finishedAt = ref(0)
const finished = ref(false)
const reviewOnly = ref(false)
/** 模式：空 = 句子认词，'grammar' = 语法结构（同一个页面，靠 ?tag= 区分） */
const modeTag = ref<SentenceTag | undefined>(undefined)

/** 成绩页与「重练错题」按钮都按当前模式的题量算，两种模式不串数 */
const stats = computed(() => (modeTag.value === 'grammar' ? grammarStats.value : sentenceStats.value))

const current = computed(() => questions.value[index.value])
const total = computed(() => questions.value.length)
const percent = computed(() => (total.value ? Math.round((index.value / total.value) * 100) : 0))
const accuracy = computed(() =>
  answered.value ? Math.round((correctCount.value / answered.value) * 100) : 0
)
const durationText = computed(() =>
  formatDuration(((finishedAt.value || Date.now()) - startedAt.value) / 1000)
)
const isGrammarMode = computed(() => modeTag.value === 'grammar')
const pageTitle = computed(() => {
  if (reviewOnly.value) return '错题重练'
  return isGrammarMode.value ? '语法结构' : '句子认词'
})
const tagText = computed(() => (current.value ? SENTENCE_TAG_TEXT[current.value.item.tag] : ''))
/** 词块题：空里填整个短语；语法题：空里填语法形式。两者都没有锚点词可查 */
const isPhrase = computed(() => current.value?.item.tag === 'phrase')
const isGrammar = computed(() => current.value?.item.tag === 'grammar')
const revealWord = computed(() => (current.value ? current.value.answerText : ''))
const blankText = computed(() => (showResult.value ? revealWord.value : '____'))
const blankClass = computed(() => ({ filled: showResult.value }))
const hintText = computed(() => {
  if (isGrammar.value) return '选出句子里正确的语法形式'
  return isPhrase.value ? '在句子里选出最合适的词块' : '在句子里选出最合适的词'
})
const pickedText = computed(() =>
  showResult.value && !lastCorrect.value && picked.value >= 0
    ? current.value?.choices[picked.value] ?? ''
    : ''
)
const wordRow = computed(() => (current.value ? rowOf(current.value.item.file) : undefined))
/** 有词库行才显示音标和释义：词块题指向锚点词但不该露出来，语法题压根没有词 */
const hasRow = computed(() => Boolean(wordRow.value))
const phon = computed(() => (hasRow.value ? normalizePhon(wordRow.value?.[1] ?? '') : ''))
const mean = computed(() => {
  if (!hasRow.value) return ''
  const first = splitMeaning(wordRow.value?.[2] ?? '')[0] ?? ''
  return first.length > MEAN_MAX ? `${first.slice(0, MEAN_MAX)}…` : first
})
const canSpeak = computed(() => Boolean(current.value && hasWord(current.value.item.file)))
const isLast = computed(() => index.value + 1 >= total.value)
const footHint = computed(() => {
  if (lastCorrect.value) return '答对了'
  // 语法题不写记忆盒，答错只会留在错题本里，别承诺「10 分钟后出现」
  return isGrammar.value ? '记一下，这题会留在错题本' : '记一下，10 分钟后还会出现'
})
const footTip = computed(() =>
  isGrammarMode.value ? '答错不要紧，这题会自动收进错题本' : '答错不要紧，这个词会自动进入复习队列'
)
const shareTitle = computed(() => {
  if (finished.value && total.value > 0) {
    return isGrammarMode.value
      ? `语法结构我答对了 ${accuracy.value}%`
      : `句子认词我答对了 ${accuracy.value}%`
  }
  return isGrammarMode.value
    ? '来练语法结构，非谓语和从句还分得清吗'
    : '来试试句子认词，四级词汇放在句子里还认得吗'
})
/** 分享卡片带上模式，好友点进来落在同一个模式 */
const sharePath = computed(() =>
  isGrammarMode.value ? '/pages/sentence/sentence?tag=grammar' : '/pages/sentence/sentence'
)

function optionClass(i: number) {
  if (!showResult.value) return ''
  if (i === current.value?.correctIndex) return 'right'
  if (i === picked.value) return 'wrong'
  return 'dim'
}

async function speak() {
  const row = wordRow.value
  if (!row) return
  try {
    await playWord(row)
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : '音频没加载出来，点一下重试'
    uni.showToast({ title: message, icon: 'none' })
  }
}

function choose(i: number) {
  if (showResult.value) return
  const question = current.value
  if (!question) return

  picked.value = i
  showResult.value = true
  answered.value += 1
  lastCorrect.value = gradeSentence(question, i)
  if (lastCorrect.value) correctCount.value += 1
  else {
    wrongs.value.push({
      id: question.item.id,
      word: question.answerText,
      sentence: question.item.sentence.replace('___', question.answerText),
      note: question.item.note
    })
  }
}

function next() {
  if (index.value + 1 >= total.value) {
    finishedAt.value = Date.now()
    finished.value = true
    flushProgress()
    flushSentenceBook()
    flushStats()
    trackQuiz({
      total: answered.value,
      correct: correctCount.value,
      type: 4,
      seconds: (finishedAt.value - startedAt.value) / 1000
    })
    return
  }
  index.value += 1
  picked.value = -1
  showResult.value = false
  lastCorrect.value = false
}

function start(onlyWrong = false) {
  stopWord()
  reviewOnly.value = onlyWrong
  const list = buildSentenceQuiz(SENTENCE_BATCH, onlyWrong, modeTag.value)
  questions.value = list
  index.value = 0
  picked.value = -1
  showResult.value = false
  lastCorrect.value = false
  correctCount.value = 0
  answered.value = 0
  wrongs.value = []
  startedAt.value = Date.now()
  finishedAt.value = 0
  finished.value = false
}

function restart() {
  start(false)
}

function restartWrong() {
  start(true)
}

function leave() {
  stopWord()
  flushProgress()
  flushSentenceBook()
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onLoad((options) => {
  // 首页两个入口共用一个页面：/pages/sentence/sentence?tag=grammar 进语法结构
  modeTag.value = options?.tag === 'grammar' ? 'grammar' : undefined
  if (modeTag.value) uni.setNavigationBarTitle({ title: '语法结构' })
  start(options?.review === '1')
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: sharePath.value
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onUnload(() => {
  stopWord()
  destroyAudio()
  flushProgress()
  flushSentenceBook()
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

.quiz {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
}
/* 答案解析可能撑满一屏，底部操作条改成 fixed，给内容留出垫底空间 */
.quiz.with-result {
  padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
}

.bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 24rpx 32rpx 8rpx;
}
.bar-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.bar-pos {
  font-size: 24rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}

.progress {
  padding: 12rpx 32rpx 0;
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

.tag-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 28rpx 32rpx 0;
}
.tag {
  font-size: 20rpx;
  font-weight: 600;
  color: #b57a1e;
  background: #fbf1de;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  letter-spacing: 1rpx;
}
.tag-hint {
  font-size: 20rpx;
  color: #a8aeb3;
}

.sentence-card {
  margin: 18rpx 32rpx 0;
  padding: 32rpx 30rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  box-shadow: 0 14rpx 34rpx rgba(24, 56, 44, 0.06);
}
.sentence-line {
  display: block;
  font-size: 34rpx;
  line-height: 2;
  color: #262c31;
  letter-spacing: 0.5rpx;
}
.sen-text {
  font-size: 34rpx;
  color: #262c31;
}
.blank {
  display: inline-block;
  min-width: 150rpx;
  padding: 0 6rpx;
  margin: 0 6rpx;
  text-align: center;
  font-size: 34rpx;
  font-weight: 600;
  color: transparent;
  border-bottom: 3rpx dashed #cfd8d3;
  border-radius: 2rpx;
}
.blank.filled {
  color: #1b5e4b;
  border-bottom-color: #1b5e4b;
  border-bottom-style: solid;
}

.options {
  padding: 26rpx 32rpx 0;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.option {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 24rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 22rpx;
  box-shadow: 0 8rpx 20rpx rgba(24, 56, 44, 0.035);
  transition: transform 0.15s ease;
}
.option:active {
  transform: scale(0.99);
}
.option.right {
  border-color: #1b5e4b;
  background: #eaf4ef;
  box-shadow: 0 10rpx 24rpx rgba(27, 94, 75, 0.12);
}
.option.wrong {
  border-color: #c0392b;
  background: #fbeeec;
  box-shadow: none;
}
.option.dim {
  opacity: 0.5;
  box-shadow: none;
}
.idx {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: #f2f0e9;
  color: #8a9298;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.option.right .idx {
  background: #1b5e4b;
  color: #fff;
}
.opt-text {
  flex: 1;
  font-size: 30rpx;
  color: #303640;
  letter-spacing: 0.5rpx;
}

.explain {
  margin: 24rpx 32rpx 0;
  padding: 26rpx;
  background: linear-gradient(180deg, #fbfdfb 0%, #f1f8f4 100%);
  border: 1rpx solid #e4eee8;
  border-radius: 26rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.ex-head {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  /* 词块题答案是整段短语，窄屏放不下时要能换行 */
  flex-wrap: wrap;
}
.ex-word {
  font-size: 36rpx;
  font-weight: 600;
  color: #1b5e4b;
  letter-spacing: 1rpx;
  min-width: 0;
}
.ex-phon {
  font-size: 24rpx;
  color: #97a09d;
}
.ex-play {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: #eaf2ee;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ex-yours {
  margin-left: auto;
  font-size: 22rpx;
  color: #c0392b;
}
.ex-mean {
  font-size: 26rpx;
  color: #303640;
  line-height: 1.6;
}
.ex-trans {
  font-size: 24rpx;
  color: #6b737a;
  line-height: 1.7;
}
.ex-note {
  font-size: 22rpx;
  color: #8a9298;
  line-height: 1.7;
}

.foot {
  margin-top: auto;
  padding: 24rpx 32rpx 44rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  min-height: 96rpx;
}
.foot-tip {
  font-size: 20rpx;
  color: #b0b6bb;
}
.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 20rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  background: rgba(246, 245, 241, 0.97);
  border-top: 1rpx solid #ece9e0;
  box-shadow: 0 -8rpx 24rpx rgba(24, 56, 44, 0.06);
}
.foot-hint {
  font-size: 24rpx;
  color: #c0392b;
}
.foot-hint.ok {
  color: #1b5e4b;
}
.next {
  padding: 18rpx 36rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  border-radius: 999rpx;
  box-shadow: 0 10rpx 22rpx rgba(27, 94, 75, 0.22);
}

.done {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 100rpx 32rpx 60rpx;
}
.done-badge {
  width: 148rpx;
  height: 148rpx;
  margin-bottom: 10rpx;
  border-radius: 48rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #dfeee7 100%);
  border: 1rpx solid #e3ece7;
  box-shadow: 0 16rpx 34rpx rgba(24, 56, 44, 0.09);
  display: flex;
  align-items: center;
  justify-content: center;
}
.done-title {
  margin-top: 20rpx;
  font-size: 44rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.done-sub {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: #8a9298;
}
.wrongs {
  width: 100%;
  margin-top: 40rpx;
  padding: 26rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 14rpx 34rpx rgba(24, 56, 44, 0.06);
}
.wrongs-title {
  font-size: 22rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}
.wrong-row {
  margin-top: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.wrong-word {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2529;
}
.wrong-sentence {
  font-size: 22rpx;
  color: #6b737a;
  line-height: 1.6;
}
.wrong-mean {
  font-size: 22rpx;
  color: #a8aeb3;
  line-height: 1.5;
}
.done-actions {
  width: 100%;
  margin-top: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.btn {
  height: 92rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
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
.btn-share {
  width: 100%;
  margin: 0;
  padding: 0;
  line-height: 1;
  font-size: 28rpx;
}
.btn-share::after {
  border: none;
}

.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  padding: 0 64rpx 120rpx;
}
.empty-icon {
  width: 132rpx;
  height: 132rpx;
  margin-bottom: 8rpx;
  border-radius: 40rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #dfeee7 100%);
  border: 1rpx solid #e3ece7;
  box-shadow: 0 14rpx 30rpx rgba(24, 56, 44, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-title {
  font-size: 36rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.empty-sub {
  font-size: 24rpx;
  color: #8a9298;
  text-align: center;
  line-height: 1.6;
}
.empty .btn {
  width: 100%;
  margin-top: 24rpx;
}
</style>
