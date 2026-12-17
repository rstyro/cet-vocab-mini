<template>
  <view class="page">
    <!-- 学习档案 -->
    <view class="card profile">
      <text class="p-title">学习档案</text>
      <view class="p-row">
        <view class="p-item">
          <text class="p-num">{{ view.learned }}</text>
          <text class="p-label">已学</text>
        </view>
        <view class="p-item">
          <text class="p-num">{{ view.mastered }}</text>
          <text class="p-label">已掌握</text>
        </view>
        <view class="p-item">
          <text class="p-num">{{ view.due }}</text>
          <text class="p-label">待复习</text>
        </view>
      </view>
      <view class="p-bar">
        <view class="p-bar-fill" :style="{ width: percent + '%' }" />
      </view>
      <view class="p-streak">
        <text class="p-streak-main">连续 {{ stats.streak }} 天</text>
        <text class="p-streak-sub"
          >累计作答 {{ total.answered }} 次 · 小测 {{ total.quiz }} 题 ·
          {{ total.minutes }} 分钟</text
        >
      </view>
      <text class="p-foot">记录只保存在本机，换手机或清缓存前请先导出备份</text>
    </view>

    <!-- 学习计划 -->
    <view class="card list">
      <view class="item" @tap="pickMode">
        <view class="icon">◐</view>
        <text class="item-text">学习模式</text>
        <text class="item-value">{{ view.modeName }}</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="pickDaily">
        <view class="icon">◎</view>
        <text class="item-text">每日新词</text>
        <text class="item-value">{{ view.dailyNew }} 个</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="openExamPicker">
        <view class="icon">◷</view>
        <text class="item-text">考试日期</text>
        <text class="item-value">{{ examValue }}</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="openStudy">
        <view class="icon">▶</view>
        <text class="item-text">继续学习</text>
        <text class="item-value">待学 {{ view.newRemainingToday }}</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <!-- 错词与备份 -->
    <view class="card list">
      <view class="item" @tap="goWrong">
        <view class="icon">
          <image class="icon-img" src="/static/images/icons/book.png" mode="aspectFit" />
        </view>
        <text class="item-text">错词本</text>
        <text class="item-value">{{ wrongN }} 个词</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="doExport">
        <view class="icon">⬇</view>
        <text class="item-text">导出学习记录</text>
        <text class="item-value">复制备份码</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="doImport">
        <view class="icon">⬆</view>
        <text class="item-text">导入学习记录</text>
        <text class="item-value">从剪贴板读取</text>
        <text class="arrow">›</text>
      </view>
      <view v-if="localBackup" class="item" @tap="doRestoreLocal">
        <view class="icon">
          <image class="icon-img" src="/static/images/icons/review.png" mode="aspectFit" />
        </view>
        <text class="item-text">从本机备份恢复</text>
        <text class="item-value">{{ localBackupText }}</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <!-- 分享 -->
    <view class="card list">
      <view class="item" @tap="goShareCard">
        <view class="icon">
          <image class="icon-img" src="/static/images/icons/image.png" mode="aspectFit" />
        </view>
        <text class="item-text">分享卡片</text>
        <text class="item-value">打卡 / 单词卡片</text>
        <text class="arrow">›</text>
      </view>
      <button class="item item-btn" open-type="share">
        <view class="icon">
          <image class="icon-img" src="/static/images/icons/share.png" mode="aspectFit" />
        </view>
        <text class="item-text">分享给好友</text>
        <text class="item-value">连续 {{ stats.streak }} 天</text>
        <text class="arrow">›</text>
      </button>
    </view>

    <!-- 其他 -->
    <view class="card list">
      <view class="item" @tap="confirmReset">
        <view class="icon warn">↺</view>
        <text class="item-text">清空学习记录</text>
        <text class="arrow">›</text>
      </view>
      <view class="item" @tap="showAbout">
        <view class="icon">i</view>
        <text class="item-text">关于词库与复习规则</text>
        <text class="arrow">›</text>
      </view>
    </view>

    <text class="ver">词汇速认 v1.2.0 · 本地 4450 词 / 4450 条音频</text>

    <wd-datetime-picker
      v-model="pickerTs"
      type="date"
      :visible="pickerVisible"
      :min-date="pickerMin"
      @confirm="onExamConfirm"
      @cancel="pickerVisible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app'
import { applyMemories, flushProgress, memories, useProgress } from '@/composables/useProgress'
import { wrongCount } from '@/composables/useWrongBook'
import {
  DAILY_OPTIONS,
  MODE_LIST,
  MODE_META,
  dateStrOf,
  planView,
  refreshPlan,
  setDailyNew,
  setExamDate,
  setMode,
  type StudyMode
} from '@/composables/usePlan'
import { refreshStats, statsTotal, statsView } from '@/utils/analytics'
import {
  decodeBackup,
  encodeBackup,
  mergeMemories,
  readLocalBackup,
  saveLocalBackup,
  type LocalBackup
} from '@/utils/backup'
import { formatDuration } from '@/utils/word'

