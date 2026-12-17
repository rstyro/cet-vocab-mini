<template>
  <view class="page">
    <view class="head">
      <view class="head-top">
        <text class="head-btn" @tap="back">‹ 返回</text>
        <text class="head-title">错词本</text>
        <button class="head-share" open-type="share">分享</button>
      </view>
      <text class="head-num">{{ count }}<text class="head-unit"> 个词答过「不认识」</text></text>
      <text class="head-sub">答对一次就从这里移出，不用手动整理</text>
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
      <text class="empty-emoji">🌿</text>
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
import { onHide, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { clearLapse, flushProgress } from '@/composables/useProgress'
import { WRONG_CAP, wrongEntries } from '@/composables/useWrongBook'
import { destroyAudio, playWord, stopWord } from '@/utils/audio'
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
  void playWord(row).catch(() => uni.showToast({ title: '音频没加载出来', icon: 'none' }))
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

function back() {
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/wrong/wrong'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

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
  padding: 20rpx 32rpx 28rpx;
  background: linear-gradient(160deg, #1b5e4b 0%, #2b7a62 100%);
  border-bottom-left-radius: 32rpx;
  border-bottom-right-radius: 32rpx;
}
.head-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.head-btn {
  font-size: 26rpx;
  color: #fff;
  padding: 8rpx 4rpx;
  min-width: 80rpx;
}
.head-btn.ghost {
  opacity: 0;
}
.head-share {
  margin: 0;
  padding: 8rpx 22rpx;
  height: auto;
  line-height: 1.4;
  font-size: 22rpx;
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  border-radius: 999rpx;
}
.head-share::after {
  border: none;
}
.head-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #fff;
}
.head-num {
  display: block;
  margin-top: 20rpx;
  font-size: 56rpx;
  font-weight: 600;
  color: #fff;
  line-height: 1.2;
}
.head-unit {
  font-size: 22rpx;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.7);
}
.head-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.6);
}

.body {
  flex: 1;
  padding: 24rpx 24rpx 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 22rpx 24rpx;
  margin-bottom: 12rpx;
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 18rpx;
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
  color: #20262b;
}
.row-phon {
  font-size: 22rpx;
  color: #8a9298;
}
.row-badge {
  font-size: 18rpx;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: #fbeeec;
  color: #c0392b;
}
.row-mean {
  font-size: 22rpx;
  color: #6b7379;
  line-height: 1.5;
}
.row-out {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #a8aeb3;
  padding: 10rpx 8rpx;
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
  gap: 14rpx;
  padding: 80rpx 60rpx;
}
.empty-emoji {
  font-size: 80rpx;
}
.empty-title {
  font-size: 34rpx;
  font-weight: 600;
  color: #20262b;
}
.empty-sub {
  font-size: 22rpx;
  color: #8a9298;
  text-align: center;
  line-height: 1.6;
}
.empty-btn {
  margin-top: 24rpx;
  padding: 20rpx 48rpx;
  background: #1b5e4b;
  color: #fff;
  font-size: 28rpx;
  border-radius: 999rpx;
}

.foot {
  position: sticky;
  bottom: 0;
  padding: 20rpx 24rpx 28rpx;
  background: rgba(246, 245, 241, 0.96);
}
.foot-btn {
  height: 92rpx;
  background: #1b5e4b;
  color: #fff;
  font-size: 30rpx;
  font-weight: 500;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
