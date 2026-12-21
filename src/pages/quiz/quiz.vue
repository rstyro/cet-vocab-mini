<template>
  <view class="page">
    <!-- 答题 -->
    <view v-if="!finished && hasQuestion" class="quiz">
      <view class="bar">
        <text class="bar-title">{{ typeName }}</text>
        <text class="bar-pos">{{ index + 1 }} / {{ total }}</text>
      </view>

      <view class="progress">
        <view class="track">
          <view class="fill" :style="{ width: percent + '%' }" />
        </view>
      </view>

      <view class="prompt">
        <template v-if="isSpell">
          <text class="prompt-hint">听发音，结合释义拼出单词</text>
          <view class="play spell-play" @tap="speak">
            <wd-icon name="headset" size="60rpx" color="#1b5e4b" />
            <text class="play-text">{{ playing ? '正在播放' : '点击播放' }}</text>
          </view>
          <text v-if="spellGloss" class="spell-gloss">{{ spellGloss }}</text>
        </template>
        <template v-else-if="current && current.type === 'listen'">
          <text class="prompt-hint">听发音，选出正确的中文意思</text>
          <view class="play" @tap="speak">
            <wd-icon name="headset" size="60rpx" color="#1b5e4b" />
            <text class="play-text">{{ playing ? '正在播放' : '点击播放' }}</text>
          </view>
        </template>
        <template v-else>
          <text class="prompt-hint">选出正确的中文意思</text>
          <text class="prompt-word">{{ current ? current.word[0] : '' }}</text>
          <text class="prompt-phon">/{{ normalizePhon(current ? current.word[1] : '') }}/</text>
        </template>
      </view>

      <view v-if="isSpell" class="spell-box">
        <wd-input
          v-model="spellInput"
          placeholder="输入单词拼写"
          clearable
          :disabled="showResult"
          :focus="spellFocus"
          confirm-type="done"
          custom-class="spell-field"
          @confirm="submitSpell"
        />
        <view class="spell-submit" :class="{ off: !canSubmit }" @tap="submitSpell">确认</view>
      </view>

      <view v-else class="options">
        <view
          v-for="(opt, i) in current ? current.options : []"
          :key="i"
          class="option"
          :class="optionClass(i)"
          @tap="choose(i)"
        >
          <text class="idx">{{ LETTERS[i] }}</text>
          <text class="opt-text">{{ opt }}</text>
        </view>
      </view>

      <view v-if="showResult && revealRow" class="reveal">
        <text class="reveal-word">{{ revealRow[0] }}</text>
        <text class="reveal-phon">/{{ normalizePhon(revealRow[1]) }}/</text>
        <text v-if="isSpell && !lastCorrect" class="spell-yours">
          你的拼写：{{ spellInput.trim() || '（空）' }}
        </text>
      </view>

      <view class="foot">
        <template v-if="showResult">
          <text class="foot-hint" :class="{ ok: lastCorrect }">{{ footHint }}</text>
          <view class="next" @tap="next">下一题 ›</view>
        </template>
        <text v-else-if="isSpell" class="foot-tip">拼错不要紧，错词会自动进入复习队列</text>
        <text v-else class="foot-tip">答错不要紧，错词会自动进入复习队列</text>
      </view>
    </view>

    <!-- 成绩 -->
    <view v-else-if="finished && total > 0" class="done">
      <view class="done-badge">
        <wd-icon
          :name="accuracy >= 80 ? 'check-circle' : 'edit'"
          size="64rpx"
          color="#1b5e4b"
        />
      </view>
      <text class="done-title">正确率 {{ accuracy }}%</text>
      <text class="done-sub"
        >答对 {{ correctCount }} / {{ answered }} · 用时 {{ durationText }}</text
      >

      <view v-if="wrongs.length" class="wrongs">
        <text class="wrongs-title">答错的 {{ wrongs.length }} 个词</text>
        <view v-for="w in wrongs" :key="w.file" class="wrong-row">
          <text class="wrong-word">{{ w.word }}</text>
          <text class="wrong-mean">{{ w.mean }}</text>
        </view>
      </view>

      <view class="done-actions">
        <template v-if="isSpell">
          <view class="btn ghost" @tap="restart('spell')">再听写一组</view>
        </template>
        <template v-else>
          <view class="btn ghost" @tap="restart('read')">换看词选义再来一组</view>
          <view class="btn ghost" @tap="startSpell">去听写 10 词</view>
        </template>
        <button class="btn ghost btn-share" open-type="share">分享成绩</button>
        <view class="btn primary" @tap="leave">返回</view>
      </view>
    </view>

    <!-- 词太少 -->
    <view v-else class="empty">
      <view class="empty-icon">
        <wd-icon
          :name="isSpell ? 'edit' : 'headset'"
          size="56rpx"
          color="#1b5e4b"
        />
      </view>
      <text class="empty-title">{{ isSpell ? '先学几个词再来听写' : '先学几个词再来测' }}</text>
      <text class="empty-sub">{{
        isSpell
          ? `听写只从已经学过的词里出题，至少需要 ${MIN_DICTATION_WORDS} 个`
          : `小测只从已经学过的词里出题，至少需要 ${MIN_QUIZ_WORDS} 个`
      }}</text>
      <view class="btn primary" @tap="goStudy">去学习</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShareAppMessage, onShareTimeline, onUnload } from '@dcloudio/uni-app'