const { reset } = useProgress()
const view = planView
const stats = statsView
const total = statsTotal
const wrongN = wrongCount
const localBackup = ref<LocalBackup | null>(readLocalBackup())
const percent = computed(() =>
  view.value.total ? Math.round((view.value.learned / view.value.total) * 100) : 0
)
const localBackupText = computed(() => {
  const b = localBackup.value
  if (!b) return ''
  const days = Math.max(0, Math.floor((Date.now() - b.at) / 86400000))
  const label = days <= 0 ? '今天' : days === 1 ? '昨天' : `${days} 天前`
  return `${label} · ${b.count} 词`
})
const shareTitle = computed(() => {
  const v = view.value
  if (v.learned > 0) {
    return `词汇速认 · 我已学 ${v.learned} 个四级词，连续打卡 ${stats.value.streak} 天`
  }
  return '词汇速认 · 四级 4450 词，碎片时间背完'
})

/* 考试日期 */
const pickerVisible = ref(false)
const pickerTs = ref(Date.now() + 90 * 86400000)
const pickerMin = Date.now()
const examValue = computed(() => {
  const v = view.value
  if (!v.examDate || v.examDaysLeft === null) return '未设置'
  if (v.examDaysLeft === 0) return `${v.examDate} · 已到考试日`
  return `${v.examDate} · 还剩 ${v.examDaysLeft} 天`
})
function openExamPicker() {
  const cur = view.value.examDate
  if (cur) {
    const ts = new Date(cur.replace(/-/g, '/')).getTime()
    if (Number.isFinite(ts) && ts >= pickerMin) pickerTs.value = ts
  }
  pickerVisible.value = true
}
function onExamConfirm(e: { value?: number | string }) {
  const ts = Number(e?.value)
  pickerVisible.value = false
  if (!Number.isFinite(ts)) return
  pickerTs.value = ts
  setExamDate(dateStrOf(ts))
  uni.showToast({ title: `已按考试日期调整为每天 ${view.value.dailyNew} 个`, icon: 'none' })
}

function goWrong() {
  uni.navigateTo({ url: '/pages/wrong/wrong' })
}

function goShareCard() {
  uni.navigateTo({ url: '/pages/share/share' })
}

/** 导出：写进剪贴板，同时在本机留一份草稿，用户忘了粘贴也能恢复 */
function doExport() {
  const count = Object.keys(memories.value).length
  if (!count) {
    uni.showToast({ title: '还没有学习记录', icon: 'none' })
    return
  }
  const code = encodeBackup(memories.value)
  saveLocalBackup(code, count)
  localBackup.value = readLocalBackup()
  uni.setClipboardData({
    data: code,
    success: () => {
      uni.showModal({
        title: '备份码已复制',
        showCancel: false,
        confirmText: '知道了',
        content: `共 ${count} 个词的记录，约 ${Math.max(1, Math.round(code.length / 1024))}KB。请粘贴到微信收藏或备忘录保存，换手机后回来粘贴导入。`
      })
    },
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
  })
}

function doImport() {
  uni.getClipboardData({
    success: ({ data }) => {
      confirmImport(data || '', '剪贴板')
    },
    fail: () => uni.showToast({ title: '没读到剪贴板', icon: 'none' })
  })
}

function doRestoreLocal() {
  const b = localBackup.value
  if (!b) return
  confirmImport(b.code, '本机备份')
}

/** 导入统一走「先解析、再确认、最后合并」，解析失败直接告诉用户原因 */
function confirmImport(code: string, from: string) {
  let info: ReturnType<typeof decodeBackup>
  try {
    info = decodeBackup(code)
  } catch (err) {
    uni.showModal({
      title: '导入失败',
      showCancel: false,
      content: err instanceof Error ? err.message : '备份内容读不出来'
    })
    return
  }
  const gapSeconds = info.at ? (Date.now() - info.at) / 1000 : -1
  const when =
    gapSeconds < 0 ? '时间未知' : gapSeconds < 60 ? '刚刚' : `${formatDuration(gapSeconds)}前`
  uni.showModal({
    title: `从${from}导入`,
    content: `备份含 ${info.count} 个词的记录（导出时间：${when}）。导入只补充和更新，已有的记录不会被覆盖成更差的状态。`,
    confirmText: '导入',
    success: (res) => {
      if (!res.confirm) return
      const merged = mergeMemories(memories.value, info.words)
      applyMemories(merged.next)
      flushProgress()
      refreshPlan()
      refreshStats()
      uni.showToast({ title: `新增 ${merged.added} · 更新 ${merged.updated}`, icon: 'none' })
    }
  })
}

