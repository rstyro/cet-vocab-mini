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
      <text class="p-foot">记录只存在本机，换手机或清缓存前先「导出到聊天」留一份</text>
    </view>

    <!-- 学习计划 -->
    <view class="card list">
      <view class="item" @tap="pickMode">
        <view class="icon"><wd-icon name="settings" size="30rpx" /></view>
        <text class="item-text">学习模式</text>
        <text class="item-value">{{ view.modeName }}</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="pickDaily">
        <view class="icon"><wd-icon name="calendar-line" size="24rpx" /></view>
        <text class="item-text">每日新词</text>
        <text class="item-value">{{ view.dailyNew }} 个</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="openExamPicker">
        <view class="icon"><wd-icon name="clock-circle" size="24rpx" /></view>
        <text class="item-text">考试日期</text>
        <text class="item-value">{{ examValue }}</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="openStudy">
        <view class="icon"><wd-icon name="play-circle" size="24rpx" /></view>
        <text class="item-text">继续学习</text>
        <text class="item-value">待学 {{ view.newRemainingToday }}</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="goPhonetic">
        <view class="icon"><wd-icon name="sound" size="30rpx" /></view>
        <text class="item-text">音标馆</text>
        <text class="item-value">已学 {{ phonemeProgress }}</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
    </view>

    <!-- 错词与备份 -->
    <view class="card list">
      <view class="item" @tap="goWrong">
        <view class="icon"><wd-icon name="book" size="30rpx" /></view>
        <text class="item-text">错词本</text>
        <text class="item-value">{{ wrongN }} 个词</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="doExport">
        <view class="icon"><wd-icon name="upload" size="30rpx" /></view>
        <text class="item-text">导出到聊天</text>
        <text class="item-value">发到自己的微信</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="doImport">
        <view class="icon"><wd-icon name="download" size="30rpx" /></view>
        <text class="item-text">从聊天恢复</text>
        <text class="item-value">选备份文件</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view v-if="localBackup" class="item" @tap="doRestoreLocal">
        <view class="icon"><wd-icon name="refresh" size="30rpx" /></view>
        <text class="item-text">从本机备份恢复</text>
        <text class="item-value">{{ localBackupText }}</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
    </view>

    <!-- 分享 -->
    <view class="card list">
      <view class="item" @tap="goShareCard">
        <view class="icon"><wd-icon name="image" size="30rpx" /></view>
        <text class="item-text">分享卡片</text>
        <text class="item-value">打卡 / 单词卡片</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <button class="item item-btn" open-type="share">
        <view class="icon"><wd-icon name="share-alt" size="28rpx" /></view>
        <text class="item-text">分享给好友</text>
        <text class="item-value">连续 {{ stats.streak }} 天</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </button>
    </view>

    <!-- 其他 -->
    <view class="card list">
      <view class="item" @tap="confirmReset">
        <view class="icon warn"><wd-icon name="delete" size="30rpx" /></view>
        <text class="item-text">清空学习记录</text>
        <wd-icon class="arrow" name="right" size="28rpx" />
      </view>
      <view class="item" @tap="aboutOpen = !aboutOpen">
        <view class="icon"><wd-icon name="info" size="30rpx" /></view>
        <text class="item-text">关于词库与复习规则</text>
        <text class="item-value">{{ aboutOpen ? '收起' : '展开' }}</text>
        <wd-icon class="arrow" :class="{ open: aboutOpen }" name="right" size="28rpx" />
      </view>
    </view>

    <!-- 关于：分块展开，不再把所有说明塞进一个弹窗 -->
    <view v-if="aboutOpen" class="card about">
      <view class="about-head">
        <text class="about-title">词库与复习规则</text>
        <text class="about-sub">记什么、怎么复习、数据存在哪，一屏看完</text>
      </view>

      <view class="about-sec">
        <view class="sec-head">
          <text class="sec-idx">01</text>
          <text class="sec-title">词库</text>
        </view>
        <view class="sec-body">
          <view class="kv">
            <text class="k">词量</text>
            <text class="v">{{ view.total }} 个四级词，带音标与中文释义</text>
          </view>
          <view class="kv">
            <text class="k">音频</text>
            <text class="v">全部打包在分包内，不联网也能听</text>
          </view>
        </view>
      </view>

      <view class="about-sec">
        <view class="sec-head">
          <text class="sec-idx">02</text>
          <text class="sec-title">复习节奏</text>
        </view>
        <view class="sec-body">
          <view class="kv">
            <text class="k">认识</text>
            <view class="chips">
              <text v-for="d in CURVE_DAYS" :key="d" class="chip">{{ d }} 天</text>
            </view>
          </view>
          <view class="kv">
            <text class="k">模糊</text>
            <text class="v">明天再练一次</text>
          </view>
          <view class="kv">
            <text class="k">不认识</text>
            <text class="v">10 分钟后再来一次，同时记进错词本</text>
          </view>
          <view class="kv">
            <text class="k">错词本</text>
            <text class="v">答对一次就自动移出，不用手动整理</text>
          </view>
        </view>
      </view>

      <view class="about-sec">
        <view class="sec-head">
          <text class="sec-idx">03</text>
          <text class="sec-title">小测与听写</text>
        </view>
        <view class="sec-body">
          <view class="kv">
            <text class="k">小测答对</text>
            <text class="v">不升记忆盒，避免四选一蒙对把掌握数推高</text>
          </view>
          <view class="kv">
            <text class="k">听写拼对</text>
            <text class="v">按「认识」正常升级记忆盒</text>
          </view>
          <view class="kv">
            <text class="k">答错拼错</text>
            <text class="v">按「不认识」处理，自动进复习队列</text>
          </view>
        </view>
      </view>

      <view class="about-sec">
        <view class="sec-head">
          <text class="sec-idx">04</text>
          <text class="sec-title">练习形式</text>
        </view>
        <view class="sec-body">
          <view class="chips">
            <text v-for="t in PRACTICE_TAGS" :key="t" class="tag">{{ t }}</text>
          </view>
          <text class="sec-note">听词连播支持 0.8x / 1x / 1.25x / 1.5x 四档语速</text>
        </view>
      </view>

      <view class="about-sec">
        <view class="sec-head">
          <text class="sec-idx">05</text>
          <text class="sec-title">计划与数据</text>
        </view>
        <view class="sec-body">
          <view class="kv">
            <text class="k">考试日期</text>
            <text class="v">按剩余词数自动折算每日新词量</text>
          </view>
          <view class="kv">
            <text class="k">复习到期</text>
            <text class="v">到期词多时今日新词自动调低，先清复习</text>
          </view>
          <view class="kv">
            <text class="k">数据</text>
            <text class="v">只存在本机，换手机前先「导出到聊天」留一份</text>
          </view>
        </view>
      </view>
    </view>

    <text class="ver">词汇速记 v1.2.0 · 本地 4450 词 / 4450 条音频</text>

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
import { phonemeProgressText, resetPhonetic } from '@/composables/usePhonetic'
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
import {
  canPickBackupFile,
  canShareBackupFile,
  exportBackupToChat,
  pickBackupFromChat
} from '@/utils/backupFile'
import { formatDuration } from '@/utils/word'