import { answer, flushProgress } from '@/composables/useProgress'
import {
  buildDictation,
  buildQuiz,
  checkSpelling,
  glossOf,
  MIN_DICTATION_WORDS,
  MIN_QUIZ_WORDS,
  type QuizQuestion,
  type QuizType
} from '@/composables/useQuiz'
import { flushStats, trackQuiz } from '@/utils/analytics'
import {
  destroyAudio,
  playWord,
  stopWord,
  warmupAudio,
  type WordRow
} from '@/utils/audio'
import { formatDuration, normalizePhon } from '@/utils/word'

const LETTERS = ['A', 'B', 'C', 'D']
const AUTO_NEXT_MS = 1500
const SPELL_NEXT_MS = 2200

const questions = ref<QuizQuestion[]>([])
const spellWords = ref<WordRow[]>([])
const index = ref(0)
const picked = ref(-1)
const showResult = ref(false)
const lastCorrect = ref(false)
const correctCount = ref(0)
const answered = ref(0)
const wrongs = ref<{ file: string; word: string; mean: string }[]>([])
const startedAt = ref(Date.now())
const finishedAt = ref(0)
const finished = ref(false)
const playing = ref(false)
const type = ref<QuizType>('listen')
const spellInput = ref('')
const spellFocus = ref(false)

let timer: ReturnType<typeof setTimeout> | null = null

const isSpell = computed(() => type.value === 'spell')
const current = computed(() =>
  isSpell.value ? undefined : questions.value[index.value]
)
const spellWord = computed(() =>
  isSpell.value ? spellWords.value[index.value] : undefined
)
const hasQuestion = computed(() => Boolean(isSpell.value ? spellWord.value : current.value))
const revealRow = computed<WordRow | undefined>(() =>
  isSpell.value ? spellWord.value : current.value?.word
)
const total = computed(() =>
  isSpell.value ? spellWords.value.length : questions.value.length
)
const percent = computed(() => (total.value ? Math.round((index.value / total.value) * 100) : 0))
const accuracy = computed(() =>
  answered.value ? Math.round((correctCount.value / answered.value) * 100) : 0
)
const durationText = computed(() =>
  formatDuration(((finishedAt.value || Date.now()) - startedAt.value) / 1000)
)
const spellGloss = computed(() => (spellWord.value ? glossOf(spellWord.value) : ''))
const canSubmit = computed(() => !showResult.value && spellInput.value.trim().length > 0)
const footHint = computed(() => (lastCorrect.value ? '答对了' : '记一下，10 分钟后还会出现'))
const typeName = computed(() => {
  if (type.value === 'read') return '看词选义'
  if (type.value === 'mix') return '混合小测'
  if (type.value === 'spell') return '听写拼写'
  return '听音辨词'
})
const shareTitle = computed(() => {
  if (finished.value && total.value > 0) return `我在词汇速记${typeName.value}拿了 ${accuracy.value}%`
  return `来${typeName.value}测一测四级词汇`
})

