<template>
  <view class="page">
    <view class="bar">
      <text class="bar-btn" @tap="leave">‹ 返回</text>
      <text class="bar-title">听词连播</text>
    </view>

    <view v-if="!total" class="empty">
      <image class="empty-emoji" src="/static/images/icons/ear.png" mode="aspectFit" />
      <text class="empty-title">今天还没有要听的词</text>
      <text class="empty-sub">先去学几个词，或者等复习词到期再来</text>
      <view class="btn primary" @tap="goStudy">去学习</view>
    </view>

    <view v-else class="player">
      <view class="meta">
        <text class="meta-pos">{{ index + 1 }} / {{ total }}</text>
        <text class="meta-hint">今日批次 + 到期复习，按顺序连播</text>
      </view>

      <view class="track">
        <view class="fill" :style="{ width: percent + '%' }" />
      </view>

      <view class="card" @tap="replay">
        <view class="card-head">
          <text class="kind">{{ playing ? '正在播放' : finishedAll ? '已播完' : '已暂停' }}</text>
          <text v-if="current && tagText(current[3])" class="badge">{{ tagText(current[3]) }}</text>
        </view>
        <view class="word-wrap">
          <text class="word">{{ current ? current[0] : '' }}</text>
          <text class="phon">/{{ normalizePhon(current ? current[1] : '') }}/</text>
        </view>
        <view class="meaning">
          <text v-for="(line, i) in meaningLines" :key="i" class="meaning-line">{{ line }}</text>
        </view>
        <text class="replay-hint">点卡片重听这个词</text>
      </view>

      <view class="rate-row">
        <text class="rate-label">语速</text>
        <view class="rate-chips">
          <view
            v-for="r in AUDIO_RATES"
            :key="r"
            class="rate-chip"
            :class="{ on: audioRate === r }"
            @tap="pickRate(r)"
          >
            {{ rateLabel(r) }}
          </view>
        </view>
      </view>

      <text v-if="finishedAll" class="finished-tip">全部播完了，点播放再来一遍</text>

      <view class="controls">
        <view class="ctrl side" :class="{ disabled: index === 0 }" @tap="step(-1)">上一词</view>
        <view class="ctrl main" @tap="togglePlay">{{ playing ? '暂停' : '播放' }}</view>
        <view class="ctrl side" :class="{ disabled: index >= total - 1 }" @tap="step(1)">下一词</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { buildListenList, refreshPlan } from '@/composables/usePlan'
import { tagText } from '@/composables/useVocab'
import { glossOf } from '@/composables/useQuiz'
import {
  AUDIO_RATES,
  audioFailText,
  audioRate,
  destroyAudio,
  playWordToEnd,
  rateLabel,
  setAudioRate,
  stopWord,
  warmupAudio,
  type AudioRate,
  type WordRow
} from '@/utils/audio'
import { normalizePhon, splitMeaning } from '@/utils/word'

const GAP_MS = 1200

const list = ref<WordRow[]>([])
const index = ref(0)
const playing = ref(false)
const finishedAll = ref(false)

let runId = 0

const total = computed(() => list.value.length)
const current = computed(() => list.value[index.value])
const meaningLines = computed(() => (current.value ? splitMeaning(current.value[2]) : []))
const percent = computed(() =>
  total.value ? Math.round(((index.value + 1) / total.value) * 100) : 0
)
const shareTitle = computed(() => {
  const row = current.value
  if (!row) return '听词连播 · 四级词汇磨耳朵'
  return `四级词汇 · ${row[0]} ${glossOf(row)}`
})

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function run(start: number, token: number) {
  // 连播最怕中途换包卡一下：先把起点所在的包和后续几条备好
  const head = list.value[start]
  if (head) {
    void warmupAudio(
      head[5],
      list.value.slice(start, start + 4).map((r) => r[4])
    )
  }
  for (let i = start; i < list.value.length; i++) {
    if (token !== runId) return
    index.value = i
    playing.value = true
    // 播第 i 条时顺手把第 i+3 条所在的分包备好，跨包时无缝
    const ahead = list.value[i + 3]
    if (ahead) void warmupAudio(ahead[5], [ahead[4]])
    const result = await playWordToEnd(list.value[i])
    if (token !== runId) return
    if (result === 'error') {
      playing.value = false
      uni.showToast({ title: audioFailText('音频没加载出来，点播放重试'), icon: 'none' })
      return
    }
    if (result === 'stopped') return
    if (i === list.value.length - 1) {
      playing.value = false
      finishedAll.value = true
      return
    }
    await sleep(GAP_MS)
    if (token !== runId) return
  }
}

