<template>
  <view class="probe">
    <text class="t">音频分包 1</text>
    <text class="s">本包只存放单词音频，正常不会进入这个页面</text>
  </view>
</template>

<script setup lang="ts"></script>

<style lang="scss" scoped>
.probe {
  padding: 48rpx 32rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.t {
  font-size: 32rpx;
  color: #303133;
}
.s {
  font-size: 26rpx;
  color: #909399;
}
</style>
