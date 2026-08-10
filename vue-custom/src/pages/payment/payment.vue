<template>
  <view class="payment-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="收银台" show-back mode="solid"></custom-navbar>

    <!-- 金额卡片 -->
    <view class="amount-card">
      <view class="amount-ring ring-1"></view>
      <view class="amount-ring ring-2"></view>
      <view class="amount-label">支付金额</view>
      <view class="amount-value">
        <text class="yen">¥</text>
        <text class="amount">{{ amount }}</text>
      </view>
      <view class="order-no">订单号：{{ orderNo }}</view>
    </view>

    <!-- 支付方式 -->
    <view class="payment-section">
      <view class="section-title">选择支付方式</view>
      <view class="payment-list">
        <view
          v-for="item in paymentMethods"
          :key="item.id"
          class="payment-item"
          :class="{ 'is-selected': paymentMethod === item.id }"
          @tap="onSelectPayment(item.id)"
        >
          <view class="payment-icon" :class="'image-' + item.id">
            <image :src="`/static/icons/${item.icon}.png`" mode="aspectFit"></image>
          </view>
          <view class="payment-info">
            <view class="payment-name">{{ item.name }}</view>
            <view class="payment-desc">{{ item.desc }}</view>
          </view>
          <view class="payment-check">
            <view class="check-circle" v-if="paymentMethod === item.id">
              <text>✓</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 安全提示 -->
      <view class="secure-tip">
        <view class="secure-ico">
          <image src="/static/icons/verify.png" mode="aspectFit"></image>
        </view>
        <text>本支付为演示环境模拟，不会产生真实扣款</text>
      </view>
    </view>

    <!-- 安全区占位 -->
    <view class="safe-bottom"></view>

    <!-- 底部按钮 -->
    <view class="pay-bar">
      <button class="pay-btn" @tap="onConfirmPay">
        确认支付 ¥{{ amount }}
      </button>
    </view>
  </view>
</template>

<script>
// pages/payment/payment.vue — MD3 收银台：承接 confirmOrder 跳转，完成支付推进与订单跟踪跳转
import toast from '../../utils/toast'
import { emit, EVENTS } from '../../utils/eventBus'
import { authCloudCall } from '../../utils/request'
import { getCurrentOrder, setCurrentOrder } from '../../utils/store/orderStore'