function pickMode() {
  const keys = MODE_LIST.map((m) => m.key)
  uni.showActionSheet({
    itemList: MODE_LIST.map(
      (m) => `${m.name}（${m.key === 'custom' ? '自定义词量' : `${m.dailyNew} 词/天`}）`
    ),
    success: ({ tapIndex }) => {
      const mode = keys[tapIndex] as StudyMode | undefined
      if (!mode || mode === view.value.mode) return
      if (mode === 'custom') {
        pickDaily()
        return
      }
      uni.showModal({
        title: `切换到${MODE_META[mode].name}`,
        content: `${MODE_META[mode].desc}。已学记录全部保留。`,
        confirmText: '切换',
        success: (res) => {
          if (!res.confirm) return
          setMode(mode)
          uni.showToast({ title: '已切换', icon: 'none' })
        }
      })
    }
  })
}

function pickDaily() {
  uni.showActionSheet({
    itemList: DAILY_OPTIONS.map((n) => `${n} 词/天`),
    success: ({ tapIndex }) => {
      const n = DAILY_OPTIONS[tapIndex]
      if (!n) return
      setDailyNew(n)
      uni.showToast({ title: `已改为每天 ${n} 个`, icon: 'none' })
    }
  })
}

function openStudy() {
  uni.navigateTo({ url: '/pages/study/study' })
}

function confirmReset() {
  if (view.value.learned === 0) {
    uni.showToast({ title: '还没有学习记录', icon: 'none' })
    return
  }
  uni.showModal({
    title: '清空学习记录',
    content: `将忘记「已学 ${view.value.learned} 词」的全部记录，包括复习安排，此操作不可恢复。`,
    confirmText: '清空',
    confirmColor: '#c0392b',
    success: (res) => {
      if (!res.confirm) return
      reset()
      uni.showToast({ title: '已清空', icon: 'success' })
    }
  })
}

function showAbout() {
  uni.showModal({
    title: '关于词库与复习规则',
    showCancel: false,
    confirmText: '知道了',
    content:
      '词表 4450 条取自四级大纲词汇整理稿，含音标与释义；音频用在线语音合成生成，全部打包在分包内，不联网也能听。复习按记忆曲线安排：认识 → 1/3/7/15/30 天，模糊 → 明天，不认识 → 10 分钟后再来，并自动进错词本，答对一次自动移出。小测答对不升记忆盒，避免四选一蒙对推高掌握数；听写拼写拼对按正常认识升级记忆盒，拼错按不认识处理。支持听音辨词、看词选义、混合小测、听写拼写，以及听词连播与四档语速（0.8x / 1x / 1.25x / 1.5x）。设置考试日期后会按剩余词数自动调整每日新词量；到期复习较多时今日新词会自动调低。所有记录只存在本机，换手机前请先「导出学习记录」。'
  })
}

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: '/pages/tab-bar/me/me'
}))

onShareTimeline(() => ({
  title: shareTitle.value
}))

onShow(() => {
  refreshPlan()
  refreshStats()
  localBackup.value = readLocalBackup()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: 24rpx 24rpx 160rpx;
  background: #f6f5f1;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  box-sizing: border-box;
}

.card {
  background: #fff;
  border: 1rpx solid #e6e3da;
  border-radius: 24rpx;
  padding: 28rpx;
}

.p-title {
  font-size: 26rpx;
  color: #8a9298;
}
.p-row {
  display: flex;
  margin-top: 20rpx;
}
.p-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.p-num {
  font-size: 40rpx;
  font-weight: 600;
  color: #1b5e4b;
}
.p-label {
  font-size: 20rpx;
  color: #a8aeb3;
}
.p-bar {
  height: 8rpx;
  margin: 24rpx 0 14rpx;
  background: #ece9e1;
  border-radius: 999rpx;
  overflow: hidden;
}
.p-bar-fill {
  height: 100%;
  background: #1b5e4b;
  border-radius: 999rpx;
}
.p-foot {
  font-size: 20rpx;
  color: #b0b6bb;
}
.p-streak {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 14rpx;
}
.p-streak-main {
  font-size: 24rpx;
  font-weight: 600;
  color: #b57a1e;
}
.p-streak-sub {
  font-size: 18rpx;
  color: #a8aeb3;
  text-align: right;
}

.list {
  padding: 0 28rpx;
}
.item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  height: 108rpx;
  border-bottom: 1rpx solid #f1efe8;
}
.item:last-child {
  border-bottom: none;
}
.item-btn {
  width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border-radius: 0;
  font-size: inherit;
  line-height: normal;
  text-align: left;
  box-sizing: border-box;
}
.item-btn::after {
  border: none;
}
.icon {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: #eaf2ee;
  color: #1b5e4b;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon.warn {
  background: #fbeeec;
  color: #c0392b;
}
.icon-img {
  width: 28rpx;
  height: 28rpx;
}
.item-text {
  flex: 1;
  font-size: 28rpx;
  color: #303640;
}
.item-value {
  font-size: 24rpx;
  color: #8a9298;
}
.arrow {
  font-size: 32rpx;
  color: #c7ccd1;
}

.ver {
  margin-top: auto;
  padding: 24rpx 0 16rpx;
  text-align: center;
  font-size: 20rpx;
  color: #b0b6bb;
}
</style>
