<template>
  <view class="order-detail-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="订单详情" show-back mode="solid"></custom-navbar>

    <scroll-view scroll-y class="detail-scroll" style="height: 100vh;">
      <!-- 订单状态 -->
      <view class="status-bar">
        <view class="status-icon">
          <image src="/static/icons/check.png" mode="aspectFit"></image>
        </view>
        <view class="status-info">
          <text class="status-text">{{ statusText }}</text>
          <text v-if="order.status === 'matching'" class="status-desc">正在为您匹配附近的司机</text>
          <text v-if="order.status === 'accepted'" class="status-desc">司机已接单，正在前往装货地</text>
          <text v-if="order.status === 'transporting'" class="status-desc">货物运输中，请保持手机畅通</text>
          <text v-if="order.status === 'completed'" class="status-desc">感谢您的使用，欢迎再次下单</text>
        </view>
        <view class="status-ring"></view>
      </view>

      <!-- 司机信息 -->
      <view v-if="driverInfo" class="driver-card">
        <view class="driver-avatar">{{ driverInfo.avatarText || '司' }}</view>
        <view class="driver-info">
          <view class="driver-name">
            {{ driverInfo.name }}
            <text class="driver-star">★ {{ driverInfo.rating }}</text>
          </view>
          <view class="driver-car">{{ driverInfo.carPlate }} · {{ driverInfo.carType }}</view>
        </view>
        <view class="driver-actions">
          <button class="action-btn" hover-class="action-hover" @tap="onCallDriver">
            <image src="/static/icons/phone-blue.png" mode="aspectFit"></image>
          </button>
          <button class="action-btn" hover-class="action-hover" @tap="onMessageDriver">
            <image src="/static/icons/message.png" mode="aspectFit"></image>
          </button>
        </view>
      </view>

      <!-- 路线信息 -->
      <view class="section">
        <view class="section-title">货物路线</view>
        <view class="route-card">
          <view class="route-point from">
            <view class="point-dot"></view>
            <view class="point-info">
              <view class="point-label">装货地</view>
              <view class="point-address">{{ order.fromAddress.name }}</view>
              <view class="point-detail">{{ order.fromAddress.detail }}</view>
            </view>
          </view>
          <view class="route-line"></view>
          <view class="route-point to">
            <view class="point-dot"></view>
            <view class="point-info">
              <view class="point-label">卸货地</view>
              <view class="point-address">{{ order.toAddress.name }}</view>
              <view class="point-detail">{{ order.toAddress.detail }}</view>
            </view>
          </view>
        </view>
        <view class="map-btn" hover-class="map-btn-hover" @tap="onViewMap">
          <image src="/static/icons/location.png" mode="aspectFit"></image>
          <text>查看地图</text>
        </view>
      </view>

      <!-- 订单信息 -->
      <view class="section">
        <view class="section-title">订单信息</view>
        <view class="info-card">
          <view class="info-row">
            <text class="info-label">订单编号</text>
            <view class="info-value">
              <text class="mono">{{ order.orderNo }}</text>
              <text class="copy-btn" @tap="onCopyOrderNo">复制</text>
            </view>
          </view>
          <view class="info-row">
            <text class="info-label">服务类型</text>
            <text class="info-value">{{ order.serviceTypeText }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">用车时间</text>
            <text class="info-value">{{ order.bookTime }}</text>
          </view>
          <view v-if="order.goodsRemark" class="info-row">
            <text class="info-label">备注</text>
            <text class="info-value">{{ order.goodsRemark }}</text>
          </view>
        </view>
      </view>

      <!-- 费用明细 -->
      <view class="section">
        <view class="section-title">费用明细</view>
        <view class="info-card">
          <view class="info-row">
            <text class="info-label">起步价</text>
            <text class="info-value">¥{{ order.pricing.start }}</text>
          </view>
          <view v-if="order.pricing.mile > 0" class="info-row">
            <text class="info-label">超里程费</text>
            <text class="info-value">¥{{ order.pricing.mile }}</text>
          </view>
          <view v-if="order.pricing.extra > 0" class="info-row">
            <text class="info-label">增值服务</text>
            <text class="info-value">¥{{ order.pricing.extra }}</text>
          </view>
          <view class="info-row total">
            <text class="info-label">实付金额</text>
            <view class="info-value price-wrap">
              <text class="price-rmb">¥</text>
              <text class="price">{{ order.pricing.total }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 评价区域 -->
      <view v-if="order.status === 'completed'" class="section">
        <!-- 已评价 -->
        <view v-if="order.isEvaluated && evaluation">
          <view class="section-title">服务评价</view>
          <view class="info-card evaluation-card">
            <view class="eval-header">
              <view class="eval-stars">
                <image
                  v-for="star in starList"
                  :key="star"
                  :src="`/static/icons/star${star < evaluation.ratings.overall ? '-active' : ''}.png`"
                  mode="aspectFit"
                ></image>
              </view>
              <text class="eval-score">{{ evaluation.ratings.overall }}.0</text>
            </view>
            <view v-if="evaluation.tags && evaluation.tags.length > 0" class="eval-tags">
              <text v-for="(tag, index) in evaluation.tags" :key="index" class="eval-tag">{{ tag }}</text>
            </view>
            <view v-if="evaluation.content" class="eval-content">{{ evaluation.content }}</view>
            <view v-if="evaluation.images && evaluation.images.length > 0" class="eval-images">
              <image
                v-for="(img, index) in evaluation.images"
                :key="index"
                :src="img"
                :data-url="img"
                mode="aspectFill"
                @tap="onPreviewEvalImage"
              ></image>
            </view>
            <view class="eval-time">{{ evaluation.formattedTime }}</view>
          </view>
        </view>

        <!-- 未评价 -->
        <view v-else>
          <view class="section-title">服务评价</view>
          <view class="info-card eval-card">
            <view class="eval-placeholder">
              <image src="/static/icons/star.png" mode="aspectFit"></image>
              <text>完成评价可获得积分奖励</text>
            </view>
          </view>
        </view>
      </view>

      <view class="detail-safe-bottom"></view>
    </scroll-view>

    <!-- 底部操作 -->
    <view class="bottom-bar">
      <button
        v-if="order.status === 'pending' || order.status === 'matching'"
        class="md-btn md-btn--outlined bottom-btn"
        @tap="onCancelOrder"
      >取消订单</button>
      <button
        v-if="order.status === 'completed' && !order.isEvaluated"
        class="md-btn md-btn--filled bottom-btn"
        @tap="onGoToEvaluate"
      >去评价</button>
      <button
        v-if="order.status === 'completed' && !order.isEvaluated"
        class="md-btn md-btn--filled bottom-btn"
        @tap="onRateOrder"
      >再次下单</button>
      <button
        v-if="order.status === 'completed' && order.isEvaluated"
        class="md-btn md-btn--outlined bottom-btn"
        @tap="onRateOrder"
      >再次下单</button>
    </view>
  </view>
</template>

<script>
import toast from '../../utils/toast'
import { authCloudCall } from '../../utils/request'
import { getCurrentOrder } from '../../utils/store/orderStore'
import { setOrderData } from '../../utils/store/orderStore'

export default {
  data() {
    return {
      order: null,
      statusText: '',
      driverInfo: null,
      evaluation: null,
      starList: [0, 1, 2, 3, 4]
    }
  },

  onLoad(options) {
    const { id } = options
    if (id) {
      this.orderId = id
      this.loadOrder(id)
      this.refreshFromCloud(id)
    }
  },

  onShow() {
    // 刷新订单和评价状态（本地 + 云端）
    if (this.order?._id) {
      this.loadOrder(this.order._id)
      this.refreshFromCloud(this.order._id)
    }
  },

  methods: {
    // 从云端拉取最新订单状态（避免停留在详情页时状态陈旧）
    async refreshFromCloud(id) {
      try {
        const result = await authCloudCall('order', {
          action: 'getDetail',
          data: { id }
        })
        if (result && result._id) {
          this.applyOrder(result)
        }
      } catch (e) {
        console.log('刷新订单失败:', e)
      }
    },

    // 应用订单数据到页面
    applyOrder(order) {
      const statusText = getApp().globalData.orderStatus?.[order.status]?.text
        || order.statusText || order.status || ''
      this.order = order
      this.statusText = statusText
      this.driverInfo = order.driver || this.buildDriverInfo(order)

      // 如果订单已完成，加载评价
      if (order.status === 'completed') {
        this.loadEvaluation(order._id)
      }
    },

    // 本地兜底：从全局数据或本地存储加载订单
    loadOrder(id) {
      const order = getApp().globalData.currentOrder || getCurrentOrder()
      if (order && order._id === id) {
        this.applyOrder(order)
      }
    },

    // 构建司机信息
    buildDriverInfo(order) {
      if (!order.driverName) return null
      return {
        name: order.driverName,
        phone: order.driverPhone,
        avatarText: order.driverName.charAt(0),
        rating: order.driverRating || 5.0,
        carPlate: order.vehiclePlate || '',
        carType: order.vehicleType || ''
      }
    },

    // 加载评价
    async loadEvaluation(orderId) {
      try {
        const result = await authCloudCall('evaluation', {
          action: 'getOrderEvaluation',
          orderId
        })

        if (result) {
          this.evaluation = result
        }
      } catch (err) {
        console.error('加载评价失败:', err)
      }
    },

    // 联系司机
    onCallDriver() {
      if (this.driverInfo?.phone) {
        uni.makePhoneCall({
          phoneNumber: this.driverInfo.phone
        })
      }
    },

    // 发送消息
    onMessageDriver() {
      const { order } = this
      if (order?.driverOpenid) {
        uni.navigateTo({
          url: `/pages/chat/chat?driverOpenid=${order.driverOpenid}&orderId=${order._id}`
        })
      } else {
        toast.info('司机信息不存在')
      }
    },

    // 查看地图
    onViewMap() {
      const { order } = this
      if (order?.fromAddress) {
        uni.openLocation({
          latitude: order.fromAddress.lat || 39.908823,
          longitude: order.fromAddress.lng || 116.397470,
          name: order.fromAddress.name,
          address: order.fromAddress.address
        })
      }
    },

    // 取消订单
    onCancelOrder() {
      const { order } = this
      uni.showModal({
        title: '确认取消',
        content: '确定要取消此订单吗？取消后订单将无法恢复。',
        confirmColor: '#EF4444',
        success: async (res) => {
          if (res.confirm) {
            try {
              await authCloudCall('order', {
                action: 'cancel',
                data: { orderId: order._id }
              })
              toast.success('订单已取消')
              setTimeout(() => {
                uni.navigateBack()
              }, 1500)
            } catch (err) {
              toast.error('取消失败')
            }
          }
        }
      })
    },

    // 复制订单号
    onCopyOrderNo() {
      if (this.order?.orderNo) {
        uni.setClipboardData({
          data: this.order.orderNo
        })
      }
    },

    // 去评价
    onGoToEvaluate() {
      const { order, driverInfo } = this
      uni.navigateTo({
        url: `/pages/evaluation/evaluation?orderId=${order._id}&driverName=${encodeURIComponent(driverInfo?.name || '司机')}`
      })
    },

    // 再次下单
    onRateOrder() {
      const { order } = this
      // 将起点和终点复制到下单数据（首页 onShow 时恢复）
      if (order.fromAddress) {
        setOrderData({ fromAddress: order.fromAddress })
      }
      if (order.toAddress) {
        setOrderData({ toAddress: order.toAddress })
      }
      uni.switchTab({ url: '/pages/home/home' })
    },

    // 预览评价图片
    onPreviewEvalImage(e) {
      const { url } = e.currentTarget.dataset
      const images = this.evaluation?.images || []
      uni.previewImage({
        current: url,
        urls: images
      })
    }
  }
}
</script>

<style lang="scss" scoped>
/* MD3 订单详情 */
.order-detail-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 160rpx;
}

.detail-scroll {
  box-sizing: border-box;
}

/* ========== 状态栏（MD3 Primary Container 卡片） ========== */
.status-bar {
  position: relative;
  margin: 24rpx 28rpx 0;
  background: linear-gradient(160deg, #1A5ECB 0%, #2563EB 60%, #3B82F6 100%);
  border-radius: var(--radius-xl);
  padding: 40rpx 32rpx;
  color: var(--md-on-primary);
  display: flex;
  align-items: center;
  gap: 24rpx;
  overflow: hidden;
  box-shadow: var(--shadow-brand, 0 8rpx 24rpx rgba(26, 94, 203, 0.35));
}

.status-ring {
  position: absolute;
  width: 280rpx;
  height: 280rpx;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.15);
  right: -80rpx;
  top: -100rpx;
}

.status-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 2rpx solid rgba(255, 255, 255, 0.3);
}

