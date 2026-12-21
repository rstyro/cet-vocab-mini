<template>
  <view class="page">
    <!-- 答题 -->
    <view v-if="!finished && current" class="quiz">
      <view class="bar">
        <text class="bar-title">{{ kindName }}</text>
        <text class="bar-pos">{{ index + 1 }} / {{ total }}</text>
      </view>

      <view class="progress">
        <view class="track">
          <view class="fill" :style="{ width: percent + '%' }" />
        </view>
      </view>

      <view class="prompt">
        <text class="prompt-hint">{{ current.hint }}</text>
        <text class="prompt-main" :class="{ word: current.kind === 'stress' }">{{
          current.prompt
        }}</text>
        <text v-if="current.sub" class="prompt-sub">{{ current.sub }}</text>
      </view>

      <view class="options">
        <view
          v-for="(opt, i) in current.options"
          :key="i"
          class="option"
          :class="optionClass(i)"
          @tap="choose(i)"
        >
          <text class="idx">{{ LETTERS[i] }}</text>
          <text class="opt-text">{{ opt.label }}</text>
          <view
            v-if="showResult && opt.row"
            class="opt-play"
            @tap.stop="speak(opt.row)"
          >
            <wd-icon name="play-circle" size="40rpx" color="#1b5e4b" />
          </view>
        </view>
      </view>

      <view v-if="showResult" class="reveal">
        <view class="reveal-row">
          <text class="reveal-word">{{ current.row[0] }}</text>
          <text class="reveal-phon">/{{ normalizePhon(current.row[1]) }}/</text>
          <view class="reveal-play" @tap="speak(current.row)">
            <wd-icon name="play-circle" size="44rpx" color="#1b5e4b" />
          </view>
        </view>
        <text class="reveal-explain">{{ current.explain }}</text>
      </view>

      <view class="foot">
        <template v-if="showResult">
          <text class="foot-hint" :class="{ ok: lastCorrect }">{{
            lastCorrect ? '答对了' : '答错了，这个音已记进薄弱音'
          }}</text>
          <view class="next" @tap="next">{{ isLast ? '看成绩' : '下一题 ›' }}</view>
        </template>
        <text v-else class="foot-tip">不确定就凭感觉选，答错才知道该补哪个音</text>
      </view>
    </view>

    <!-- 成绩 -->
    <view v-else-if="finished && total > 0" class="done">
      <wd-icon
        :name="accuracy >= 80 ? 'check-circle' : 'edit'"
        size="96rpx"
        color="#1b5e4b"
      />
      <text class="done-title">正确率 {{ accuracy }}%</text>
      <text class="done-sub">答对 {{ correctCount }} / {{ total }} · 用时 {{ durationText }}</text>

      <view v-if="weakTop.length" class="weak-card">
        <text class="weak-title">接下来该补的音</text>
        <view v-for="w in weakTop" :key="w.sym" class="weak-row">
          <text class="weak-sym">/{{ w.sym }}/</text>
          <view class="weak-main">
            <text class="weak-mouth">{{ w.mouth }}</text>
            <text class="weak-count">错过 {{ w.n }} 次</text>
          </view>
        </view>
      </view>

      <view class="done-actions">
        <view class="btn ghost" @tap="start">再来一组</view>
        <view class="btn ghost" @tap="goHall">去音标馆看看</view>
        <button class="btn ghost btn-share" open-type="share">分享成绩</button>
        <view class="btn primary" @tap="leave">返回</view>
      </view>
    </view>

    <!-- 出不了题 -->
    <view v-else class="empty">
      <view class="empty-icon">
        <wd-icon name="book" size="56rpx" color="#1b5e4b" />
      </view>
      <text class="empty-title">词库音标不够出题</text>
      <text class="empty-sub">至少要有 {{ MIN_PHON_QUIZ_WORDS }} 个带音标的词才能开闯关</text>
      <view class="btn primary" @tap="goHall">去音标馆</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import {
  buildPhonQuiz,
  MIN_PHON_QUIZ_WORDS,
  PHON_QUIZ_COUNT,
  type PhonQuizQuestion
} from '@/composables/usePhoneticQuiz'
import { flushPhonetic, recordWeak, weakTop } from '@/composables/usePhonetic'
import { destroyAudio, playWord, stopWord } from '@/utils/audio'
import type { WordRow } from '@/utils/audio'
import { formatDuration, normalizePhon } from '@/utils/word'

