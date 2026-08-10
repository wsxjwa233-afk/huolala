<template>
  <!-- pages/profile/profile.vue — MD3 个人中心 -->
  <view class="profile-page">
    <!-- 用户 Hero 卡 -->
    <view class="user-hero">
      <view class="hero-ring ring-1"></view>
      <view class="hero-ring ring-2"></view>
      <view class="hero-grid"></view>
      <view class="user-info">
        <view class="avatar">{{ avatarText }}</view>
        <view class="user-detail">
          <view class="user-name">{{ userName }}</view>
          <view class="user-phone">{{ phone }}</view>
          <view class="user-tag">
            <view class="user-tag-dot"></view>
            <text>已实名认证</text>
          </view>
        </view>
        <view class="edit-btn" @tap="onEditProfile" hover-class="edit-hover">
          <image src="/static/icons/edit.png" mode="aspectFit"></image>
          <text>编辑</text>
        </view>
      </view>
    </view>

    <!-- 快捷入口 -->
    <view class="quick-grid">
      <view class="quick-item" @tap="goOrderList">
        <view class="quick-ico ico-order">
          <image src="/static/icons/order.png" mode="aspectFit"></image>
        </view>
        <text>我的订单</text>
      </view>
      <view class="quick-item" @tap="goCoupon">
        <view class="quick-ico ico-coupon">
          <image src="/static/icons/coupon.png" mode="aspectFit"></image>
        </view>
        <text>优惠券</text>
      </view>
      <view class="quick-item" @tap="goAddress">
        <view class="quick-ico ico-addr">
          <image src="/static/icons/location.png" mode="aspectFit"></image>
        </view>
        <text>常用地址</text>
      </view>
      <view class="quick-item" @tap="onCallService">
        <view class="quick-ico ico-svc">
          <image src="/static/icons/headset.png" mode="aspectFit"></image>
        </view>
        <text>客服中心</text>
      </view>
    </view>

    <!-- 功能列表 -->
    <view class="func-section">
      <view class="section-label">更多服务</view>
      <view class="func-group">
        <view class="func-item" @tap="onCallService" hover-class="func-hover">
          <view class="func-icon-wrapper wrap-orange">
            <image class="func-icon-img" src="/static/icons/headset.png" mode="aspectFit"></image>
          </view>
          <text class="func-text">客服中心</text>
          <view class="func-extra">7×24 小时在线</view>
          <text class="func-phone">10103636</text>
          <text class="func-arrow">›</text>
        </view>
        <view class="func-item" @tap="onComingSoon" hover-class="func-hover">
          <view class="func-icon-wrapper wrap-green">
            <image class="func-icon-img" src="/static/icons/help.png" mode="aspectFit"></image>
          </view>
          <text class="func-text">帮助与反馈</text>
          <view class="func-extra">常见问题解答</view>
          <text class="func-arrow">›</text>
        </view>
        <view class="func-item" @tap="onComingSoon" hover-class="func-hover">
          <view class="func-icon-wrapper wrap-gray">
            <image class="func-icon-img" src="/static/icons/setting.png" mode="aspectFit"></image>
          </view>
          <text class="func-text">设置</text>
          <view class="func-extra">通知与隐私</view>
          <text class="func-arrow">›</text>
        </view>
      </view>
    </view>

    <!-- 退出登录 -->
    <view class="logout-section">
      <view class="logout-btn" @tap="onLogout" hover-class="logout-hover">退出登录</view>
    </view>

    <!-- 安全区占位 -->
    <view class="safe-bottom"></view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      userName: '用户',
      phone: '138****8888',
      avatarText: '用'
    }
  },

  onShow() {
    const app = getApp()
    if (!app.globalData.isLoggedIn) {
      uni.redirectTo({ url: '/pages/login/login' })
      return
    }
    this.loadUserInfo()
  },

  methods: {
    loadUserInfo() {
      const app = getApp()
      const userInfo = app.globalData.userInfo || {}

      this.userName = userInfo.nickname || '用户'
      this.phone = userInfo.phone
        ? userInfo.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
        : '未登录'
      this.avatarText = (userInfo.nickname || '用').charAt(0)
    },

    onEditProfile() {
      uni.showToast({ title: '编辑资料功能开发中', icon: 'none' })
    },

    goOrderList() {
      uni.switchTab({ url: '/pages/orderList/orderList' })
    },

    goCoupon() {
      uni.navigateTo({ url: '/pages/coupon/coupon' })
    },

    goAddress() {
      uni.navigateTo({ url: '/pages/address/address' })
    },

    onComingSoon() {
      uni.showToast({ title: '功能开发中', icon: 'none' })
    },

    onCallService() {
      uni.makePhoneCall({
        phoneNumber: '10103636',
        fail: () => {
          uni.showToast({ title: '拨打失败', icon: 'none' })
        }
      })
    },

    onLogout() {
      uni.showModal({
        title: '确认退出',
        content: '确定要退出登录吗？',
        confirmColor: '#EF4444',
        success: (res) => {
          if (res.confirm) {
            const app = getApp()
            app.globalData.userInfo = null
            app.globalData.openid = null
            app.globalData.isLoggedIn = false
            app.globalData.currentOrder = null
            uni.clearStorageSync()
            // 使用 reLaunch 清空页面栈，防止返回到上一页
            uni.reLaunch({ url: '/pages/login/login' })
          }
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.profile-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 0;
  overflow-x: hidden;
}

/* ========== 用户 Hero 卡 ========== */
.user-hero {
  position: relative;
  margin: 24rpx 28rpx 0;
  background: linear-gradient(160deg, #1A5ECB 0%, #2563EB 60%, #3B82F6 100%);
  border-radius: var(--radius-xl);
  padding: 48rpx 32rpx 40rpx;
  color: var(--md-on-primary);
  overflow: hidden;
  box-shadow: var(--shadow-brand);
}

.hero-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.05) 1.5rpx, transparent 1.5rpx),
    linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1.5rpx, transparent 1.5rpx);
  background-size: 56rpx 56rpx;
}

.hero-ring {
  position: absolute;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.15);
}