.status-icon image {
  width: 48rpx;
  height: 48rpx;
  filter: brightness(0) invert(1);
}

.status-info {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  position: relative;
  z-index: 1;
}

.status-text {
  font-size: 36rpx;
  font-weight: 700;
}

.status-desc {
  font-size: 25rpx;
  opacity: 0.88;
}

/* ========== 司机信息 ========== */
.driver-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 28rpx;
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin: 24rpx 28rpx 0;
  box-shadow: var(--shadow-2);
}

.driver-avatar {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 40rpx;
  font-weight: 700;
  flex-shrink: 0;
}

.driver-info {
  flex: 1;
  min-width: 0;
}

.driver-name {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 8rpx;
}

.driver-star {
  color: var(--md-gold, #B98900);
  font-size: 24rpx;
  margin-left: 8rpx;
  font-weight: 600;
}

.driver-car {
  font-size: 25rpx;
  color: var(--md-on-surface-variant);
}

.driver-actions {
  display: flex;
  gap: 16rpx;
}

.action-btn {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: var(--md-surface-container-low);
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  padding: 0;
  transition: all var(--duration-1) var(--ease-standard);
}

.action-btn::after {
  border: none;
}

.action-hover {
  background: var(--md-primary);
  transform: scale(0.92);
}

.action-btn image {
  width: 44rpx;
  height: 44rpx;
  opacity: 0.8;
}

/* ========== 区块 ========== */
.section {
  padding: 0 28rpx;
  margin-top: 32rpx;
}

.section-title {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 16rpx;
  padding: 0 0 0 8rpx;
}

/* ========== 路线卡片 ========== */
.route-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 32rpx 28rpx;
  box-shadow: var(--shadow-2);
}