const LETTERS = ['A', 'B', 'C', 'D']

const KIND_NAMES: Record<string, string> = {
  read: '看音标选词',
  find: '找不同音',
  stress: '数重音位'
}

const questions = ref<PhonQuizQuestion[]>([])
const index = ref(0)
/** 当前题的选项下标，-1 表示还没作答 */
const chosen = ref(-1)
const finished = ref(false)
const correctCount = ref(0)
const startedAt = ref(Date.now())
const usedSeconds = ref(0)

const current = computed(() => questions.value[index.value] ?? null)
const total = computed(() => questions.value.length)
const showResult = computed(() => chosen.value >= 0)
const isLast = computed(() => index.value + 1 >= total.value)
const lastCorrect = computed(() => current.value?.options[chosen.value]?.right === true)
const percent = computed(() => {
  if (!total.value) return 0
  const done = index.value + (showResult.value ? 1 : 0)
  return Math.round((done / total.value) * 100)
})
const accuracy = computed(() =>
  total.value ? Math.round((correctCount.value / total.value) * 100) : 0
)
const kindName = computed(() => KIND_NAMES[current.value?.kind ?? 'read'] ?? '拼读')
const durationText = computed(() => formatDuration(usedSeconds.value))

function optionClass(i: number): string {
  if (!showResult.value) return ''
  const opt = current.value?.options[i]
  if (!opt) return ''
  if (opt.right) return 'right'
  return i === chosen.value ? 'wrong' : 'dim'
}

function choose(i: number) {
  if (showResult.value) return
  chosen.value = i
  const opt = current.value?.options[i]
  if (opt?.right) {
    correctCount.value += 1
    return
  }
  // 答错把责任音记到薄弱音上，背单词时会提示口型
  const target = current.value?.target
  if (target) recordWeak(target)
}

function next() {
  if (isLast.value) {
    usedSeconds.value = Math.round((Date.now() - startedAt.value) / 1000)
    finished.value = true
    flushPhonetic()
    return
  }
  index.value += 1
  chosen.value = -1
}

function start() {
  questions.value = buildPhonQuiz(PHON_QUIZ_COUNT)
  index.value = 0
  chosen.value = -1
  finished.value = false
  correctCount.value = 0
  startedAt.value = Date.now()
  usedSeconds.value = 0
}

function speak(row: WordRow) {
  void playWord(row).catch((err: Error) =>
    uni.showToast({ title: err?.message || '音频没加载出来', icon: 'none' })
  )
}

function goHall() {
  uni.redirectTo({
    url: '/pages/phonetic/phonetic',
    fail: () => uni.navigateBack()
  })
}