function optionClass(i: number) {
  if (!showResult.value) return ''
  if (i === current.value?.answer) return 'right'
  if (i === picked.value) return 'wrong'
  return 'dim'
}

function focusSpell() {
  spellInput.value = ''
  spellFocus.value = false
  nextTick(() => {
    spellFocus.value = true
  })
}

async function speak() {
  const row = isSpell.value ? spellWord.value : current.value?.word
  if (!row) return
  playing.value = true
  try {
    await playWord(row)
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : '音频没加载出来，点一下重试'
    uni.showToast({ title: message, icon: 'none' })
  }
  playing.value = false
  const nextRow = isSpell.value
    ? spellWords.value[index.value + 1]
    : questions.value[index.value + 1]?.word
  // 下一题提前把包和文件备好（换包时省掉最明显的那一下等待）
  if (nextRow) void warmupAudio(nextRow[5], [nextRow[4]])
}

function choose(i: number) {
  if (showResult.value) return
  const item = current.value
  if (!item) return

  picked.value = i
  showResult.value = true
  answered.value += 1
  lastCorrect.value = i === item.answer

  if (lastCorrect.value) {
    correctCount.value += 1
    // 四选一有猜对概率：答对只推后到期时间，不升记忆盒
    answer(item.word[4], 'good', Date.now(), 'quiz')
  } else {
    // 答错的词直接按「不认识」处理，10 分钟后回到复习队列
    answer(item.word[4], 'again', Date.now(), 'quiz')
    wrongs.value.push({
      file: item.word[4],
      word: item.word[0],
      mean: item.word[2]
    })
  }

  timer = setTimeout(next, AUTO_NEXT_MS)
}

function submitSpell() {
  if (showResult.value) return
  const row = spellWord.value
  if (!row) return
  if (!spellInput.value.trim()) {
    uni.showToast({ title: '先输入拼写', icon: 'none' })
    return
  }

  uni.hideKeyboard?.()
  showResult.value = true
  answered.value += 1
  lastCorrect.value = checkSpelling(spellInput.value, row[0])

  if (lastCorrect.value) {
    correctCount.value += 1
    // 听写是主动回忆，拼对正常升级记忆盒
    answer(row[4], 'good', Date.now())
  } else {
    answer(row[4], 'again', Date.now(), 'quiz')
    wrongs.value.push({
      file: row[4],
      word: row[0],
      mean: row[2]
    })
  }

  timer = setTimeout(next, SPELL_NEXT_MS)
}

function next() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  if (index.value + 1 >= total.value) {
    finishedAt.value = Date.now()
    finished.value = true
    flushProgress()
    flushStats()
    trackQuiz({
      total: answered.value,
      correct: correctCount.value,
      type:
        type.value === 'read'
          ? 1
          : type.value === 'mix'
            ? 2
            : type.value === 'spell'
              ? 3
              : 0,
      seconds: (finishedAt.value - startedAt.value) / 1000
    })
    return
  }
  index.value += 1
  picked.value = -1
  showResult.value = false
  lastCorrect.value = false
  spellInput.value = ''
  if (isSpell.value) focusSpell()
  else if (current.value?.type === 'listen') void speak()
}