.route-point {
  display: flex;
  gap: 20rpx;
}

.point-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  margin-top: 8rpx;
  flex-shrink: 0;
  border: 6rpx solid var(--md-surface-container-lowest);
  box-shadow: 0 0 0 3rpx currentColor;
}

.route-point.from .point-dot {
  color: var(--md-origin);
  background: var(--md-origin);
}

.route-point.to .point-dot {
  color: var(--md-dest);
  background: var(--md-dest);
}

.point-info {
  flex: 1;
  min-width: 0;
}

.point-label {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  margin-bottom: 6rpx;
}

.point-address {
  font-size: 29rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  margin-bottom: 4rpx;
}

.point-detail {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
}

.route-line {
  width: 3rpx;
  height: 40rpx;
  background: var(--md-outline-variant);
  margin: 12rpx 0 12rpx 11rpx;
}

.map-btn {
  width: 100%;
  height: 80rpx;
  margin-top: 20rpx;
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  font-size: 28rpx;
  font-weight: 600;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  transition: all var(--duration-1) var(--ease-standard);
}

.map-btn-hover {
  filter: brightness(0.92);
}

.map-btn image {
  width: 36rpx;
  height: 36rpx;
}

/* ========== 信息卡片 ========== */
.info-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 0 28rpx;
  box-shadow: var(--shadow-2);
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--md-outline-variant);
}

