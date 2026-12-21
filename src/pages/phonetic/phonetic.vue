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

      <view class="tips">
        <text class="tip-line">「听单音」是这个音本身的发音，「例词」才是真人在词里的读法</text>
        <text class="tip-line">/b/ /d/ /g/ /dʒ/ 这类浊爆破音单独读会带一点很轻的 ə，放进词里就没有了</text>
        <text class="tip-line">标记「学会了」只记录音标进度，不改变背单词的复习安排</text>
        <text class="tip-line">例词都来自本机词库，点一下就读，不用联网</text>
      </view>
    </view>

    <!-- 音标详情 -->
    <wd-popup v-model="detailOpen" position="bottom" custom-style="background: transparent;">
      <view v-if="active" class="detail">
        <view class="d-head">
          <view class="d-sym-wrap">
            <view class="d-sym-line">
              <text class="d-sym">/{{ active.sym }}/</text>
              <view
                class="d-listen"
                :class="{ playing: playingSym === active.sym }"
                @tap="listen(active.sym)"
              >
                <image class="d-listen-icon" src="/static/images/icons/play.png" mode="aspectFit" />
                <text class="d-listen-text">{{ playingSym === active.sym ? '播放中' : '听单音' }}</text>
              </view>
            </view>
            <text class="d-cn">{{ active.chinese }}</text>
          </view>
          <view class="d-close" @tap="detailOpen = false">✕</view>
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
              @tap="speak(row)"
            >
              <view class="word-main">
                <text class="word-text">{{ row[0] }}</text>
                <text class="word-phon">/{{ normalizePhon(row[1]) }}/</text>
              </view>
              <image class="word-play" src="/static/images/icons/play.png" mode="aspectFit" />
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
import { destroyPhoneme, playPhoneme, stopPhoneme } from '@/utils/phonemeAudio'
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
  stopPhoneme()
  playingSym.value = ''
  active.value = p
  detailOpen.value = true
}

/** 从清浊配对跳到另一个音素 */
function openSym(sym?: string) {
  if (!sym) return
  const next = PHONEMES.find((p) => p.sym === sym)
  if (next) {
    stopPhoneme()
    playingSym.value = ''
    active.value = next
  }
}

/** 正在播单音的音素，用来给按钮一个播放中的状态 */
const playingSym = ref('')

/** 听这个音本身的发音（主包里的 48 个 mp3） */
function listen(sym: string) {
  stopWord()
  playingSym.value = sym
  const done = () => {
    if (playingSym.value === sym) playingSym.value = ''
  }
  playPhoneme(sym).then(done, (err: Error) => {
    done()
    uni.showToast({ title: err?.message || '音频没播出来', icon: 'none' })
  })
}

function speak(row: WordRow) {
  stopPhoneme()
  void playWord(row).catch((err: Error) =>
    uni.showToast({ title: err?.message || '音频没加载出来', icon: 'none' })
  )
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
  stopPhoneme()
  flushPhonetic()
})

onUnload(() => {
  stopWord()
  stopPhoneme()
  destroyAudio()
  destroyPhoneme()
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
  padding: 32rpx 32rpx 40rpx;
  background: linear-gradient(160deg, #1b5e4b 0%, #2b7a62 100%);
  display: flex;
  flex-direction: column;
  gap: 16rpx;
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
  font-size: 56rpx;
  font-weight: 600;
  color: #fff;
}
.hero-total {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.72);
}
.hero-pct {
  font-size: 26rpx;
  color: #f2d27a;
  font-weight: 600;
}
.bar {
  height: 10rpx;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999rpx;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: #f2d27a;
  border-radius: 999rpx;
  transition: width 0.3s;
}
.hero-sub {
  font-size: 22rpx;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.7);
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
  border: 1rpx solid #e6e3da;
  border-left: 6rpx solid #1b5e4b;
  border-radius: 24rpx;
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
  color: #20262b;
}
.entry-badge {
  font-size: 18rpx;
  color: #b57a1e;
  background: #fbf1de;
  border-radius: 999rpx;
  padding: 4rpx 12rpx;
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
  font-size: 24rpx;
  color: #1b5e4b;
  font-weight: 600;
}

.section {
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 24rpx;
  padding: 24rpx 20rpx 12rpx;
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
  color: #20262b;
}
.sec-desc {
  flex: 1;
  font-size: 20rpx;
  color: #a8aeb3;
}
.sec-count {
  font-size: 20rpx;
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
  border: 1rpx solid #ece9e1;
  border-radius: 16rpx;
  background: #fbfaf7;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  position: relative;
}
.cell.on {
  background: #eaf2ee;
  border-color: #cfe2d9;
}
.cell-sym {
  font-size: 38rpx;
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

.tips {
  padding: 4rpx 8rpx 0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.tip-line {
  font-size: 20rpx;
  color: #a8aeb3;
  line-height: 1.6;
}

/* 详情弹层 */
.detail {
  background: #f6f5f1;
  border-top-left-radius: 28rpx;
  border-top-right-radius: 28rpx;
  padding: 32rpx 32rpx calc(32rpx + env(safe-area-inset-bottom));
  max-height: 82vh;
  overflow-y: auto;
  box-sizing: border-box;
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
}
.d-listen {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: #eaf2ee;
}
.d-listen.playing {
  background: #1b5e4b;
}
.d-listen-icon {
  width: 26rpx;
  height: 26rpx;
}
.d-listen-text {
  font-size: 22rpx;
  color: #1b5e4b;
}
.d-listen.playing .d-listen-text {
  color: #fff;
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
  color: #8a9298;
  font-size: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.d-mouth,
.d-trap {
  margin-top: 24rpx;
  padding: 20rpx 22rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.d-trap {
  background: #fdf6ec;
  border-color: #f3e2c7;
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
  padding: 10rpx 24rpx;
  border-radius: 12rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  color: #303640;
}
.pair-chip.on {
  background: #1b5e4b;
  border-color: #1b5e4b;
  color: #fff;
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
  border: 1rpx solid #e6e3da;
  border-radius: 14rpx;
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
  border: 1rpx solid #e6e3da;
  border-radius: 18rpx;
  overflow: hidden;
}
.word-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 20rpx 22rpx;
  border-bottom: 1rpx solid #f4f2ec;
}
.word-item:last-child {
  border-bottom: none;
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
  width: 40rpx;
  height: 40rpx;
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
  border-radius: 20rpx;
  background: #1b5e4b;
  color: #fff;
  font-size: 30rpx;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: center;
}
.d-btn.done {
  background: #eaf2ee;
  color: #1b5e4b;
  border: 1rpx solid #cfe2d9;
}
</style>
