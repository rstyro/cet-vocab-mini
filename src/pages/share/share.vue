<template>
  <view class="page">
    <view class="bar">
      <text class="bar-btn" @tap="leave">‹ 返回</text>
      <text class="bar-title">分享卡片</text>
      <text class="bar-space" />
    </view>

    <view class="tabs">
      <view class="tab" :class="{ on: theme === 'card' }" @tap="pickTheme('card')">打卡卡片</view>
      <view class="tab" :class="{ on: theme === 'word' }" @tap="pickTheme('word')">单词卡片</view>
    </view>

    <!-- 卡片预览（与导出图片版式一致） -->
    <view class="preview">
      <view v-if="theme === 'card'" class="poster card-poster">
        <view class="p-head">
          <view class="p-brand-wrap">
            <text class="p-brand">词汇速认</text>
            <text class="p-brand-sub">CET-4 · 四级词汇</text>
          </view>
          <text class="p-date">{{ dateText }}</text>
        </view>
        <view class="p-learned">
          <text class="p-learned-num">{{ view.learned }}</text>
          <text class="p-learned-total">/ {{ view.total }} 词</text>
        </view>
        <view class="p-bar">
          <view class="p-bar-fill" :style="{ width: percent + '%' }" />
        </view>
        <view class="p-stats">
          <view class="p-stat">
            <text class="p-stat-num">{{ view.mastered }}</text>
            <text class="p-stat-label">已掌握</text>
          </view>
          <view class="p-stat">
            <text class="p-stat-num">{{ stats.streak }}</text>
            <text class="p-stat-label">连续打卡（天）</text>
          </view>
          <view class="p-stat">
            <text class="p-stat-num">{{ view.due }}</text>
            <text class="p-stat-label">待复习</text>
          </view>
        </view>
        <view class="p-inner">
          <text class="p-inner-label">今日进度</text>
          <text class="p-inner-main">{{ todayHeadline }}</text>
          <text class="p-inner-line exam">{{ examCardText }}</text>
          <text class="p-inner-line">{{ statLine }}</text>
        </view>
        <text class="p-slogan">每天几分钟，四级词汇过一遍</text>
      </view>

      <view v-else class="poster word-poster">
        <view class="w-head">
          <view class="w-head-top">
            <text class="w-brand">词汇速认 · 今日一词</text>
            <text class="w-date">{{ dateText }}</text>
          </view>
          <text class="w-word" :class="{ long: wordRow && wordRow[0].length > 10 }">
            {{ wordRow ? wordRow[0] : '' }}
          </text>
          <text class="w-phon">/{{ normalizePhon(wordRow ? wordRow[1] : '') }}/</text>
        </view>
        <view class="w-body">
          <text v-if="wordRow && tagText(wordRow[3])" class="w-tag">{{
            tagText(wordRow[3])
          }}</text>
          <view class="w-lines">
            <text v-for="(line, i) in wordLines" :key="i" class="w-line">{{ line }}</text>
          </view>
          <view class="w-foot">
            <text class="w-slogan">每天几分钟，四级词汇过一遍</text>
            <text class="w-brand2">词汇速认 · 四级词汇</text>
          </view>
        </view>
      </view>
    </view>

    <text v-if="theme === 'word' && poolList.length > 1" class="switch-word" @tap="nextWord"
      >换一个词</text
    >

    <view class="actions">
      <button class="btn primary btn-share" open-type="share">分享给好友</button>
      <view class="btn ghost" :class="{ busy: saving }" @tap="savePoster">
        {{ saving ? '正在生成…' : '保存图片' }}
      </view>
    </view>
    <text class="tip">保存图片需要相册权限，分享给好友可直接发送卡片</text>

    <!-- 离屏画布：750 × 1000，导出图片用 -->
    <canvas canvas-id="shareCard" id="shareCard" class="poster-canvas" />
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref } from 'vue'
import {
  onLoad,
  onReady,
  onShareAppMessage,
  onShareTimeline,
  onShow
} from '@dcloudio/uni-app'
import { buildListenList, dateStrOf, planView, refreshPlan } from '@/composables/usePlan'
import { glossOf } from '@/composables/useQuiz'
import { ALL_WORDS, KEY_WORDS, tagText } from '@/composables/useVocab'
import { memories } from '@/composables/useProgress'
import { refreshStats, statsTotal, statsView } from '@/utils/analytics'
import type { WordRow } from '@/utils/audio'
import { normalizePhon, splitMeaning } from '@/utils/word'

