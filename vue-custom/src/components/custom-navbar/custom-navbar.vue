<template>
  <view class="nav-container" :style="{ paddingTop: statusBarHeight + 'px', height: totalHeight + 'px' }">
    <view class="nav-bar" :style="{ height: navBarHeight + 'px' }">
      <view class="nav-side nav-left">
        <view v-if="showBack" class="nav-btn" @tap="onBack" hover-class="nav-btn-hover">
          <image class="nav-back-icon" src="/static/icons/back.png" mode="aspectFit"></image>
        </view>
        <slot v-if="!showBack" name="left"></slot>
      </view>
      <view class="nav-title" :class="{ 'is-light': textColor === 'light' }">{{ title }}</view>
      <view class="nav-side nav-right">
        <slot name="right"></slot>
      </view>
    </view>
  </view>
  <!-- 占位（非透明模式需要） -->
  <view v-if="placeholder" class="nav-placeholder" :style="{ height: totalHeight + 'px' }"></view>
</template>

<script>
export default {
  name: 'CustomNavbar',
  options: {
    styleIsolation: 'shared'
  },
  props: {
    title: { type: String, default: '' },
    showBack: { type: Boolean, default: true },
    mode: { type: String, default: 'solid' }, // solid | transparent | gradient
    textColor: { type: String, default: 'dark' }, // dark | light
    placeholder: { type: Boolean, default: true }
  },
  data() {
    return {
      statusBarHeight: 20,
      navBarHeight: 44
    }
  },
  computed: {
    totalHeight() {
      return this.statusBarHeight + this.navBarHeight
    }
  },
  mounted() {
    try {
      const info = uni.getSystemInfoSync()
      this.statusBarHeight = info.statusBarHeight || 20
    } catch (e) {
      this.statusBarHeight = 20
    }
  },
  methods: {
    onBack() {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        uni.navigateBack()
      } else {
        uni.switchTab({ url: '/pages/home/home' })
      }
    }
  }
}
</script>

<style lang="scss">
.nav-placeholder {
  width: 100%;
}

.nav-container {
  width: 100%;
  position: relative;
  z-index: 100;
  background: #ffffff;
}

/* 透明/渐变模式背景透明（由页面提供底色） */
.nav-container.mode-transparent,
.nav-container.mode-gradient {
  background: transparent;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
}

.nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16rpx;
  box-sizing: border-box;
}

.nav-side {
  min-width: 120rpx;
  display: flex;
  align-items: center;
}

.nav-left {
  justify-content: flex-start;
}

.nav-right {
  justify-content: flex-end;
}

.nav-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.12s ease;
}

.nav-btn-hover {
  background: rgba(0, 0, 0, 0.08);
}

.nav-back-icon {
  width: 40rpx;
  height: 40rpx;
}

.nav-title {
  flex: 1;
  text-align: center;
  font-size: 32rpx;
  font-weight: 600;
  color: #1a1d24;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-title.is-light {
  color: #ffffff;
}
</style>