const { reset } = useProgress()
const view = planView
const stats = statsView
const total = statsTotal
const wrongN = wrongCount
const phonemeProgress = phonemeProgressText
const localBackup = ref<LocalBackup | null>(readLocalBackup())
const aboutOpen = ref(false)
/** 记忆曲线的复习间隔，和 useProgress 里的排期保持一致 */
const CURVE_DAYS = [1, 3, 7, 15, 30]
const PRACTICE_TAGS = ['听音辨词', '看词选义', '混合小测', '听写拼写', '听词连播']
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
    return `词汇速记 · 我已学 ${v.learned} 个四级词，连续打卡 ${stats.value.streak} 天`
  }
  return '词汇速记 · 四级 4450 词，碎片时间背完'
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

/** 导出：写成 .txt 发到聊天，同时在本机留一份，忘了发也能一键恢复 */
function doExport() {
  const count = Object.keys(memories.value).length
  if (!count) {
    uni.showToast({ title: '还没有学习记录', icon: 'none' })
    return
  }
  const code = encodeBackup(memories.value)
  saveLocalBackup(code, count)
  localBackup.value = readLocalBackup()

  if (!canShareBackupFile()) {
    // H5 预览或低版本基础库：退回复制备份码
    copyBackup(code, count, true)
    return
  }
  uni.showLoading({ title: '正在生成备份', mask: true })
  exportBackupToChat(code)
    .then(() => {
      uni.hideLoading()
      uni.showModal({
        title: '备份文件已发出',
        showCancel: false,
        confirmText: '知道了',
        content: `共 ${count} 个词的记录。换手机后，在「我的 → 从聊天恢复」里选中这个文件就能导入。`
      })
    })
    .catch((err: unknown) => {
      uni.hideLoading()
      if (isCancel(err)) return
      copyBackup(code, count, true)
    })
}

/** 用户在选择器或转发面板上点了取消，不算出错 */
function isCancel(err: unknown): boolean {
  const msg = (err as { errMsg?: string })?.errMsg ?? (err instanceof Error ? err.message : '')
  return /cancel/i.test(String(msg))
}

/** 兜底：环境不支持发文件时，仍旧复制备份码 */
function copyBackup(code: string, count: number, fallback = false) {
  uni.setClipboardData({
    data: code,
    success: () => {
      uni.showModal({
        title: fallback ? '已改为复制备份码' : '备份码已复制',
        showCancel: false,
        confirmText: '知道了',
        content: `共 ${count} 个词的记录，约 ${Math.max(1, Math.round(code.length / 1024))}KB。${
          fallback ? '当前环境不能直接发文件，请' : '请'
        }粘贴到微信收藏或备忘录保存，换手机后回来粘贴导入。`
      })
    },
    fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
  })
}