.hero-ring.ring-1 {
  width: 320rpx;
  height: 320rpx;
  right: -100rpx;
  top: -120rpx;
}

.hero-ring.ring-2 {
  width: 200rpx;
  height: 200rpx;
  left: -60rpx;
  bottom: -90rpx;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 24rpx;
  position: relative;
  z-index: 1;
}

.avatar {
  width: 128rpx;
  height: 128rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48rpx;
  font-weight: 700;
  color: var(--md-on-primary);
  flex-shrink: 0;
  box-shadow: var(--shadow-3);
  border: 4rpx solid rgba(255, 255, 255, 0.35);
}

.user-detail {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 40rpx;
  font-weight: 700;
  margin-bottom: 10rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: -0.01em;
  text-shadow: 0 2rpx 4rpx rgba(0, 0, 0, 0.1);
}

.user-phone {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.85);
  font-family: var(--font-mono);
  letter-spacing: 0.02em;
}

.user-tag {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 14rpx;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-full);
  background: rgba(255, 255, 255, 0.16);
  border: 1rpx solid rgba(255, 255, 255, 0.3);
  align-self: flex-start;
}

.user-tag-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #6DF5B0;
  box-shadow: 0 0 8rpx rgba(109, 245, 176, 0.8);
}

.user-tag text {
  font-size: 20rpx;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
}

.edit-btn {
  display: flex;
  align-items: center;
  gap: 8rpx;
  height: 60rpx;
  padding: 0 24rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-full);
  font-size: 24rpx;
  color: var(--md-on-primary);
  flex-shrink: 0;
  border: 1.5rpx solid rgba(255, 255, 255, 0.35);
  transition: all var(--duration-2) var(--ease-emphasized);
  font-weight: 600;
}

.edit-btn image {
  width: 28rpx;
  height: 28rpx;
  filter: brightness(0) invert(1);
  opacity: 0.9;
}

.edit-hover {
  background: rgba(255, 255, 255, 0.32);
  transform: scale(0.95);
}

/* ========== 快捷入口 ========== */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16rpx;
  margin: 24rpx 28rpx 0;
}

.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 26rpx 8rpx 22rpx;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-1);
  transition: all var(--duration-2) var(--ease-emphasized);
}

.quick-item:active {
  transform: scale(0.94);
  background: var(--md-primary-container);
}

.quick-ico {
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.quick-ico image {
  width: 40rpx;
  height: 40rpx;
}

.ico-order { background: var(--md-primary-container); }
.ico-coupon { background: var(--md-warning-container); }
.ico-addr { background: var(--md-success-container); }
.ico-svc { background: var(--md-info-container); }

.quick-item text {
  font-size: 23rpx;
  font-weight: 500;
  color: var(--md-on-surface);
}

/* ========== 功能列表区 ========== */
.func-section {
  margin: 32rpx 28rpx 0;
}

.section-label {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--md-on-surface-variant);
  letter-spacing: 0.08em;
  margin-bottom: 16rpx;
  padding-left: 8rpx;
}

.func-group {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-2);
}

.func-item {
  display: flex;
  align-items: center;
  padding: 28rpx;
  border-bottom: 1rpx solid var(--md-outline-variant);
  min-height: 96rpx;
  box-sizing: border-box;
  position: relative;
  transition: background var(--duration-1) var(--ease-standard);
}

.func-item:last-child {
  border-bottom: none;
}

.func-hover {
  background: var(--md-surface-container);
}

.func-icon-wrapper {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  border-radius: var(--radius-sm);
  flex-shrink: 0;
  background: var(--md-primary-container);
  transition: transform var(--duration-2) var(--ease-emphasized);
}

.func-hover .func-icon-wrapper {
  transform: scale(1.08);
}

.func-icon-wrapper.wrap-orange { background: var(--md-warning-container); }
.func-icon-wrapper.wrap-green { background: var(--md-success-container); }
.func-icon-wrapper.wrap-gray { background: var(--md-surface-container-high); }

.func-icon-img {
  width: 36rpx;
  height: 36rpx;
}

.func-text {
  flex: 1;
  font-size: 29rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  letter-spacing: -0.01em;
}

.func-extra {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  margin-right: 16rpx;
}

.func-arrow {
  font-size: 36rpx;
  color: var(--md-outline);
  font-weight: 300;
  margin-left: 8rpx;
}

.func-phone {
  font-size: 24rpx;
  color: var(--md-primary);
  font-family: var(--font-mono);
  margin-right: 8rpx;
  font-weight: 600;
}

/* ========== 退出登录 ========== */
.logout-section {
  padding: 32rpx 28rpx;
  margin-bottom: calc(120rpx + env(safe-area-inset-bottom));
}

.logout-btn {
  width: 100%;
  height: 92rpx;
  background: var(--md-surface-container-lowest);
  border: 2rpx solid var(--md-error);
  border-radius: var(--radius-full);
  font-size: 30rpx;
  font-weight: 600;
  color: var(--md-error);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-1);
  transition: all var(--duration-2) var(--ease-emphasized);
}

.logout-hover {
  background: var(--md-error-container);
  transform: scale(0.98);
}

/* ========== 安全区 ========== */
.safe-bottom {
  display: none;
}
</style>