function restart(nextType: QuizType = type.value) {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  stopWord()
  type.value = nextType
  if (nextType === 'spell') {
    spellWords.value = buildDictation(10)
    questions.value = []
  } else {
    questions.value = buildQuiz(10, nextType)
    spellWords.value = []
  }
  index.value = 0
  picked.value = -1
  showResult.value = false
  lastCorrect.value = false
  correctCount.value = 0
  answered.value = 0
  wrongs.value = []
  startedAt.value = Date.now()
  finishedAt.value = 0
  finished.value = false
  spellInput.value = ''
  spellFocus.value = false
  if (!total.value) return
  // 先预热首题所在分包，首题「听音」不再等包下载和播放器初始化
  const firstRow = nextType === 'spell' ? spellWords.value[0] : questions.value[0]?.word
  if (firstRow) void warmupAudio(firstRow[5], [firstRow[4]])
  if (nextType === 'spell') {
    focusSpell()
    void speak()
  } else if (questions.value[0]?.type === 'listen') {
    void speak()
  }
}

function startSpell() {
  restart('spell')
}

function goStudy() {
  uni.redirectTo({ url: '/pages/study/study' })
}

function leave() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  stopWord()
  flushProgress()
  uni.navigateBack({
    fail: () => uni.switchTab({ url: '/pages/tab-bar/index/index' })
  })
}

onLoad((options) => {
  const q = options?.type
  restart(q === 'read' ? 'read' : q === 'mix' ? 'mix' : q === 'spell' ? 'spell' : 'listen')
})

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: `/pages/quiz/quiz?type=${type.value}`
}))

onShareTimeline(() => ({
  title: shareTitle.value,
  query: `type=${type.value}`
}))

onUnload(() => {
  if (timer) clearTimeout(timer)
  stopWord()
  destroyAudio()
  flushProgress()
  flushStats()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: #f6f5f1;
  display: flex;
  flex-direction: column;
}

.quiz {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
}

.bar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 24rpx 32rpx 8rpx;
}
.bar-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.bar-pos {
  font-size: 24rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}

