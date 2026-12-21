<template>
  <view class="page">
    <!-- 进度 -->
    <view class="hero">
      <view class="hero-row">
        <view class="hero-main">
          <text class="hero-num">{{ learnedCount }}</text>
          <text class="hero-total">/ {{ total }} 个音标</text>
        </view>
        <text class="hero-pct">{{ percent }}%</text>
      </view>
      <view class="bar">
        <view class="bar-fill" :style="{ width: percent + '%' }" />
      </view>
      <text class="hero-sub"
        >48 个音标不用全啃，先分清易混的那几组。点开一个音，下面配的都是你正在背的词。</text
      >
    </view>

    <view class="body">
      <!-- 拼读闯关 -->
      <view class="entry" @tap="goQuiz">
        <view class="entry-main">
          <view class="entry-head">
            <text class="entry-title">拼读闯关</text>
            <text class="entry-badge">10 题</text>
          </view>
          <text class="entry-desc">看音标选词 · 找不同音 · 数重音位</text>
          <text v-if="weakTop.length" class="entry-weak"
            >最近练错：{{ weakText }}</text
          >
        </view>
        <text class="entry-go">开始 ›</text>
      </view>

      <!-- 分组宫格 -->
      <view v-for="g in PHONEME_GROUPS" :key="g.key" class="section">
        <view class="sec-head">
          <text class="sec-title">{{ g.name }}</text>
          <text class="sec-desc">{{ g.desc }}</text>
          <text class="sec-count">{{ groupOf(g.key).length }}</text>
        </view>
        <view class="grid">
          <view
            v-for="p in groupOf(g.key)"
            :key="p.sym"
            class="cell"
            :class="{ on: isLearned(p.sym) }"
            @tap="open(p)"
          >
            <text class="cell-sym">{{ p.sym }}</text>
            <text class="cell-cn">{{ p.chinese }}</text>
            <view v-if="isLearned(p.sym)" class="cell-dot" />
          </view>
        </view>
      </view>
    </view>

    <!-- 音标详情 -->
    <wd-popup v-model="detailOpen" position="bottom" custom-style="background: transparent;">
      <view v-if="active" class="detail">
        <view class="d-head">
          <view class="d-sym-wrap">
            <view class="d-sym-line">
              <text class="d-sym">/{{ active.sym }}/</text>
            </view>
            <text class="d-cn">{{ active.chinese }}</text>
          </view>
          <view class="d-close" @tap="detailOpen = false">
            <wd-icon name="close" size="24rpx" color="#8a9298" />
          </view>
        </view>

        <view class="d-mouth">
          <text class="d-label">怎么发</text>
          <text class="d-text">{{ active.mouth }}</text>
        </view>

        <view v-if="active.trap" class="d-trap">
          <text class="d-label warn">注意</text>
          <text class="d-text">{{ active.trap }}</text>
        </view>

        <view v-if="active.pair" class="d-pair">
          <text class="d-label">清浊配对</text>
          <view class="d-pair-row">
            <text class="pair-chip on">/{{ active.sym }}/</text>
            <text class="pair-arrow">↔</text>
            <text class="pair-chip" @tap="openSym(active.pair)">/{{ active.pair }}/</text>
          </view>
        </view>

        <view v-if="active.pairs && active.pairs.length" class="d-block">
          <text class="d-label">易混对比</text>
          <view class="pair-list">
            <view v-for="(pair, i) in active.pairs" :key="i" class="pair-item">
              <text class="pair-word">{{ pair[0] }}</text>
              <text class="pair-vs">vs</text>
              <text class="pair-word">{{ pair[1] }}</text>
            </view>
          </view>
        </view>

        <view class="d-block">
          <view class="d-label-row">
            <text class="d-label">词库里的例词</text>
            <text class="d-hit">含这个音 {{ hitsOf(active.sym) }} 词</text>
          </view>
          <view class="word-list">
            <view
              v-for="row in wordsOf(active.sym)"
              :key="row[4]"
              class="word-item"
              :class="{ playing: playingId === row[4] }"
              @tap="speak(row)"
            >
              <view class="word-main">
                <text class="word-text">{{ row[0] }}</text>
                <text class="word-phon">/{{ normalizePhon(row[1]) }}/</text>
              </view>
              <wd-icon class="word-play" name="play-circle" size="40rpx" color="#1b5e4b" />
            </view>
            <text v-if="!wordsOf(active.sym).length" class="word-empty"
              >词库里暂时没有含这个音的词</text
            >
          </view>
        </view>

        <view class="d-btn" :class="{ done: isLearned(active.sym) }" @tap="toggleLearned(active.sym)">
          {{ isLearned(active.sym) ? '已学会（点一下取消）' : '这个音我学会了' }}
        </view>
      </view>
    </wd-popup>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { PHONEME_COUNT, PHONEME_GROUPS, PHONEMES, type Phoneme, type PhonemeGroup } from '@/data/phonemes'