export default {
  data() {
    return {
      orderId: '',
      orderNo: '',
      amount: 0,
      balance: 0, // 钱包余额（演示环境 mock 为 0）
      paymentMethod: 'wechat',
      paymentMethods: [
        { id: 'wechat', name: '微信支付', icon: 'wechat', desc: '推荐' },
        { id: 'balance', name: '钱包余额', icon: 'wallet', desc: '¥0.00' }
      ]
    }
  },

  onLoad(options) {
    this.orderId = options.orderId || ''
    this.orderNo = options.orderNo || ''
    this.amount = Number(options.amount) || 0

    // 演示环境：查询钱包余额（无钱包则视为 0，展示"余额不足"引导）
    this.loadBalance()
  },

  methods: {
    // 查询钱包余额（Mock：无钱包数据时余额为 0）
    loadBalance() {
      authCloudCall('wallet', {
        action: 'getWalletInfo',
        data: {}
      }, { showError: false, showLoading: false }).then((res) => {
        const balance = (res && res.balance) || 0
        this.balance = balance
        this.paymentMethods = this.paymentMethods.map(m =>
          m.id === 'balance' ? { ...m, desc: `¥${Number(balance).toFixed(2)}` } : m
        )
      }).catch(() => {
        // 无钱包时保持 ¥0.00
      })
    },

    // 选择支付方式
    onSelectPayment(id) {
      this.paymentMethod = id
    },

    // 确认支付
    async onConfirmPay() {
      const { orderId, amount, paymentMethod, balance } = this

      if (!orderId) {
        toast.error('订单参数缺失')
        return
      }

      // 余额不足校验：选择钱包但余额不足时拦截
      if (paymentMethod === 'balance' && balance < amount) {
        toast.warning('余额不足，请选择微信支付')
        return
      }

      uni.showLoading({ title: '支付中...' })

      try {
        // 1. 创建支付（Mock 模式直接返回支付参数；金额由服务端从订单读取，防篡改）
        // 注意：payment 云函数没有 'pay' action，只有 createPayment
        await authCloudCall('payment', {
          action: 'createPayment',
          data: { orderId }
        }, { showLoading: false })

        // 2. 支付成功，调用 order.pay 推进订单状态 → matching
        await authCloudCall('order', {
          action: 'pay',
          data: { orderId }
        }, { showLoading: false })

        // 3. 更新本地当前订单状态并广播
        const current = getCurrentOrder()
        if (current && current._id === orderId) {
          const updated = { ...current, status: 'matching' }
          setCurrentOrder(updated)
          emit(EVENTS.ORDER_STATUS_CHANGED, { orderNo: this.orderNo, newStatus: 'matching' })
        }

        uni.hideLoading()
        toast.success('支付成功')

        setTimeout(() => {
          uni.redirectTo({ url: '/pages/orderTracking/orderTracking' })
        }, 600)
      } catch (err) {
        uni.hideLoading()
        console.error('[payment] 支付失败:', err)
        toast.error('支付失败，请重试')
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.payment-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 200rpx;
}

/* ========== 金额卡片 ========== */
.amount-card {
  position: relative;
  margin: 24rpx 28rpx 0;
  background: linear-gradient(160deg, #1A5ECB 0%, #2563EB 60%, #3B82F6 100%);
  border-radius: var(--radius-xl);
  padding: 56rpx 32rpx 48rpx;
  color: #FFFFFF;
  text-align: center;
  overflow: hidden;
  box-shadow: 0 8rpx 24rpx rgba(26, 94, 203, 0.35); /* 原 --shadow-brand */
}

.amount-ring {
  position: absolute;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.16);
}

.amount-ring.ring-1 {
  width: 360rpx;
  height: 360rpx;
  right: -120rpx;
  top: -140rpx;
}

.amount-ring.ring-2 {
  width: 240rpx;
  height: 240rpx;
  left: -80rpx;
  bottom: -110rpx;
}

.amount-label {
  font-size: 26rpx;
  opacity: 0.85;
  margin-bottom: 20rpx;
  letter-spacing: 0.04em;
  position: relative;
  z-index: 1;
}

.amount-value {
  display: flex;
  align-items: baseline;
  justify-content: center;
  margin-bottom: 20rpx;
  position: relative;
  z-index: 1;
}

.yen {
  font-size: 36rpx;
  font-weight: 600;
}

.amount {
  font-size: 76rpx;
  font-weight: 800;
  font-family: var(--font-mono);
  letter-spacing: -0.02em;
}

.order-no {
  font-size: 23rpx;
  opacity: 0.7;
  font-family: var(--font-mono);
  position: relative;
  z-index: 1;
}

/* ========== 支付方式 ========== */
.payment-section {
  padding: 32rpx 28rpx;
}

.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 20rpx;
  padding-left: 8rpx;
}

.payment-list {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-2);
}

.payment-item {
  display: flex;
  align-items: center;
  padding: 28rpx 28rpx;
  border-bottom: 1rpx solid var(--md-outline-variant);
  transition: background var(--duration-1) var(--ease-standard);
}

.payment-item:last-child {
  border-bottom: none;
}

.payment-item:active {
  background: var(--md-surface-container);
}

.payment-item.is-selected {
  background: var(--md-primary-container);
}

.payment-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: var(--radius-sm);
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 24rpx;
  flex-shrink: 0;
}

.payment-icon.image-wechat {
  background: rgba(7, 193, 96, 0.14);
}

.payment-icon.image-alipay {
  background: rgba(22, 119, 255, 0.12);
}

.payment-icon.image-balance {
  background: var(--md-warning-container);
}

.payment-icon image {
  width: 44rpx;
  height: 44rpx;
}

.payment-info {
  flex: 1;
}

.payment-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  margin-bottom: 4rpx;
}

.payment-desc {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
}

.payment-check {
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.check-circle {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: var(--md-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 8rpx rgba(26, 94, 203, 0.14);
}

.check-circle text {
  font-size: 22rpx;
  color: var(--md-on-primary);
  font-weight: 700;
}

/* ========== 安全提示 ========== */
.secure-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin-top: 28rpx;
}

.secure-ico {
  width: 36rpx;
  height: 36rpx;
  opacity: 0.6;
}

.secure-ico image {
  width: 100%;
  height: 100%;
}

.secure-tip text {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  opacity: 0.8;
}

/* ========== 安全区 ========== */
.safe-bottom {
  height: calc(100rpx + env(safe-area-inset-bottom));
}

/* ========== 底部支付栏 ========== */
.pay-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  z-index: 20;
}

.pay-btn {
  width: 100%;
  height: 100rpx;
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 32rpx;
  font-weight: 700;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(26, 94, 203, 0.35); /* 原 --shadow-brand */
  letter-spacing: 0.04em;
}

.pay-btn::after {
  border: none;
}

.pay-btn:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}
</style>