/** 从聊天里挑备份文件；环境不支持时退回读剪贴板 */
function doImport() {
  if (!canPickBackupFile()) {
    uni.getClipboardData({
      success: ({ data }) => confirmImport(data || '', '剪贴板'),
      fail: () => uni.showToast({ title: '没读到剪贴板', icon: 'none' })
    })
    return
  }
  uni.showLoading({ title: '选择备份文件', mask: true })
  pickBackupFromChat()
    .then((code) => {
      uni.hideLoading()
      confirmImport(code, '聊天文件')
    })
    .catch((err: unknown) => {
      uni.hideLoading()
      if (isCancel(err)) return
      uni.showModal({
        title: '这个文件读不出来',
        showCancel: false,
        content: '请选择导出时生成的「词汇速记-学习记录-日期.txt」再试一次。'
      })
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

function goPhonetic() {
  uni.navigateTo({ url: '/pages/phonetic/phonetic' })
}

function confirmReset() {
  if (view.value.learned === 0) {
    uni.showToast({ title: '还没有学习记录', icon: 'none' })
    return
  }
  uni.showModal({
    title: '清空学习记录',
    content: `将忘记「已学 ${view.value.learned} 词」的全部记录，包括复习安排和音标进度，此操作不可恢复。`,
    confirmText: '清空',
    confirmColor: '#c0392b',
    success: (res) => {
      if (!res.confirm) return
      reset()
      resetPhonetic()
      uni.showToast({ title: '已清空', icon: 'success' })
    }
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
  border: 1rpx solid #ece8de;
  border-radius: 28rpx;
  padding: 30rpx 28rpx;
  box-shadow: 0 12rpx 30rpx rgba(24, 56, 44, 0.05);
}

.p-title {
  font-size: 22rpx;
  color: #a8aeb3;
  letter-spacing: 2rpx;
}
.p-row {
  display: flex;
  margin-top: 18rpx;
}
.p-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.p-item + .p-item {
  padding-left: 24rpx;
  border-left: 1rpx solid #f3f1ea;
}
.p-num {
  font-size: 44rpx;
  font-weight: 600;
  color: #1b5e4b;
  line-height: 1.1;
  letter-spacing: 1rpx;
}
.p-label {
  font-size: 20rpx;
  color: #a8aeb3;
}
.p-bar {
  height: 10rpx;
  margin: 26rpx 0 16rpx;
  background: #ece9e0;
  border-radius: 999rpx;
  overflow: hidden;
}
.p-bar-fill {
  height: 100%;
  min-width: 12rpx;
  background: linear-gradient(90deg, #1b5e4b 0%, #2f7f66 100%);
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
  height: 116rpx;
  border-bottom: 1rpx solid #f3f1ea;
}
.item:last-child {
  border-bottom: none;
}
.item:active {
  background: #fbfaf6;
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
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #e3efe9 100%);
  color: #1b5e4b;
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon.warn {
  background: #fbeeec;
  color: #c0392b;
}

.item-text {
  flex: 1;
  font-size: 28rpx;
  color: #262c31;
  letter-spacing: 1rpx;
}
.item-value {
  font-size: 24rpx;
  color: #97a09d;
}
.arrow {
  color: #cbd0d4;
  transition: transform 0.2s;
}
.arrow.open {
  transform: rotate(90deg);
}

/* 关于：分块排版，避免长段文字糊成一片 */
.about {
  padding: 32rpx 28rpx 20rpx;
}
.about-head {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding-bottom: 24rpx;
  border-bottom: 1rpx solid #f3f1ea;
}
.about-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.about-sub {
  font-size: 22rpx;
  color: #a8aeb3;
}
.about-sec {
  padding: 26rpx 0 14rpx;
}
.about-sec + .about-sec {
  border-top: 1rpx solid #f4f2ec;
}
.sec-head {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 16rpx;
}
.sec-idx {
  font-size: 20rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  color: #1b5e4b;
  background: #eaf2ee;
  border-radius: 8rpx;
  padding: 4rpx 10rpx;
}
.sec-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #303640;
}
.sec-body {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding-left: 4rpx;
}
.kv {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}
.k {
  flex: none;
  width: 132rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: #8a9298;
}
.v {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.6;
  color: #4a5057;
}
.chips {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  padding-top: 2rpx;
}
.chip {
  font-size: 20rpx;
  line-height: 1.4;
  color: #1b5e4b;
  background: #eaf2ee;
  border-radius: 999rpx;
  padding: 4rpx 16rpx;
}
.tag {
  font-size: 22rpx;
  line-height: 1.4;
  color: #5b7d70;
  background: #f3f7f5;
  border: 1rpx solid #e2ebe7;
  border-radius: 12rpx;
  padding: 6rpx 16rpx;
}
.sec-note {
  margin-top: 4rpx;
  font-size: 20rpx;
  line-height: 1.6;
  color: #a8aeb3;
}

.ver {
  margin-top: auto;
  padding: 24rpx 0 16rpx;
  text-align: center;
  font-size: 20rpx;
  color: #b0b6bb;
}
</style>