import { flushPhonetic, hitsOf, isLearned, learnedCount, markLearned, weakTop, wordsOf } from '@/composables/usePhonetic'
import { destroyAudio, playWord, stopWord } from '@/utils/audio'
import type { WordRow } from '@/utils/audio'
import { normalizePhon } from '@/utils/word'

const total = PHONEME_COUNT
const detailOpen = ref(false)
/** 当前打开详情的音素；切配对音素时直接替换，弹层不闪 */
const active = ref<Phoneme | null>(null)

const percent = computed(() =>
  total ? Math.round((learnedCount.value / total) * 100) : 0
)

function groupOf(key: PhonemeGroup): Phoneme[] {
  return PHONEMES.filter((p) => p.group === key)
}

function open(p: Phoneme) {
  active.value = p
  detailOpen.value = true
}

/** 从清浊配对跳到另一个音素 */
function openSym(sym?: string) {
  if (!sym) return
  const next = PHONEMES.find((p) => p.sym === sym)
  if (next) {
    active.value = next
  }
}

/** 正在播的例词（row[4] 是音频文件名，唯一），用来给例词行一个播放中的状态 */
const playingId = ref('')

function speak(row: WordRow) {
  playingId.value = row[4]
  const done = () => {
    if (playingId.value === row[4]) playingId.value = ''
  }
  playWord(row).then(done, (err: Error) => {
    done()
    uni.showToast({ title: err?.message || '音频没加载出来', icon: 'none' })
  })
}

/** 练错过的音，一行显示完 */
const weakText = computed(() => weakTop.value.map((w) => `/${w.sym}/`).join(' '))

function goQuiz() {
  stopWord()
  flushPhonetic()
  uni.navigateTo({ url: '/pages/phonetic/quiz' })
}

function toggleLearned(sym: string) {
  const next = !isLearned(sym)
  markLearned(sym, next)
  uni.showToast({ title: next ? '已记录，继续下一个' : '已取消', icon: 'none' })
}

const shareTitle = computed(() => {
  if (learnedCount.value > 0) {
    return `我已经拿下 ${learnedCount.value} 个音标了，来练练易混音`
  }
  return '英语 48 个音标，配着你正在背的词一起学'
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/phonetic/phonetic'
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
  padding-bottom: 60rpx;
  background: #f6f5f1;
}

.hero {
  position: relative;
  padding: 40rpx 32rpx 44rpx;
  background: linear-gradient(158deg, #174a3c 0%, #1b5e4b 52%, #2f7f66 100%);
  border-bottom-left-radius: 44rpx;
  border-bottom-right-radius: 44rpx;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.hero::after {
  content: '';
  position: absolute;
  top: -90rpx;
  right: -70rpx;
  width: 280rpx;
  height: 280rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(242, 210, 122, 0.24) 0%, rgba(242, 210, 122, 0) 70%);
}
.hero-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.hero-main {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}
.hero-num {
  font-size: 60rpx;
  font-weight: 600;
  color: #f8ecd0;
  line-height: 1.05;
  letter-spacing: 1rpx;
}
.hero-total {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.75);
}
.hero-pct {
  font-size: 26rpx;
  color: #f2d27a;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.bar {
  height: 10rpx;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999rpx;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #f8e2a6 0%, #f2d27a 100%);
  border-radius: 999rpx;
  transition: width 0.3s;
}
.hero-sub {
  font-size: 22rpx;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.72);
}

.body {
  padding: 24rpx 24rpx 0;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.entry {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 26rpx 24rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-left: 6rpx solid #1b5e4b;
  border-radius: 26rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.05);
}
.entry:active {
  background: #fbfaf6;
}
.entry-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.entry-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.entry-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.entry-badge {
  font-size: 18rpx;
  font-weight: 600;
  color: #b57a1e;
  background: #fbf1de;
  border-radius: 999rpx;
  padding: 4rpx 14rpx;
  letter-spacing: 1rpx;
}
.entry-desc {
  font-size: 21rpx;
  color: #8a9298;
}
.entry-weak {
  font-size: 21rpx;
  color: #c0392b;
}
.entry-go {
  flex-shrink: 0;
  padding: 12rpx 24rpx;
  font-size: 24rpx;
  color: #1b5e4b;
  font-weight: 600;
  letter-spacing: 1rpx;
  background: #eaf2ee;
  border-radius: 999rpx;
}

