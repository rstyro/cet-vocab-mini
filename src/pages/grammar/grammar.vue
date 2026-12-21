<template>
  <view class="page">
    <!-- 页首 -->
    <view class="hero">
      <view class="hero-top">
        <text class="hero-title">语法基础</text>
        <text class="hero-badge">{{ total }} 条</text>
      </view>
      <text class="hero-sub"
        >不用背语法术语。先把词性和句子成分认清，语法题解析里的每个字就都能看懂了。</text
      >
      <view class="hero-chips">
        <text v-for="s in sections" :key="s.key" class="chip">
          {{ s.name }} · {{ s.items.length }}
        </text>
      </view>
    </view>

    <view class="body">
      <!-- 三组：词性 / 句子成分 / 五大句型 -->
      <view v-for="s in sections" :key="s.key" class="section">
        <view class="sec-head">
          <text class="sec-title">{{ s.name }}</text>
          <text class="sec-desc">{{ s.desc }}</text>
        </view>

        <view
          v-for="t in s.items"
          :key="t.id"
          class="term"
          :class="{ open: isOpen(t.id) }"
          hover-class="tap-hover"
          @tap="toggle(t.id)"
        >
          <view class="term-head">
            <text class="term-tag">{{ t.latin }}</text>
            <view class="term-main">
              <text class="term-name">{{ t.name }}</text>
              <text class="term-brief">{{ t.brief }}</text>
            </view>
            <wd-icon class="term-arrow" name="right" size="28rpx" color="#a8aeb3" />
          </view>

          <view v-if="isOpen(t.id)" class="term-body">
            <view class="t-block">
              <text class="t-label">怎么认</text>
              <text class="t-text">{{ t.howTo }}</text>
            </view>

            <view class="t-example">
              <text class="ex-en">{{ t.example }}</text>
              <text class="ex-marks">{{ t.marks }}</text>
              <text class="ex-cn">{{ t.translation }}</text>
            </view>

            <view class="t-exam">
              <text class="exam-label">考试里</text>
              <text class="exam-text">{{ t.exam }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 怎么用 -->
      <view class="foot-card">
        <text class="fc-title">这一页怎么用</text>
        <text class="fc-line">1. 按顺序读一遍，重点看「怎么认」，例子看懂就够，不用背定义。</text>
        <text class="fc-line">2. 读解析时把句子拆开：先找谓语，再找主语，剩下的基本都是状语或定语。</text>
        <text class="fc-line">3. 概念认全了就去做题，错题解析里的术语对照这里回看，三轮之内就熟了。</text>
        <view class="fc-btn" hover-class="tap-hover" @tap="goPractice">去练一组语法题</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import { GRAMMAR_SECTIONS, GRAMMAR_TOTAL } from '@/data/grammar'

const sections = GRAMMAR_SECTIONS
const total = GRAMMAR_TOTAL

/** 默认展开每组第一条，进来就能看到卡片长什么样 */
const opened = ref<string[]>(sections.map((s) => s.items[0].id))

function isOpen(id: string): boolean {
  return opened.value.includes(id)
}

function toggle(id: string) {
  opened.value = isOpen(id) ? opened.value.filter((x) => x !== id) : [...opened.value, id]
}

function goPractice() {
  uni.navigateTo({ url: '/pages/sentence/sentence?tag=grammar' })
}

onShareAppMessage(() => ({
  title: '主语谓语介词到底是什么，一遍看全',
  path: '/pages/grammar/grammar'
}))

onShareTimeline(() => ({
  title: '主语谓语介词到底是什么，一遍看全'
}))
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

/* 页首 */
.hero {
  position: relative;
  margin: 24rpx 24rpx 0;
  padding: 40rpx 32rpx 34rpx;
  border-radius: 44rpx 44rpx 44rpx 0;
  background: linear-gradient(158deg, #174a3c 0%, #1b5e4b 52%, #2f7f66 100%);
  overflow: hidden;
}
.hero::after {
  content: '';
  position: absolute;
  top: -80rpx;
  right: -60rpx;
  width: 320rpx;
  height: 320rpx;
  background: radial-gradient(circle, rgba(242, 210, 122, 0.22), transparent 70%);
}
.hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.hero-title {
  font-size: 44rpx;
  font-weight: 700;
  color: #f8ecd0;
  letter-spacing: 1rpx;
}
.hero-badge {
  font-size: 20rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: #f8ecd0;
  background: rgba(248, 236, 208, 0.16);
  border-radius: 999rpx;
  padding: 6rpx 18rpx;
}
.hero-sub {
  display: block;
  margin-top: 18rpx;
  font-size: 24rpx;
  line-height: 40rpx;
  color: rgba(255, 255, 255, 0.82);
}
.hero-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 24rpx;
}
.chip {
  font-size: 20rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: #1b5e4b;
  background: #f8ecd0;
  border-radius: 999rpx;
  padding: 8rpx 20rpx;
}

.body {
  padding: 0 24rpx;
}

/* 分组 */
.section {
  margin-top: 36rpx;
}
.sec-head {
  display: flex;
  align-items: baseline;
  gap: 14rpx;
  padding: 0 4rpx 16rpx;
}
.sec-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.sec-desc {
  font-size: 22rpx;
  color: #8a9298;
}

/* 条目 */
.term {
  margin-bottom: 16rpx;
  padding: 24rpx 26rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.05);
  transition: box-shadow 0.15s ease;
}
.term.open {
  border-radius: 28rpx;
  box-shadow: 0 18rpx 44rpx rgba(24, 56, 44, 0.07);
}
.term-head {
  display: flex;
  align-items: center;
  gap: 18rpx;
}
.term-tag {
  flex-shrink: 0;
  min-width: 76rpx;
  text-align: center;
  font-size: 22rpx;
  font-weight: 700;
  color: #1b5e4b;
  background: #eaf2ee;
  border-radius: 16rpx;
  padding: 8rpx 12rpx;
}
.term-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.term-name {
  font-size: 30rpx;
  font-weight: 600;
  color: #262c31;
  letter-spacing: 1rpx;
}
.term-brief {
  font-size: 23rpx;
  line-height: 34rpx;
  color: #8a9298;
}
.term-arrow {
  flex-shrink: 0;
  transition: transform 0.18s ease;
}
.term.open .term-arrow {
  transform: rotate(90deg);
}