type ShareTheme = 'card' | 'word'

const CANVAS_W = 750
const CANVAS_H = 1000

const instance = getCurrentInstance()
const view = planView
const stats = statsView
const total = statsTotal

const theme = ref<ShareTheme>('card')
const posterPath = ref('')
const saving = ref(false)
const wordIndex = ref(0)
let ready = false
let posterToken = 0

const dateText = computed(() => dateStrOf(Date.now()))
const percent = computed(() =>
  view.value.total ? Math.round((view.value.learned / view.value.total) * 100) : 0
)
const todayHeadline = computed(() =>
  view.value.allDone ? '今天的目标已完成' : `今日批次 ${view.value.newDoneToday}/${view.value.batchSize}`
)
const examCardText = computed(() => {
  const d = view.value.examDaysLeft
  return d === null ? '还没设置考试日期' : `距四级考试还有 ${d} 天`
})
const statLine = computed(
  () => `累计作答 ${total.value.answered} 次 · 学习 ${total.value.minutes} 分钟`
)

const poolList = computed<WordRow[]>(() => {
  const list = buildListenList()
  if (list.length) return list
  const learned = ALL_WORDS.filter((row) => memories.value[row[4]])
  if (learned.length) return learned
  return KEY_WORDS
})
const wordRow = computed<WordRow | null>(() => {
  const pool = poolList.value
  return pool.length ? pool[wordIndex.value % pool.length] : null
})
const wordLines = computed(() => (wordRow.value ? splitMeaning(wordRow.value[2]) : []))

const shareTitle = computed(() => {
  if (theme.value === 'word' && wordRow.value) {
    return `今日一词 · ${wordRow.value[0]} ${glossOf(wordRow.value)}`
  }
  if (view.value.learned > 0) {
    return `我已学 ${view.value.learned} 个四级词，连续打卡 ${stats.value.streak} 天`
  }
  return '每天几分钟，四级词汇过一遍'
})

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.arcTo(x + w, y, x + w, y + rr, rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr)
  ctx.lineTo(x + rr, y + h)
  ctx.arcTo(x, y + h, x, y + h - rr, rr)
  ctx.lineTo(x, y + rr)
  ctx.arcTo(x, y, x + rr, y, rr)
  ctx.closePath()
}