function leave() {
  stopWord()
  flushPhonetic()
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

const shareTitle = computed(() => {
  if (finished.value && total.value) {
    return `音标拼读拿了 ${accuracy.value}%（${correctCount.value}/${total.value}），来试试易混音`
  }
  return '看音标选词、找不同音、数重音位，10 题练一遍英语音标'
})

onLoad(() => {
  start()
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/phonetic/quiz'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onHide(() => {
  stopWord()
  flushPhonetic()
})

onUnload(() => {
  stopWord()
  destroyAudio()
  flushPhonetic()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
  padding: 24rpx 24rpx calc(40rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.quiz {
  display: flex;
  flex-direction: column;
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 8rpx 0;
}
.bar-title {
  font-size: 24rpx;
  color: #5b7d70;
  background: #eaf2ee;
  border-radius: 999rpx;
  padding: 6rpx 18rpx;
}
.bar-pos {
  font-size: 22rpx;
  color: #8a9298;
}
.progress {
  margin-top: 20rpx;
}
.track {
  height: 10rpx;
  background: #ece9e0;
  border-radius: 999rpx;
  overflow: hidden;
}
.fill {
  height: 100%;
  min-width: 12rpx;
  background: linear-gradient(90deg, #1b5e4b 0%, #2f7f66 100%);
  border-radius: 999rpx;
  transition: width 0.25s;
}

.prompt {
  margin-top: 28rpx;
  padding: 48rpx 28rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 32rpx;
  box-shadow: 0 18rpx 44rpx rgba(24, 56, 44, 0.07);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
}
.prompt-hint {
  font-size: 22rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}
.prompt-main {
  font-size: 60rpx;
  font-weight: 600;
  color: #1b5e4b;
  line-height: 1.25;
  letter-spacing: 2rpx;
  text-align: center;
}
.prompt-main.word {
  font-size: 56rpx;
  color: #1f2529;
}
.prompt-sub {
  font-size: 26rpx;
  color: #6b7379;
}

.options {
  margin-top: 28rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.option {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 28rpx 24rpx;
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
  background: #eaf4ef;
  border-color: #1b5e4b;
  box-shadow: 0 10rpx 24rpx rgba(27, 94, 75, 0.12);
}
.option.wrong {
  background: #fbeeec;
  border-color: #c0392b;
  box-shadow: none;
}
.option.dim {
  opacity: 0.5;
  box-shadow: none;
}
.idx {
  width: 44rpx;
  height: 44rpx;
  flex-shrink: 0;
  border-radius: 50%;
  background: #f2f0e9;
  color: #8a9298;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.option.right .idx {
  background: #1b5e4b;
  color: #fff;
}
.option.wrong .idx {
  background: #c0392b;
  color: #fff;
}
.opt-text {
  flex: 1;
  min-width: 0;
  font-size: 30rpx;
  color: #303640;
}
.opt-play {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.reveal {
  margin-top: 24rpx;
  padding: 26rpx 24rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 24rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.reveal-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}
.reveal-word {
  font-size: 32rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.reveal-phon {
  flex: 1;
  font-size: 24rpx;
  color: #5b7d70;
}
.reveal-play {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}
.reveal-explain {
  font-size: 23rpx;
  line-height: 1.6;
  color: #6b737a;
}

.foot {
  margin-top: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}
.foot-tip {
  font-size: 22rpx;
  color: #a8aeb3;
}
.foot-hint {
  flex: 1;
  font-size: 22rpx;
  color: #c0392b;
}
.foot-hint.ok {
  color: #1b5e4b;
}
.next {
  flex-shrink: 0;
  padding: 18rpx 40rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  border-radius: 999rpx;
  box-shadow: 0 10rpx 22rpx rgba(27, 94, 75, 0.22);
}

/* 成绩 */
.done {
  padding: 48rpx 8rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.done-title {
  margin-top: 20rpx;
  font-size: 44rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.done-sub {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #8a9298;
}

.weak-card {
  width: 100%;
  margin-top: 32rpx;
  padding: 26rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 14rpx 34rpx rgba(24, 56, 44, 0.06);
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  box-sizing: border-box;
}
.weak-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #b57a1e;
  letter-spacing: 1rpx;
}
.weak-row {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}
.weak-sym {
  flex-shrink: 0;
  font-size: 30rpx;
  font-weight: 600;
  color: #1b5e4b;
}
.weak-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}
.weak-mouth {
  font-size: 23rpx;
  line-height: 1.5;
  color: #4a5057;
}
.weak-count {
  font-size: 20rpx;
  color: #a8aeb3;
}

.done-actions {
  width: 100%;
  margin-top: 36rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.btn {
  height: 92rpx;
  border-radius: 24rpx;
  font-size: 28rpx;
  letter-spacing: 1rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn.ghost {
  background: #fff;
  border: 1rpx solid #ece8de;
  color: #1b5e4b;
  box-shadow: 0 8rpx 20rpx rgba(24, 56, 44, 0.035);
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
  line-height: normal;
  box-sizing: border-box;
}
.btn-share::after {
  border: none;
}

/* 空状态 */
.empty {
  padding: 120rpx 32rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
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
  font-size: 32rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.empty-sub {
  font-size: 22rpx;
  color: #8a9298;
  text-align: center;
  line-height: 1.6;
  margin-bottom: 16rpx;
}
</style>