.info-row:last-child {
  border-bottom: none;
}

.info-row.total {
  border-top: 2rpx dashed var(--md-outline-variant);
  margin-top: 8rpx;
  padding-top: 26rpx;
}

.info-label {
  font-size: 27rpx;
  color: var(--md-on-surface-variant);
  flex-shrink: 0;
}

.info-value {
  font-size: 27rpx;
  font-weight: 500;
  color: var(--md-on-surface);
  text-align: right;
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.info-value .mono {
  font-family: var(--font-mono);
  font-size: 25rpx;
}

.copy-btn {
  font-size: 23rpx;
  color: var(--md-primary);
  padding: 6rpx 16rpx;
  background: var(--md-primary-container);
  border-radius: var(--radius-full);
  font-weight: 600;
  flex-shrink: 0;
}

.price-wrap {
  align-items: baseline;
}

.price-rmb {
  font-size: 28rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

.info-value.price {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
  letter-spacing: -0.02em;
}

/* ========== 评价区域 ========== */
.evaluation-card {
  padding: 28rpx;
}

.eval-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.eval-stars {
  display: flex;
  gap: 8rpx;
}

.eval-stars image {
  width: 48rpx;
  height: 48rpx;
}

.eval-score {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--md-gold, #B98900);
  font-family: var(--font-mono);
}

.eval-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.eval-tag {
  font-size: 23rpx;
  color: var(--md-primary);
  background: var(--md-primary-container);
  padding: 8rpx 20rpx;
  border-radius: var(--radius-full);
}

.eval-content {
  font-size: 27rpx;
  color: var(--md-on-surface);
  line-height: 1.6;
  margin-bottom: 16rpx;
}

.eval-images {
  display: flex;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.eval-images image {
  width: 160rpx;
  height: 160rpx;
  border-radius: var(--radius-sm);
}

.eval-time {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

.eval-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 48rpx 0;
}

.eval-placeholder image {
  width: 72rpx;
  height: 72rpx;
  opacity: 0.4;
}

.eval-placeholder text {
  font-size: 25rpx;
  color: var(--md-on-surface-variant);
}

/* ========== 底部操作 ========== */
.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom));
  display: flex;
  justify-content: flex-end;
  gap: 24rpx;
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  z-index: 20;
}

.bottom-btn {
  flex: 1;
  max-width: 300rpx;
  height: 92rpx;
  padding: 0 32rpx;
}

.detail-safe-bottom {
  height: calc(200rpx + env(safe-area-inset-bottom, 0px));
}
</style>
