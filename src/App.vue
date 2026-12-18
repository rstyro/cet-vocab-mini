<script setup lang="ts">
import { onLaunch, onShow, onHide, onError, onUnhandledRejection } from '@dcloudio/uni-app'
import { configureAudioOption, setAudioForeground } from '@/utils/audio'
onLaunch(() => {
  // iOS 静音键：全局音频选项要在播放前设置，放启动时最稳
  configureAudioOption()
})
onShow(() => {
  setAudioForeground(true)
})
onHide(() => {
  // 切后台后微信会拒绝 play()，先把待播任务取消掉
  setAudioForeground(false)
})
onError((error) => {
  console.error('[App Error]', error)
})
onUnhandledRejection(({ reason }) => {
  console.error('[Unhandled Rejection]', reason)
})
</script>

<style lang="scss">
@use '@wot-ui/ui/styles/theme/index.scss' as *;
</style>