function startPlayAt(i: number) {
  if (!list.value.length) return
  const target = Math.min(Math.max(i, 0), list.value.length - 1)
  runId += 1
  finishedAll.value = false
  playing.value = false
  void run(target, runId)
}

function pause() {
  runId += 1
  stopWord()
  playing.value = false
}

function togglePlay() {
  if (playing.value) {
    pause()
    return
  }
  if (finishedAll.value) {
    startPlayAt(0)
    return
  }
  startPlayAt(index.value)
}

function replay() {
  if (!total.value) return
  startPlayAt(index.value)
}

function step(delta: number) {
  if (!total.value) return
  const next = index.value + delta
  if (next < 0) return
  if (next >= total.value) {
    pause()
    finishedAll.value = true
    return
  }
  startPlayAt(next)
}

function pickRate(rate: AudioRate) {
  if (rate === audioRate.value) return
  setAudioRate(rate)
  if (playing.value) startPlayAt(index.value)
}

function goStudy() {
  uni.redirectTo({ url: '/pages/study/study' })
}

function leave() {
  pause()
  stopWord()
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onLoad(() => {
  refreshPlan()
  list.value = buildListenList()
  index.value = 0
  if (list.value.length) startPlayAt(0)
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/listen/listen'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onHide(() => {
  pause()
})

onUnload(() => {
  pause()
  destroyAudio()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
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
.bar-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #20262b;
}
.player {
  flex: 1;
  padding: 16rpx 32rpx 40rpx;
  display: flex;
  flex-direction: column;
}
.meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
}
.meta-pos {
  font-size: 26rpx;
  font-weight: 600;
  color: #303640;
}
.meta-hint {
  font-size: 20rpx;
  color: #a8aeb3;
}
.track {
  height: 8rpx;
  margin-top: 16rpx;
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

.card {
  margin-top: 28rpx;
  padding: 32rpx 28rpx 28rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 28rpx;
  box-shadow: 0 12rpx 32rpx rgba(27, 94, 75, 0.06);
  display: flex;
  flex-direction: column;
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
.badge {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: #fbf1de;
  color: #b57a1e;
}
.word-wrap {
  margin-top: 36rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
}
.word {
  font-size: 72rpx;
  font-weight: 600;
  color: #20262b;
  letter-spacing: 1rpx;
  line-height: 1.2;
  text-align: center;
  word-break: break-word;
}
.phon {
  font-size: 28rpx;
  color: #8a9298;
}
.meaning {
  margin-top: 28rpx;
  padding-top: 24rpx;
  border-top: 1rpx dashed #e6e3da;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.meaning-line {
  font-size: 28rpx;
  line-height: 1.6;
  color: #3c434a;
}
.replay-hint {
  margin-top: 22rpx;
  text-align: center;
  font-size: 20rpx;
  color: #b0b6bb;
}

.rate-row {
  margin-top: 28rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.rate-label {
  font-size: 24rpx;
  color: #8a9298;
  flex-shrink: 0;
}
.rate-chips {
  flex: 1;
  display: flex;
  gap: 12rpx;
}
.rate-chip {
  flex: 1;
  text-align: center;
  padding: 12rpx 0;
  font-size: 24rpx;
  color: #4a5057;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 999rpx;
}
.rate-chip.on {
  background: #1b5e4b;
  border-color: #1b5e4b;
  color: #fff;
}

.finished-tip {
  margin-top: 20rpx;
  text-align: center;
  font-size: 22rpx;
  color: #b57a1e;
}

.controls {
  margin-top: 28rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.ctrl {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  font-size: 28rpx;
}
.ctrl.side {
  flex: 1;
  height: 88rpx;
  background: #fff;
  border: 1rpx solid #d9ddd9;
  color: #4a5057;
}
.ctrl.side.disabled {
  color: #c4c8cc;
}
.ctrl.main {
  flex: 1.4;
  height: 96rpx;
  background: #1b5e4b;
  color: #fff;
  font-size: 30rpx;
  font-weight: 500;
}

.btn {
  height: 92rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
}
.btn.primary {
  background: #1b5e4b;
  color: #fff;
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
.empty-emoji {
  width: 84rpx;
  height: 84rpx;
}
.empty-title {
  font-size: 36rpx;
  font-weight: 600;
  color: #20262b;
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