function wrapAll(ctx: any, text: string, maxWidth: number): string[] {
  const chars = Array.from(text)
  const lines: string[] = []
  let line = ''
  for (const ch of chars) {
    const test = line + ch
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawCardPoster(ctx: any) {
  const v = view.value
  const s = stats.value

  ctx.fillStyle = '#f6f5f1'
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

  const grad = ctx.createLinearGradient(0, 40, CANVAS_W, 960)
  grad.addColorStop(0, '#1b5e4b')
  grad.addColorStop(1, '#2b7a62')
  ctx.fillStyle = grad
  roundRect(ctx, 40, 40, 670, 920, 44)
  ctx.fill()

  ctx.beginPath()
  ctx.arc(690, 110, 140, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 46px sans-serif'
  ctx.fillText('词汇速认', 96, 142)
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = '24px sans-serif'
  ctx.fillText('CET-4 · 四级词汇', 96, 186)
  ctx.textAlign = 'right'
  ctx.fillText(dateText.value, 654, 142)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#fff'
  ctx.font = 'bold 108px sans-serif'
  ctx.fillText(String(v.learned), 96, 322)
  const numWidth = ctx.measureText(String(v.learned)).width
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = '26px sans-serif'
  ctx.fillText(`/ ${v.total} 词`, 96 + numWidth + 16, 322)

  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  roundRect(ctx, 96, 356, 558, 12, 6)
  ctx.fill()
  if (v.learned > 0) {
    ctx.fillStyle = '#f2d27a'
    roundRect(ctx, 96, 356, Math.max(12, (558 * Math.min(100, percent.value)) / 100), 12, 6)
    ctx.fill()
  }

  const cols = [
    { x: 96, num: String(v.mastered), label: '已掌握' },
    { x: 300, num: String(s.streak), label: '连续打卡（天）' },
    { x: 520, num: String(v.due), label: '待复习' }
  ]
  cols.forEach((c) => {
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 46px sans-serif'
    ctx.fillText(c.num, c.x, 470)
    ctx.fillStyle = 'rgba(255,255,255,0.65)'
    ctx.font = '22px sans-serif'
    ctx.fillText(c.label, c.x, 506)
  })

  ctx.fillStyle = '#fff'
  roundRect(ctx, 72, 560, 606, 286, 28)
  ctx.fill()
  ctx.fillStyle = '#8a9298'
  ctx.font = '24px sans-serif'
  ctx.fillText('今日进度', 104, 616)
  ctx.fillStyle = '#20262b'
  ctx.font = 'bold 34px sans-serif'
  ctx.fillText(todayHeadline.value, 104, 674)
  ctx.fillStyle = '#5b7d70'
  ctx.font = '26px sans-serif'
  ctx.fillText(examCardText.value, 104, 726)
  ctx.fillStyle = '#8a9298'
  ctx.font = '22px sans-serif'
  ctx.fillText(statLine.value, 104, 776)

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = '26px sans-serif'
  ctx.fillText('每天几分钟，四级词汇过一遍', 375, 906)
  ctx.textAlign = 'left'
}

function drawWordPoster(ctx: any) {
  const row = wordRow.value

  ctx.fillStyle = '#f6f5f1'
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

  ctx.fillStyle = '#fff'
  roundRect(ctx, 40, 40, 670, 920, 44)
  ctx.fill()

  const grad = ctx.createLinearGradient(0, 40, CANVAS_W, 340)
  grad.addColorStop(0, '#1b5e4b')
  grad.addColorStop(1, '#2b7a62')
  ctx.fillStyle = grad
  roundRect(ctx, 40, 40, 670, 300, 44)
  ctx.fill()
  ctx.fillRect(40, 250, 670, 90)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 36px sans-serif'
  ctx.fillText('词汇速认 · 今日一词', 96, 132)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = '24px sans-serif'
  ctx.fillText(dateText.value, 654, 132)
  ctx.textAlign = 'left'

  const word = row ? row[0] : ''
  let size = 96
  ctx.font = `bold ${size}px sans-serif`
  while (size > 48 && ctx.measureText(word).width > 558) {
    size -= 4
    ctx.font = `bold ${size}px sans-serif`
  }
  ctx.fillStyle = '#fff'
  ctx.fillText(word, 96, 246)
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = '30px sans-serif'
  ctx.fillText(`/${normalizePhon(row ? row[1] : '')}/`, 96, 298)

  let top = 440
  const tag = row ? tagText(row[3]) : ''
  if (tag) {
    ctx.font = '20px sans-serif'
    const tw = ctx.measureText(tag).width + 28
    ctx.fillStyle = '#fbf1de'
    roundRect(ctx, 96, 388, tw, 34, 17)
    ctx.fill()
    ctx.fillStyle = '#b57a1e'
    ctx.fillText(tag, 110, 411)
    top = 478
  }

  if (row) {
    ctx.fillStyle = '#3c434a'
    ctx.font = '32px sans-serif'
    const all: string[] = []
    for (const part of wordLines.value) all.push(...wrapAll(ctx, part, 558))
    const shown = all.slice(0, 4)
    if (all.length > 4 && shown.length) {
      let last = shown[shown.length - 1]
      while (last.length > 1 && ctx.measureText(`${last}…`).width > 558) {
        last = last.slice(0, -1)
      }
      shown[shown.length - 1] = `${last}…`
    }
    shown.forEach((line, i) => {
      ctx.fillText(line, 96, top + i * 48)
    })
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.08)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(96, 812)
  ctx.lineTo(654, 812)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#8a9298'
  ctx.font = '26px sans-serif'
  ctx.fillText('每天几分钟，四级词汇过一遍', 375, 866)
  ctx.fillStyle = '#1b5e4b'
  ctx.font = '22px sans-serif'
  ctx.fillText('词汇速认 · 四级词汇', 375, 912)
  ctx.textAlign = 'left'
}

async function drawPoster() {
  await nextTick()
  const ctx = uni.createCanvasContext('shareCard', instance?.proxy)
  if (theme.value === 'word') drawWordPoster(ctx)
  else drawCardPoster(ctx)
  await new Promise<void>((resolve) => {
    ctx.draw(false, () => resolve())
  })
}

function exportPoster(): Promise<string> {
  return new Promise((resolve, reject) => {
    uni.canvasToTempFilePath(
      {
        canvasId: 'shareCard',
        x: 0,
        y: 0,
        width: CANVAS_W,
        height: CANVAS_H,
        destWidth: CANVAS_W,
        destHeight: CANVAS_H,
        fileType: 'png',
        success: (res) => resolve(res.tempFilePath),
        fail: (err) => reject(err)
      },
      instance?.proxy
    )
  })
}

async function preparePoster() {
  const token = ++posterToken
  try {
    await drawPoster()
    const path = await exportPoster()
    if (token === posterToken) posterPath.value = path
  } catch {
    // 生成失败不影响页面预览，点「保存图片」时会再试一次
  }
}

async function savePoster() {
  if (saving.value) return
  saving.value = true
  try {
    if (!posterPath.value) {
      await drawPoster()
      posterPath.value = await exportPoster()
    }
    await new Promise<void>((resolve, reject) => {
      uni.saveImageToPhotosAlbum({
        filePath: posterPath.value,
        success: () => resolve(),
        fail: (err) => reject(err)
      })
    })
    uni.showToast({ title: '已保存到相册', icon: 'success' })
  } catch (err: any) {
    const msg = String(err?.errMsg || err?.message || '')
    if (/auth|deny|denied|authorize/i.test(msg)) {
      uni.showModal({
        title: '需要相册权限',
        content: '保存分享卡片需要访问相册，请在设置里允许「添加到相册」',
        confirmText: '去设置',
        success: (res) => {
          if (res.confirm) uni.openSetting({})
        }
      })
    } else if (!msg || /not supported|not a function|undefined/i.test(msg)) {
      uni.showToast({ title: '当前环境不支持保存，请截图分享', icon: 'none' })
    } else {
      uni.showToast({ title: '保存失败，请重试', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

function pickTheme(t: ShareTheme) {
  if (theme.value === t) return
  theme.value = t
  posterPath.value = ''
  if (ready) void preparePoster()
}

function nextWord() {
  const pool = poolList.value
  if (pool.length <= 1) return
  wordIndex.value = (wordIndex.value + 1) % pool.length
  posterPath.value = ''
  if (ready) void preparePoster()
}

function leave() {
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onLoad((options) => {
  theme.value = options?.tab === 'word' ? 'word' : 'card'
})

onReady(() => {
  ready = true
  void preparePoster()
})

onShow(() => {
  refreshPlan()
  refreshStats()
  if (ready) void preparePoster()
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: `/pages/share/share?tab=${theme.value}`,
  imageUrl: posterPath.value || undefined
}))

onShareTimeline(() => ({
  title: shareTitle.value,
  query: `tab=${theme.value}`
}))
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-bottom: calc(env(safe-area-inset-bottom) + 40rpx);
  box-sizing: border-box;
}

.bar {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 32rpx 8rpx;
  box-sizing: border-box;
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
.bar-space {
  min-width: 80rpx;
}

.tabs {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
  padding: 8rpx;
  background: #eceae3;
  border-radius: 999rpx;
}
.tab {
  padding: 12rpx 36rpx;
  font-size: 24rpx;
  color: #6b7379;
  border-radius: 999rpx;
}
.tab.on {
  background: #fff;
  color: #1b5e4b;
  font-weight: 600;
  box-shadow: 0 4rpx 12rpx rgba(27, 94, 75, 0.08);
}

.preview {
  margin-top: 24rpx;
}

.poster {
  width: 600rpx;
  height: 800rpx;
  box-sizing: border-box;
  overflow: hidden;
}

/* 打卡卡片预览（按 750×1000 画布等比缩放） */
.card-poster {
  padding: 50rpx 50rpx 0;
  background: linear-gradient(150deg, #1b5e4b 0%, #2b7a62 100%);
  border-radius: 40rpx;
  display: flex;
  flex-direction: column;
  box-shadow: 0 16rpx 40rpx rgba(27, 94, 75, 0.18);
}
.p-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.p-brand-wrap {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.p-brand {
  font-size: 41rpx;
  font-weight: 600;
  color: #fff;
}
.p-brand-sub {
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.7);
}
.p-date {
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.7);
  padding-top: 8rpx;
}
.p-learned {
  margin-top: 26rpx;
  display: flex;
  align-items: baseline;
  gap: 14rpx;
}
.p-learned-num {
  font-size: 96rpx;
  font-weight: 600;
  color: #fff;
  line-height: 1.05;
}
.p-learned-total {
  font-size: 23rpx;
  color: rgba(255, 255, 255, 0.72);
}
.p-bar {
  height: 11rpx;
  margin-top: 18rpx;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999rpx;
  overflow: hidden;
}
.p-bar-fill {
  height: 100%;
  background: #f2d27a;
  border-radius: 999rpx;
}
.p-stats {
  display: flex;
  margin-top: 34rpx;
}
.p-stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.p-stat-num {
  font-size: 41rpx;
  font-weight: 600;
  color: #fff;
  line-height: 1.1;
}
.p-stat-label {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.65);
}
.p-inner {
  margin-top: 40rpx;
  padding: 30rpx 28rpx;
  background: #fff;
  border-radius: 26rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.p-inner-label {
  font-size: 21rpx;
  color: #8a9298;
}
.p-inner-main {
  font-size: 30rpx;
  font-weight: 600;
  color: #20262b;
}
.p-inner-line {
  font-size: 20rpx;
  color: #8a9298;
}
.p-inner-line.exam {
  font-size: 23rpx;
  color: #5b7d70;
}
.p-slogan {
  margin-top: auto;
  padding-bottom: 26rpx;
  text-align: center;
  font-size: 23rpx;
  color: rgba(255, 255, 255, 0.85);
}

/* 单词卡片预览 */
.word-poster {
  background: #fff;
  border-radius: 40rpx;
  display: flex;
  flex-direction: column;
  box-shadow: 0 16rpx 40rpx rgba(27, 94, 75, 0.12);
}
.w-head {
  height: 268rpx;
  padding: 44rpx 50rpx 0;
  background: linear-gradient(150deg, #1b5e4b 0%, #2b7a62 100%);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
.w-head-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.w-brand {
  font-size: 32rpx;
  font-weight: 600;
  color: #fff;
}
.w-date {
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.7);
}
.w-word {
  margin-top: 26rpx;
  font-size: 84rpx;
  font-weight: 600;
  color: #fff;
  line-height: 1.15;
  word-break: break-word;
}
.w-word.long {
  font-size: 56rpx;
}
.w-phon {
  margin-top: 10rpx;
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.78);
}
.w-body {
  flex: 1;
  padding: 40rpx 50rpx 34rpx;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 0;
}
.w-tag {
  align-self: flex-start;
  padding: 6rpx 20rpx;
  font-size: 19rpx;
  color: #b57a1e;
  background: #fbf1de;
  border-radius: 999rpx;
}
.w-lines {
  margin-top: 26rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  overflow: hidden;
}
.w-line {
  font-size: 28rpx;
  line-height: 1.5;
  color: #3c434a;
}
.w-foot {
  margin-top: auto;
  padding-top: 24rpx;
  border-top: 1rpx solid #eef0ee;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
}
.w-slogan {
  font-size: 23rpx;
  color: #8a9298;
}
.w-brand2 {
  font-size: 20rpx;
  color: #1b5e4b;
}

.switch-word {
  margin-top: 24rpx;
  padding: 12rpx 36rpx;
  font-size: 24rpx;
  color: #1b5e4b;
  background: #fff;
  border: 1rpx solid #d9ddd9;
  border-radius: 999rpx;
}

.actions {
  width: 100%;
  margin-top: 28rpx;
  padding: 0 56rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  box-sizing: border-box;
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
  font-weight: 500;
}
.btn.ghost {
  background: #fff;
  border: 1rpx solid #d9ddd9;
  color: #4a5057;
}
.btn.ghost.busy {
  opacity: 0.6;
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
.tip {
  margin-top: 18rpx;
  font-size: 20rpx;
  color: #a8aeb3;
}

.poster-canvas {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 750px;
  height: 1000px;
}
</style>
