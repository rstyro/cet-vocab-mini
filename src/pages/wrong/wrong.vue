<template>
  <view class="page">
    <view class="head">
      <view class="head-row">
        <text class="head-num">{{ count }}</text>
        <text class="head-unit">个词答过「不认识」</text>
      </view>
      <text class="head-sub">答对一次就自动移出，不用手动整理</text>
    </view>

    <view v-if="list.length" class="body">
      <view v-for="item in list" :key="item.row[4]" class="row" @tap="play(item.row)">
        <view class="row-main">
          <view class="row-line">
            <text class="row-word">{{ item.row[0] }}</text>
            <text class="row-phon">/{{ normalizePhon(item.row[1]) }}/</text>
            <text v-if="item.mem.l > 1" class="row-badge">忘 {{ item.mem.l }} 次</text>
          </view>
          <text class="row-mean">{{ gloss(item.row[2]) }}</text>
        </view>
        <text class="row-out" @tap.stop="remove(item.row[4])">移出</text>
      </view>

      <text v-if="count > list.length" class="more">
        只显示最该复习的 {{ list.length }} 个，其余答对后会自动减少
      </text>
    </view>

    <view v-else class="empty">
      <view class="empty-icon">
        <wd-icon name="book" size="56rpx" color="#1b5e4b" />
      </view>
      <text class="empty-title">错词本是空的</text>
      <text class="empty-sub">答「不认识」的词会自动记到这里，答对一次就移出</text>
      <view class="empty-btn" @tap="goStudy">去学今天的词</view>
    </view>

    <view v-if="list.length" class="foot">
      <view class="foot-btn" @tap="retrain">重练这 {{ list.length }} 个词</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { clearLapse, flushProgress } from '@/composables/useProgress'
import { WRONG_CAP, wrongEntries } from '@/composables/useWrongBook'
import { destroyAudio, playWord, stopWord, warmupAudio } from '@/utils/audio'
import type { WordRow } from '@/utils/audio'
import { normalizePhon } from '@/utils/word'

/** 每次显示都从 memories 现算，撤销 / 导入备份后自动同步 */
const entries = computed(() => wrongEntries())
const count = computed(() => entries.value.length)
const list = computed(() => entries.value.slice(0, WRONG_CAP))
const shareTitle = computed(() =>
  count.value > 0
    ? `错词本里还有 ${count.value} 个四级词，一起攻克`
    : '四级高频词，按记忆曲线安排复习'
)

function gloss(mean: string): string {
  const text = mean.replace(/\s+/g, ' ').trim()
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
}

function play(row: WordRow) {
  void playWord(row).catch((err: Error) =>
    uni.showToast({ title: err?.message || '音频没加载出来', icon: 'none' })
  )
}

function remove(file: string) {
  if (!clearLapse(file)) return
  flushProgress()
  uni.showToast({ title: '已移出错词本', icon: 'none' })
}

function retrain() {
  uni.navigateTo({ url: '/pages/study/study?only=wrong' })
}

function goStudy() {
  uni.navigateTo({ url: '/pages/study/study' })
}

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/wrong/wrong'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onLoad(() => {
  // 错词本第一条的包先备好，点第一个词不用等
  const first = list.value[0]
  if (first) void warmupAudio(first.row[5], [first.row[4]])
})

onHide(() => {
  stopWord()
  flushProgress()
})
onUnload(() => {
  stopWord()
  destroyAudio()
  flushProgress()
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

.head {
  position: relative;
  padding: 40rpx 32rpx 44rpx;
  background: linear-gradient(158deg, #174a3c 0%, #1b5e4b 52%, #2f7f66 100%);
  border-bottom-left-radius: 44rpx;
  border-bottom-right-radius: 44rpx;
  overflow: hidden;
}
.head::after {
  content: '';
  position: absolute;
  top: -80rpx;
  right: -60rpx;
  width: 260rpx;
  height: 260rpx;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(242, 210, 122, 0.22) 0%, rgba(242, 210, 122, 0) 70%);
}
.head-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}
.head-num {
  font-size: 64rpx;
  font-weight: 600;
  color: #f8ecd0;
  line-height: 1.05;
  letter-spacing: 1rpx;
}
.head-unit {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.78);
}
.head-sub {
  display: block;
  margin-top: 14rpx;
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.62);
}

.body {
  flex: 1;
  padding: 24rpx 24rpx 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx;
  margin-bottom: 12rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 22rpx;
  box-shadow: 0 8rpx 22rpx rgba(24, 56, 44, 0.035);
}
.row:active {
  background: #fbfaf6;
}
.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.row-line {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}
.row-word {
  font-size: 32rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.row-phon {
  font-size: 22rpx;
  color: #97a09d;
}
.row-badge {
  font-size: 18rpx;
  font-weight: 600;
  padding: 2rpx 12rpx;
  border-radius: 999rpx;
  background: #fbeeec;
  color: #c0392b;
  letter-spacing: 1rpx;
}
.row-mean {
  font-size: 22rpx;
  color: #6b7379;
  line-height: 1.5;
}
.row-out {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #8a9298;
  padding: 8rpx 18rpx;
  background: #f6f4ee;
  border-radius: 999rpx;
}

.more {
  display: block;
  padding: 16rpx 8rpx 24rpx;
  font-size: 20rpx;
  color: #a8aeb3;
  text-align: center;
}

.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  padding: 80rpx 60rpx;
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
  font-size: 34rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.empty-sub {
  font-size: 22rpx;
  color: #8a9298;
  text-align: center;
  line-height: 1.6;
}
.empty-btn {
  margin-top: 24rpx;
  padding: 22rpx 52rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  border-radius: 999rpx;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
}

.foot {
  position: sticky;
  bottom: 0;
  padding: 20rpx 24rpx 28rpx;
  background: rgba(246, 245, 241, 0.96);
}
.foot-btn {
  height: 92rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  border-radius: 24rpx;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