.progress {
  padding: 12rpx 32rpx 0;
}
.track {
  height: 10rpx;
  background: #ece9e0;
  border-radius: 999rpx;
  overflow: hidden;
}
.fill {
  height: 100%;
  background: linear-gradient(90deg, #1b5e4b 0%, #2f7f66 100%);
  border-radius: 999rpx;
  transition: width 0.25s;
}

.prompt {
  padding: 56rpx 32rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}
.prompt-hint {
  font-size: 24rpx;
  color: #8a9298;
}
.prompt-word {
  font-size: 68rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
  text-align: center;
}
.prompt-phon {
  font-size: 28rpx;
  color: #97a09d;
  letter-spacing: 1rpx;
}

.play {
  margin-top: 8rpx;
  width: 220rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 30rpx 0 24rpx;
  background: linear-gradient(165deg, #ffffff 0%, #f2f8f5 100%);
  border: 1rpx solid #e4eee8;
  border-radius: 40rpx;
  box-shadow: 0 16rpx 32rpx rgba(24, 56, 44, 0.08);
  transition: transform 0.15s ease;
}
.play:active {
  transform: scale(0.97);
}
.spell-play {
  width: auto;
  padding: 26rpx 56rpx;
}
.play-text {
  font-size: 22rpx;
  color: #5b7d70;
  letter-spacing: 1rpx;
}
.spell-gloss {
  font-size: 28rpx;
  color: #4a5057;
  text-align: center;
  line-height: 1.5;
}

.spell-box {
  flex: 1;
  padding: 0 32rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}
.spell-box :deep(.spell-field) {
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 22rpx;
  padding: 20rpx 22rpx;
  box-shadow: 0 8rpx 20rpx rgba(24, 56, 44, 0.04);
}
.spell-box :deep(.spell-field .wd-input__inner) {
  font-size: 34rpx;
  letter-spacing: 2rpx;
  color: #1f2529;
}
.spell-submit {
  height: 92rpx;
  border-radius: 24rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  box-shadow: 0 12rpx 26rpx rgba(27, 94, 75, 0.24);
  display: flex;
  align-items: center;
  justify-content: center;
}
.spell-submit.off {
  background: #b9c7c1;
  box-shadow: none;
}

.options {
  flex: 1;
  padding: 0 32rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}
.option {
  display: flex;
  align-items: center;
  gap: 20rpx;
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
  border-color: #1b5e4b;
  background: #eaf4ef;
  box-shadow: 0 10rpx 24rpx rgba(27, 94, 75, 0.12);
}
.option.wrong {
  border-color: #c0392b;
  background: #fbeeec;
  box-shadow: none;
}
.option.dim {
  opacity: 0.5;
  box-shadow: none;
}
.idx {
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: #f2f0e9;
  color: #8a9298;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.option.right .idx {
  background: #1b5e4b;
  color: #fff;
}
.opt-text {
  flex: 1;
  font-size: 28rpx;
  color: #303640;
  line-height: 1.5;
}

.foot {
  padding: 24rpx 32rpx 44rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  min-height: 96rpx;
}
.reveal {
  padding: 8rpx 32rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}
.reveal-word {
  font-size: 40rpx;
  font-weight: 600;
  color: #1b5e4b;
  letter-spacing: 1rpx;
}
.reveal-phon {
  font-size: 24rpx;
  color: #97a09d;
}
.spell-yours {
  margin-top: 6rpx;
  font-size: 24rpx;
  color: #c0392b;
}
.foot-tip {
  font-size: 20rpx;
  color: #b0b6bb;
}
.foot-hint {
  font-size: 24rpx;
  color: #c0392b;
}
.foot-hint.ok {
  color: #1b5e4b;
}
.next {
  padding: 18rpx 36rpx;
  background: linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
  border-radius: 999rpx;
  box-shadow: 0 10rpx 22rpx rgba(27, 94, 75, 0.22);
}

.done {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 100rpx 32rpx 60rpx;
}
.done-badge {
  width: 148rpx;
  height: 148rpx;
  margin-bottom: 10rpx;
  border-radius: 48rpx;
  background: linear-gradient(160deg, #eff6f2 0%, #dfeee7 100%);
  border: 1rpx solid #e3ece7;
  box-shadow: 0 16rpx 34rpx rgba(24, 56, 44, 0.09);
  display: flex;
  align-items: center;
  justify-content: center;
}
.done-title {
  margin-top: 20rpx;
  font-size: 44rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
}
.done-sub {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: #8a9298;
}
.wrongs {
  width: 100%;
  margin-top: 40rpx;
  padding: 26rpx;
  background: #fff;
  border: 1rpx solid #ece8de;
  border-radius: 26rpx;
  box-shadow: 0 14rpx 34rpx rgba(24, 56, 44, 0.06);
}
.wrongs-title {
  font-size: 22rpx;
  color: #8a9298;
  letter-spacing: 1rpx;
}
.wrong-row {
  margin-top: 18rpx;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.wrong-word {
  font-size: 28rpx;
  font-weight: 600;
  color: #1f2529;
}
.wrong-mean {
  font-size: 22rpx;
  color: #8a9298;
  line-height: 1.5;
}
.done-actions {
  width: 100%;
  margin-top: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.btn {
  height: 92rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  letter-spacing: 1rpx;
}
.btn.ghost {
  background: #fff;
  border: 1rpx solid #ece8de;
  color: #4a5057;
  box-shadow: 0 8rpx 20rpx rgba(24, 56, 44, 0.04);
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
  line-height: 1;
  font-size: 28rpx;
}
.btn-share::after {
  border: none;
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
  font-size: 36rpx;
  font-weight: 600;
  color: #1f2529;
  letter-spacing: 1rpx;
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
