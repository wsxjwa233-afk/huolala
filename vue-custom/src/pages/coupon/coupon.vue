<template>
  <!-- pages/coupon/coupon.vue — MD3 优惠券 -->
  <view class="coupon-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="我的优惠券" show-back mode="solid"></custom-navbar>

    <!-- Tab 切换（MD3 Segmented） -->
    <view class="tabs-wrap">
      <view class="tabs">
        <view
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-item"
          :class="{ active: currentTab === tab.key }"
          @tap="onTabChange(tab.key)"
        >
          {{ tab.text }}
        </view>
      </view>
    </view>

    <scroll-view scroll-y class="coupon-list" :style="`height: calc(100vh - ${selectMode ? '420rpx' : '280rpx'});`">
      <!-- 可用优惠券 -->
      <template v-if="currentTab === 'available'">
        <view
          v-for="item in availableCoupons"
          :key="item.id"
          class="coupon-item"
          @tap="onUseCoupon(item)"
        >
          <view class="coupon-left">
            <view class="coupon-value">
              <template v-if="item.amount > 0">
                <text class="yen">¥</text>
                <text class="amount">{{ item.amount }}</text>
              </template>
              <text v-else class="amount">{{ item.discount * 10 }}折</text>
            </view>
            <view v-if="item.threshold" class="coupon-threshold">满 {{ item.threshold }} 可用</view>
          </view>
          <view class="coupon-right">
            <view class="coupon-name">{{ item.name }}</view>
            <view class="coupon-desc">{{ item.desc }}</view>
            <view class="coupon-date">有效期至 {{ item.validDate }}</view>
            <button v-if="!selectMode" class="use-btn" @tap.stop="onUseCoupon(item)">立即使用</button>
            <view v-else class="select-hint">
              <view class="select-circle"><text>✓</text></view>
              点击选择
            </view>
          </view>
          <view class="coupon-notch top"></view>
          <view class="coupon-notch bottom"></view>
        </view>

        <view v-if="availableCoupons.length === 0" class="md-empty">
          <view class="md-empty-icon">
            <image src="/static/icons/coupon.png" mode="aspectFit"></image>
          </view>
          <view class="md-empty-title">暂无可用优惠券</view>
          <view class="md-empty-desc">快去领取更多优惠吧</view>
        </view>
      </template>

      <!-- 已使用 -->
      <template v-if="currentTab === 'used'">
        <view v-for="item in usedCoupons" :key="item.id" class="coupon-item is-used">
          <view class="coupon-left">
            <view class="coupon-value">
              <text class="yen">¥</text>
              <text class="amount">{{ item.amount }}</text>
            </view>
          </view>
          <view class="coupon-right">
            <view class="coupon-name">{{ item.name }}</view>
            <view class="coupon-date">已使用</view>
            <view class="used-stamp">已使用</view>
          </view>
          <view class="coupon-notch top"></view>
          <view class="coupon-notch bottom"></view>
        </view>

        <view v-if="usedCoupons.length === 0" class="md-empty">
          <view class="md-empty-icon">
            <image src="/static/icons/coupon.png" mode="aspectFit"></image>
          </view>
          <view class="md-empty-title">暂无已使用优惠券</view>
        </view>
      </template>

      <!-- 已过期 -->
      <template v-if="currentTab === 'expired'">
        <view v-for="item in expiredCoupons" :key="item.id" class="coupon-item is-expired">
          <view class="coupon-left">
            <view class="coupon-value">
              <text class="yen">¥</text>
              <text class="amount">{{ item.amount }}</text>
            </view>
          </view>
          <view class="coupon-right">
            <view class="coupon-name">{{ item.name }}</view>
            <view class="coupon-date">已过期</view>
            <view class="used-stamp expired">已过期</view>
          </view>
          <view class="coupon-notch top"></view>
          <view class="coupon-notch bottom"></view>
        </view>

        <view v-if="expiredCoupons.length === 0" class="md-empty">
          <view class="md-empty-icon">
            <image src="/static/icons/coupon.png" mode="aspectFit"></image>
          </view>
          <view class="md-empty-title">暂无已过期优惠券</view>
        </view>
      </template>

      <view class="safe-bottom"></view>
    </scroll-view>

    <!-- 选择模式下的底部按钮 -->
    <view v-if="selectMode" class="select-bar">
      <button class="no-coupon-btn" @tap="onNoCoupon">不使用优惠券</button>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      currentTab: 'available',
      selectMode: false,
      selectedId: '',
      tabs: [
        { key: 'available', text: '可用' },
        { key: 'used', text: '已使用' },
        { key: 'expired', text: '已过期' }
      ],
      availableCoupons: [],
      usedCoupons: [],
      expiredCoupons: []
    }
  },

  onLoad(options) {
    this.selectMode = (options || {}).mode === 'select'
    this.loadCoupons()
  },

  methods: {
    loadCoupons() {
      // 模拟数据
      const coupons = uni.getStorageSync('coupons') || [
        {
          id: 'c1',
          name: '新人专享券',
          desc: '满50减10元',
          amount: 10,
          threshold: 50,
          validDate: '2026-08-31',
          status: 'available'
        },
        {
          id: 'c2',
          name: '搬家专用券',
          desc: '满200减30元',
          amount: 30,
          threshold: 200,
          validDate: '2026-08-15',
          status: 'available'
        },
        {
          id: 'c3',
          name: '限时折扣券',
          desc: '8折优惠券',
          amount: 0,
          threshold: 100,
          discount: 0.8,
          validDate: '2026-07-15',
          status: 'expired'
        }
      ]

      this.availableCoupons = coupons.filter((c) => c.status === 'available')
      this.usedCoupons = coupons.filter((c) => c.status === 'used')
      this.expiredCoupons = coupons.filter((c) => c.status === 'expired')
    },

    onTabChange(tab) {
      this.currentTab = tab
    },

    onUseCoupon(item) {
      const coupon = this.availableCoupons.find((c) => c.id === item.id)
      if (!coupon) return

      if (this.selectMode) {
        uni.setStorageSync('selectedCoupon', coupon)
        uni.navigateBack()
      } else {
        uni.showToast({ title: '优惠券已领取', icon: 'success' })
      }
    },

    onNoCoupon() {
      if (this.selectMode) {
        uni.removeStorageSync('selectedCoupon')
        uni.navigateBack()
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.coupon-page {
  min-height: 100vh;
  background: var(--md-surface);
}

/* ========== Tab（MD3 Segmented） ========== */
.tabs-wrap {
  padding: 20rpx 28rpx 4rpx;
  background: var(--md-surface);
  position: sticky;
  top: 0;
  z-index: 10;
}

.tabs {
  display: flex;
  background: var(--md-surface-container-high);
  border-radius: var(--radius-full);
  padding: 6rpx;
  gap: 6rpx;
}

.tab-item {
  flex: 1;
  height: 68rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  font-weight: 500;
  border-radius: var(--radius-full);
  transition: all var(--duration-2) var(--ease-emphasized);
  box-sizing: border-box;
}

.tab-item.active {
  background: var(--md-surface-container-lowest);
  color: var(--md-primary);
  font-weight: 700;
  box-shadow: var(--shadow-2);
}

/* ========== 券列表 ========== */
.coupon-list {
  padding: 24rpx 28rpx;
  box-sizing: border-box;
}

/* Ticket 券卡片 */
.coupon-item {
  position: relative;
  display: flex;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-2);
  margin-bottom: 24rpx;
  transition: all var(--duration-2) var(--ease-emphasized);
}

.coupon-item:active {
  transform: scale(0.98);
  box-shadow: var(--shadow-1);
}

/* 左侧金额区 */
.coupon-left {
  width: 240rpx;
  flex-shrink: 0;
  background: linear-gradient(160deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 36rpx 16rpx;
  position: relative;
}

.coupon-value {
  display: flex;
  align-items: baseline;
}

.coupon-value .yen {
  font-size: 32rpx;
  font-weight: 700;
  font-family: var(--font-mono);
}

.coupon-value .amount {
  font-size: 64rpx;
  font-weight: 800;
  font-family: var(--font-mono);
  letter-spacing: -0.03em;
}

.coupon-threshold {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.85);
  margin-top: 6rpx;
}

/* 锯齿缺口 */
.coupon-notch {
  position: absolute;
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: var(--md-surface);
  left: 226rpx;
  z-index: 2;
}

.coupon-notch.top {
  top: -14rpx;
}

.coupon-notch.bottom {
  bottom: -14rpx;
}

/* 右侧信息区 */
.coupon-right {
  flex: 1;
  min-width: 0;
  padding: 28rpx 24rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.coupon-name {
  font-size: 29rpx;
  font-weight: 700;
  color: var(--md-on-surface);
}

.coupon-desc {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  margin-top: 6rpx;
}

.coupon-date {
  font-size: 21rpx;
  color: var(--md-outline);
  margin-top: 8rpx;
  font-family: var(--font-mono);
}

.use-btn {
  align-self: flex-end;
  height: 60rpx;
  padding: 0 32rpx;
  margin-top: 16rpx;
  border-radius: var(--radius-full);
  background: var(--md-primary);
  color: var(--md-on-primary);
  font-size: 24rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 60rpx;
}

.use-btn::after {
  border: none;
}

.select-hint {
  align-self: flex-end;
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 16rpx;
  font-size: 23rpx;
  color: var(--md-primary);
  font-weight: 600;
}

.select-circle {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: var(--md-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.select-circle text {
  font-size: 20rpx;
  color: var(--md-on-primary);
  font-weight: 700;
}

/* 已使用 / 已过期态 */
.coupon-item.is-used {
  opacity: 0.75;
}

.coupon-item.is-used .coupon-left {
  background: var(--md-surface-container-high);
  color: var(--md-on-surface-variant);
}

.coupon-item.is-expired .coupon-left {
  background: var(--md-surface-container-high);
  color: var(--md-outline);
}

.used-stamp {
  align-self: flex-end;
  margin-top: 16rpx;
  padding: 6rpx 20rpx;
  border: 2rpx solid var(--md-outline-variant);
  border-radius: var(--radius-full);
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  font-weight: 600;
  letter-spacing: 0.08em;
  transform: rotate(-6deg);
}

.used-stamp.expired {
  color: var(--md-outline);
}

/* ========== 安全区 / 底部 ========== */
.safe-bottom {
  height: 60rpx;
}

.select-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
}

.no-coupon-btn {
  width: 100%;
  height: 92rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-low);
  color: var(--md-on-surface-variant);
  font-size: 29rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.no-coupon-btn::after {
  border: none;
}

.no-coupon-btn:active {
  background: var(--md-surface-container-high);
}
</style>