.section {
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  padding: 26rpx 20rpx 14rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.045);
}
.sec-head {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  padding: 0 4rpx 18rpx;
}
.sec-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.sec-desc {
  flex: 1;
  font-size: 20rpx;
  color: #a8aeb3;
}
.sec-count {
  font-size: 20rpx;
  font-weight: 600;
  color: #b57a1e;
  background: #fbf1de;
  border-radius: 999rpx;
  padding: 4rpx 14rpx;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.cell {
  width: calc((100% - 36rpx) / 4);
  box-sizing: border-box;
  padding: 18rpx 6rpx 16rpx;
  border: 1rpx solid #efece3;
  border-radius: 20rpx;
  background: #fbfaf7;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  position: relative;
}
.cell:active {
  background: #f4f1e8;
}
.cell.on {
  background: linear-gradient(160deg, #eff6f2 0%, #e4f0ea 100%);
  border-color: #cfe2d9;
}
.cell-sym {
  font-size: 40rpx;
  line-height: 1.2;
  font-weight: 600;
  color: #1b5e4b;
}
.cell-cn {
  font-size: 17rpx;
  line-height: 1.3;
  color: #8a9298;
  text-align: center;
}
.cell-dot {
  position: absolute;
  top: 10rpx;
  right: 10rpx;
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #1b5e4b;
}

/* 详情弹层 */
.detail {
  position: relative;
  background: #f6f5f1;
  border-top-left-radius: 36rpx;
  border-top-right-radius: 36rpx;
  padding: 40rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  max-height: 82vh;
  overflow-y: auto;
  box-sizing: border-box;
}
.detail::before {
  content: '';
  position: absolute;
  top: 16rpx;
  left: 50%;
  width: 72rpx;
  height: 8rpx;
  margin-left: -36rpx;
  border-radius: 999rpx;
  background: rgba(31, 37, 41, 0.12);
}
.d-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.d-sym-wrap {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.d-sym {
  font-size: 56rpx;
  font-weight: 600;
  color: #1b5e4b;
  line-height: 1.2;
}
.d-sym-line {
  display: flex;
  align-items: center;
  gap: 18rpx;
  min-width: 0;
}
.d-cn {
  font-size: 24rpx;
  color: #8a9298;
}
.d-close {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: #ece9e1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.d-mouth,
.d-trap {
  margin-top: 24rpx;
  padding: 22rpx 24rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 22rpx;
  box-shadow: 0 8rpx 22rpx rgba(24, 56, 44, 0.035);
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.d-trap {
  background: #fdf6e8;
  border-color: #f4e4c6;
  box-shadow: none;
}
.d-label {
  font-size: 20rpx;
  color: #5b7d70;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.d-label.warn {
  color: #b57a1e;
}
.d-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.d-text {
  font-size: 26rpx;
  line-height: 1.6;
  color: #303640;
}

.d-pair,
.d-block {
  margin-top: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.d-pair-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.pair-chip {
  font-size: 28rpx;
  padding: 10rpx 26rpx;
  border-radius: 16rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  color: #303640;
}
.pair-chip.on {
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 8rpx 18rpx rgba(27, 94, 75, 0.18);
}
.pair-arrow {
  font-size: 22rpx;
  color: #a8aeb3;
}

.pair-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.pair-item {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 18rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 16rpx;
}
.pair-word {
  font-size: 24rpx;
  color: #303640;
}
.pair-vs {
  font-size: 18rpx;
  color: #c7ccd1;
}
.d-hit {
  font-size: 20rpx;
  color: #a8aeb3;
}

.word-list {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 22rpx;
  overflow: hidden;
  box-shadow: 0 8rpx 22rpx rgba(24, 56, 44, 0.035);
}
.word-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 22rpx;
  border-bottom: 1rpx solid #f3f1ea;
}
.word-item:last-child {
  border-bottom: none;
}
.word-item:active {
  background: #fbfaf6;
}
.word-item.playing .word-text,
.word-item.playing .word-phon {
  color: #1b5e4b;
}
.word-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.word-text {
  font-size: 28rpx;
  font-weight: 600;
  color: #20262b;
}
.word-phon {
  font-size: 22rpx;
  color: #8a9298;
}
.word-play {
  flex-shrink: 0;
}
.word-empty {
  padding: 24rpx 22rpx;
  font-size: 22rpx;
  color: #a8aeb3;
}

.d-btn {
  margin-top: 32rpx;
  height: 96rpx;
  border-radius: 24rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
}
.d-btn.done {
  background: #eaf2ee;
  color: #1b5e4b;
  border: 1rpx solid #cfe2d9;
  box-shadow: none;
}
</style>