.term-body {
  margin-top: 22rpx;
  padding-top: 22rpx;
  border-top: 1rpx dashed #ece9e0;
}
.t-block {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.t-label {
  font-size: 20rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: #1b5e4b;
}
.t-text {
  font-size: 26rpx;
  line-height: 42rpx;
  color: #303640;
}

/* 例句 */
.t-example {
  margin-top: 20rpx;
  padding: 22rpx 24rpx;
  background: #f8faf8;
  border: 1rpx solid #eef2ee;
  border-radius: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.ex-en {
  font-size: 28rpx;
  line-height: 44rpx;
  font-weight: 600;
  color: #1f2529;
}
.ex-marks {
  font-size: 22rpx;
  line-height: 34rpx;
  color: #1b5e4b;
}
.ex-cn {
  font-size: 22rpx;
  line-height: 34rpx;
  color: #8a9298;
}

/* 考点提醒 */
.t-exam {
  margin-top: 18rpx;
  padding: 18rpx 22rpx;
  background: #fbf1de;
  border-radius: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.exam-label {
  font-size: 20rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
  color: #8a6a1c;
}
.exam-text {
  font-size: 23rpx;
  line-height: 36rpx;
  color: #6d5716;
}

/* 页尾说明 */
.foot-card {
  margin-top: 36rpx;
  padding: 30rpx 28rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.05);
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.fc-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.fc-line {
  font-size: 23rpx;
  line-height: 38rpx;
  color: #8a9298;
}
.fc-btn {
  margin-top: 12rpx;
  height: 84rpx;
  line-height: 84rpx;
  text-align: center;
  font-size: 28rpx;
  font-weight: 600;
  color: #fff;
  border-radius: 24rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
}
</style>
