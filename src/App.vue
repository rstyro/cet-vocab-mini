<script setup lang="ts">
import { onLaunch, onShow, onHide, onError, onUnhandledRejection } from '@dcloudio/uni-app'
onLaunch(() => {
  console.log('App Launch')
})
onShow(() => {
  console.log('App Show')
})
onHide(() => {
  console.log('App Hide')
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
