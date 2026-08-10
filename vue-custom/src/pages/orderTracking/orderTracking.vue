<template>
  <view class="page track-page">
    <!-- 沉浸式导航栏（透明叠地图上） -->
    <custom-navbar title="订单跟踪" show-back mode="transparent" text-color="light" :placeholder="false"></custom-navbar>

    <!-- 匹配中遮罩 -->
    <view v-if="isMatching" class="matching-overlay">
      <view class="matching-box">
        <view class="matching-icon">
          <view class="matching-ring"></view>
          <image src="/static/icons/search.png" mode="aspectFit"></image>
        </view>
        <view class="matching-title">正在为您匹配司机...</view>
        <view class="matching-desc">预计2分钟内接单</view>
        <view class="matching-progress">
          <view class="bar"></view>
        </view>
      </view>
      <!-- 返回通道：遮罩不阻断用户离开 -->
      <view class="matching-back" hover-class="matching-back-hover" @tap="onBackFromMatching">
        <image src="/static/icons/back.png" mode="aspectFit"></image>
        <text>返回</text>
      </view>
    </view>

    <!-- 地图区域 -->
    <view class="track-map">
      <map
        id="trackingMap"
        class="map"
        :latitude="latitude"
        :longitude="longitude"
        :scale="scale"
        :markers="markers"
        :polyline="polyline"
        show-location
        @tap="onMapTap"
        @regionchange="onMapRegionChange"
      ></map>

      <!-- 地图上的覆盖元素 -->
      <view v-if="!isMatching" class="map-overlay">
        <view v-if="eta > 0" class="eta-chip">
          <view class="eta-ico">
            <image src="/static/icons/clock.png" mode="aspectFit"></image>
          </view>
          <text>预计 {{ eta }} 分钟</text>
        </view>
        <view v-if="distance > 0" class="distance-chip">
          <text>{{ distanceText }}</text>
        </view>
      </view>

      <!-- 全屏按钮 -->
      <view class="fullscreen-btn" @tap="onViewFullMap">
        <image src="/static/icons/expand.png" mode="aspectFit"></image>
      </view>
    </view>

    <!-- 状态卡片（MD3 Elevated） -->
    <view class="status-card">
      <view class="status-head">
        <view class="status-pulse"></view>
        <text class="status-title">{{ statusText }}</text>
      </view>

      <!-- 步骤进度 -->
      <view class="steps">
        <view class="step" :class="{ 'is-done': stepIndex >= 0, 'is-now': stepIndex === 0 }">
          <view class="step-icon">
            <image v-if="stepIndex >= 0" src="/static/icons/check.png" mode="aspectFit"></image>
            <text v-else>1</text>
          </view>
          <text class="step-label">已支付</text>
        </view>
        <view class="step-line" :class="{ 'is-done': stepIndex >= 1 }"></view>
        <view class="step" :class="{ 'is-done': stepIndex >= 1, 'is-now': stepIndex === 1 }">
          <view class="step-icon">
            <image v-if="stepIndex >= 1" src="/static/icons/check.png" mode="aspectFit"></image>
            <text v-else>2</text>
          </view>
          <text class="step-label">已接单</text>
        </view>
        <view class="step-line" :class="{ 'is-done': stepIndex >= 2 }"></view>
        <view class="step" :class="{ 'is-done': stepIndex >= 2, 'is-now': stepIndex === 2 }">
          <view class="step-icon">
            <image v-if="stepIndex >= 2" src="/static/icons/check.png" mode="aspectFit"></image>
            <text v-else>3</text>
          </view>
          <text class="step-label">运输中</text>
        </view>
        <view class="step-line" :class="{ 'is-done': stepIndex >= 3 }"></view>
        <view class="step" :class="{ 'is-done': stepIndex >= 3, 'is-now': stepIndex === 3 }">
          <view class="step-icon">
            <image v-if="stepIndex >= 3" src="/static/icons/check.png" mode="aspectFit"></image>
            <text v-else>4</text>
          </view>
          <text class="step-label">已完成</text>
        </view>
      </view>
    </view>

    <!-- 司机信息（MD3 卡片） -->
    <view v-if="driver" class="driver-card">
      <view class="driver-main">
        <view class="avatar">{{ driver.avatarText }}</view>
        <view class="driver-info">
          <view class="name-row">
            <text class="name">{{ driver.name }}</text>
            <view class="rating">
              <text class="star">★</text>
              <text class="score">{{ driver.rating }}</text>
            </view>
          </view>
          <text class="car">{{ driver.carPlate }} · {{ driver.carType }}</text>
        </view>
      </view>
      <view class="driver-actions">
        <view class="action-btn" hover-class="action-hover" @tap="onMessageDriver">
          <view class="action-ico">
            <image src="/static/icons/message.png" mode="aspectFit"></image>
          </view>
          <text>消息</text>
        </view>
        <view class="action-btn call" hover-class="action-hover" @tap="onCallDriver">
          <view class="action-ico call-ico">
            <image src="/static/icons/phone-blue.png" mode="aspectFit"></image>
          </view>
          <text>致电</text>
        </view>
      </view>
    </view>

    <!-- 订单信息 -->
    <view class="order-card">
      <view class="order-row">
        <text class="row-label">订单号</text>
        <text class="row-value mono">{{ orderNo }}</text>
      </view>
      <view class="order-row">
        <view class="row-dot origin"></view>
        <text class="row-label">装货地址</text>
        <text class="row-value">{{ fromAddress }}</text>
      </view>
      <view v-if="toAddress" class="order-row">
        <view class="row-dot dest"></view>
        <text class="row-label">卸货地址</text>
        <text class="row-value">{{ toAddress }}</text>
      </view>
      <view class="order-row">
        <view class="row-dot svc"></view>
        <text class="row-label">服务类型</text>
        <text class="row-value">{{ serviceType }}</text>
      </view>
    </view>

    <!-- 费用信息 -->
    <view class="fee-card">
      <view class="fee-body">
        <text class="fee-label">{{ feeLabel }}</text>
        <view class="fee-amount-wrap">
          <text class="fee-rmb">¥</text>
          <text class="fee-amount">{{ totalAmount }}</text>
        </view>
      </view>
      <view class="fee-tag">
        <view class="fee-tag-dot"></view>
        <text>{{ feeLabel }}</text>
      </view>
    </view>

    <!-- 底部按钮 -->
    <view v-if="showCancel" class="bottom-actions">
      <button class="btn-cancel" @tap="onCancelOrder">取消订单</button>
    </view>
  </view>
</template>

<script>
import map from '../../utils/map'
import toast from '../../utils/toast'
import { cloudCall } from '../../utils/request'
import { emit, on, off, EVENTS } from '../../utils/eventBus'
import { getCurrentOrder, updateStatus, clearCurrentOrder } from '../../utils/store/orderStore'

const POLL_INTERVAL = 5000 // 5秒轮询一次
const LOCATION_INTERVAL = 5000 // 5秒获取一次司机位置

export default {
  data() {
    return {
      // 订单状态
      isMatching: true,

      // 订单信息
      orderNo: '',
      orderId: '',
      fromAddress: '',
      toAddress: '',
      fromLocation: null,
      toLocation: null,
      serviceType: '',
      totalAmount: 0,
      eta: 0,
      distance: 0,
      distanceText: '0m',

      // 状态
      status: 'matching',
      statusText: '正在等待司机接单...',
      stepIndex: -1,
      showCancel: false,
      feeLabel: '待支付',

      // 地图
      mapHeight: '40vh',
      scale: 14,
      latitude: 39.908823,
      longitude: 116.397470,
      markers: [],
      polyline: [],

      // 司机信息
      driver: null,
      driverLocation: null
    }
  },

  onLoad(options) {
    // 优先从 orderStore 读取（新版）
    let order = getCurrentOrder()

    // 兼容旧版：从 globalData 读取（过渡期）
    if (!order || !order._id) {
      order = getApp().globalData.currentOrder
    }

    if (order && order._id) {
      this.initOrder(order)
      return
    }

    // 无本地订单时，尝试从 URL 参数加载（消息/通知跳转场景）
    if (options && options.orderId) {
      this.loadOrderFromCloud(options.orderId)
      return
    }

    toast.error('订单数据异常')
    setTimeout(() => {
      uni.switchTab({ url: '/pages/home/home' })
    }, 1500)
  },

  onShow() {
    // 每次显示时刷新订单状态
    if (this.orderId) {
      this.refreshOrderStatus()
    }
  },

  onUnload() {
    // 停止位置监听
    this.stopLocationListening()

    // 停止轮询
    this.stopPolling()

    // 取消订阅
    if (this.statusListenerOff) {
      this.statusListenerOff()
    }
    if (this.driverAssignedOff) {
      this.driverAssignedOff()
    }
  },

  methods: {
    // 从云端加载订单（消息链接跳转场景）
    async loadOrderFromCloud(orderId) {
      try {
        const result = await cloudCall('order', {
          action: 'getDetail',
          data: { id: orderId }
        }, { showLoading: true, showError: false })

        if (result && result._id) {
          this.initOrder(result)
        } else {
          toast.error('订单数据异常')
          setTimeout(() => {
            uni.switchTab({ url: '/pages/home/home' })
          }, 1500)
        }
      } catch (err) {
        console.log('云端加载订单失败:', err)
        toast.error('订单数据异常')
        setTimeout(() => {
          uni.switchTab({ url: '/pages/home/home' })
        }, 1500)
      }
    },

    // 初始化订单数据
    initOrder(order) {
      // 解析订单数据
      this.orderId = order._id || order.id
      this.orderNo = order.orderNo
      this.fromAddress = order.fromAddress?.name || order.fromAddress || ''
      this.toAddress = order.toAddress?.name || order.toAddress || ''
      this.fromLocation = order.fromAddress?.lat
        ? { lat: order.fromAddress.lat, lng: order.fromAddress.lng }
        : null
      this.toLocation = order.toAddress?.lat
        ? { lat: order.toAddress.lat, lng: order.toAddress.lng }
        : null
      this.serviceType = order.serviceType === 'haul'
        ? '拉货'
        : (order.serviceType === 'move' ? '搬家' : '搬运工')
      this.totalAmount = order.pricing?.total || 0
      this.status = order.status || 'matching'

      // 初始化地图
      this.initMap()

      // 从云端刷新订单状态
      this.refreshOrderStatus()

      // 订阅订单状态变更事件
      this.subscribeOrderEvents()
    },

    // 开始轮询（等待司机接单时）
    startPolling() {
      if (this._pollTimer) return

      console.log('[OrderTracking] 开始轮询，等待司机接单...')
      this._pollTimer = setInterval(() => {
        this.refreshOrderStatus()
      }, POLL_INTERVAL)
    },

    // 停止轮询
    stopPolling() {
      if (this._pollTimer) {
        clearInterval(this._pollTimer)
        this._pollTimer = null
        console.log('[OrderTracking] 停止轮询')
      }
    },

    // 订阅订单事件
    subscribeOrderEvents() {
      // 监听订单状态变更
      this.statusListenerOff = on(EVENTS.ORDER_STATUS_CHANGED, (data) => {
        console.log('收到订单状态变更:', data)
        if (data.orderId === this.orderId || data.orderNo === this.orderNo) {
          this.handleStatusChange(data)
        }
      })

      // 监听司机接单（旧版事件，兼容）
      if (EVENTS.DRIVER_ASSIGNED) {
        this.driverAssignedOff = on(EVENTS.DRIVER_ASSIGNED, (data) => {
          console.log('收到司机接单:', data)
          if (data.orderId === this.orderId) {
            this.handleDriverAssigned(data)
          }
        })
      }
    },

    // 开始监听司机位置
    startLocationListening() {
      if (this._locationTimer) return
      if (!this.orderId) return

      // 立即获取一次
      this.fetchDriverLocation()
      this._locationTimer = setInterval(() => {
        this.fetchDriverLocation()
      }, LOCATION_INTERVAL)
      console.log('开始监听司机位置')
    },

    // 获取一次司机位置
    async fetchDriverLocation() {
      try {
        const result = await cloudCall('location', {
          action: 'getDriverLocation',
          data: { orderId: this.orderId }
        }, { showLoading: false, showError: false })

        if (result && result.available && result.lat && result.lng) {
          this.updateDriverMarker(result)
        }
      } catch (err) {
        // 轮询场景高频调用，用 log 降噪（司机未上报位置属正常态）
        console.log('获取司机位置失败:', err)
      }
    },

    // 停止监听司机位置
    stopLocationListening() {
      if (this._locationTimer) {
        clearInterval(this._locationTimer)
        this._locationTimer = null
        console.log('停止监听司机位置')
      }
    },

    // 更新司机位置标记
    updateDriverMarker(location) {
      if (!location || !location.lat || !location.lng) return

      const markers = this.markers.map(m => ({ ...m }))

      // 查找或添加司机标记
      const driverMarkerIndex = markers.findIndex(m => m.id === 3)

      if (driverMarkerIndex >= 0) {
        // 更新现有司机标记
        markers[driverMarkerIndex] = {
          ...markers[driverMarkerIndex],
          latitude: location.lat,
          longitude: location.lng,
          rotate: location.heading || 0
        }
      } else {
        // 添加司机标记
        markers.push({
          id: 3,
          latitude: location.lat,
          longitude: location.lng,
          width: 36,
          height: 36,
          rotate: location.heading || 0,
          iconPath: '/static/icons/car-marker.png'
        })
      }

      this.markers = markers
      this.driverLocation = {
        lat: location.lat,
        lng: location.lng
      }
    },

    // 处理状态变更
    handleStatusChange(data) {
      const { newStatus } = data

      this.status = newStatus
      this.stepIndex = this.getStepIndex(newStatus)
      this.statusText = this.getStatusText(newStatus)

      // 根据状态显示提示
      const statusMessages = {
        'accepted': '司机已接单',
        'arriving': '司机正在前往装货点',
        'loading': '司机已到达，开始装货',
        'transporting': '货物正在运输中',
        'arrived': '司机已到达目的地',
        'completed': '订单已完成，感谢使用'
      }

      if (statusMessages[newStatus]) {
        toast.info(statusMessages[newStatus])
      }
    },

    // 处理司机接单
    handleDriverAssigned(data) {
      const { driver, driverLocation } = data

      this.isMatching = false
      this.driver = driver
      this.driverLocation = driverLocation
      this.status = 'accepted'
      this.statusText = '司机已接单，正在前往装货地点'
      this.stepIndex = 1

      this.updateMarkers()
      this.updateMapRoute()

      // 开始监听司机位置
      this.startLocationListening()

      toast.success(`${driver.name || '司机'}已接单`)
    },

    // 从云端刷新订单状态
    async refreshOrderStatus() {
      const { orderId } = this

      try {
        const result = await cloudCall('order', {
          action: 'getDetail',
          data: { id: orderId }
        }, { showLoading: false, showError: false })

        if (result) {
          this.updateFromCloudData(result)
        }
      } catch (err) {
        console.log('刷新订单状态失败:', err)
        // 网络失败时保持当前状态，不自动模拟匹配
      }
    },

    // 从云端数据更新页面
    updateFromCloudData(order) {
      // 更新状态
      const oldStatus = this.status
      const status = order.status || 'matching'
      const stepIndex = this.getStepIndex(status)

      // 更新司机信息
      let driver = null
      let driverLocation = null

      if (order.driverInfo || order.driverName) {
        driver = {
          name: order.driverName || '司机',
          phone: order.driverPhone || '',
          openid: order.driverOpenid || '',
          carPlate: order.vehiclePlate || '',
          carType: order.vehicleType || '',
          rating: order.driverRating || 5.0,
          avatarText: (order.driverName || '司').charAt(0)
        }
      }

      // 如果有司机位置
      if (order.driverLocation) {
        driverLocation = {
          lat: order.driverLocation.lat,
          lng: order.driverLocation.lng
        }
      }

      this.status = status
      this.stepIndex = stepIndex
      this.statusText = this.getStatusText(status)
      this.isMatching = status === 'matching' || status === 'pending'
      // 仅待支付/匹配中可取消
      this.showCancel = status === 'pending' || status === 'matching'
      // 费用标签随支付状态变化
      this.feeLabel = order.paymentStatus === 'paid' ? '已支付' : '待支付'
      this.driver = driver
      this.driverLocation = driverLocation

      // 更新 orderStore 中的订单状态（通知其他页面）
      updateStatus(order._id, status)

      // 发布订单状态变更事件
      emit(EVENTS.ORDER_STATUS_CHANGED, {
        orderId: order._id,
        oldStatus,
        newStatus: status,
        order
      })

      // 更新地图标记
      if (driver) {
        this.updateMarkers()
        this.updateMapRoute()
        // 有司机时开始监听位置
        this.startLocationListening()
        // 停止轮询
        this.stopPolling()
      } else if (status === 'matching' || status === 'pending') {
        // 没有司机且还在等待接单，开始轮询
        this.startPolling()
      }
    },

    // 获取状态文本
    getStatusText(status) {
      const textMap = {
        'pending': '等待支付...',
        'paid': '支付成功，等待司机接单...',
        'matching': '正在等待司机接单...',
        'accepted': '司机已接单',
        'arriving': '司机正在前往',
        'loading': '正在装货',
        'transporting': '货物运输中',
        'arrived': '已到达目的地',
        'completed': '订单已完成',
        'cancelled': '订单已取消'
      }
      return textMap[status] || '处理中...'
    },

    // 初始化地图
    initMap() {
      const { fromLocation } = this

      // 设置地图中心点
      if (fromLocation) {
        this.latitude = fromLocation.lat
        this.longitude = fromLocation.lng
      }

      // 添加标记
      this.updateMarkers()
    },

    // 更新标记
    updateMarkers() {
      const { fromLocation, toLocation, driverLocation } = this
      const markers = []

      // 起点
      if (fromLocation) {
        markers.push({
          id: 1,
          latitude: fromLocation.lat,
          longitude: fromLocation.lng,
          width: 32,
          height: 40,
          iconPath: '/static/icons/origin-marker.png',
          callout: {
            content: '装货点',
            display: 'ALWAYS',
            bgColor: '#10B981',
            color: '#fff',
            fontSize: 12,
            padding: 6,
            borderRadius: 8
          }
        })
      }

      // 终点
      if (toLocation) {
        markers.push({
          id: 2,
          latitude: toLocation.lat,
          longitude: toLocation.lng,
          width: 32,
          height: 40,
          iconPath: '/static/icons/dest-marker.png',
          callout: {
            content: '卸货点',
            display: 'ALWAYS',
            bgColor: '#F59E0B',
            color: '#fff',
            fontSize: 12,
            padding: 6,
            borderRadius: 8
          }
        })
      }

      // 司机位置
      if (driverLocation) {
        markers.push({
          id: 3,
          latitude: driverLocation.lat,
          longitude: driverLocation.lng,
          width: 36,
          height: 36,
          iconPath: '/static/icons/car-marker.png'
        })
      }

      this.markers = markers
    },

    // 更新路线
    async updateMapRoute() {
      const { fromLocation, toLocation } = this

      if (!fromLocation || !toLocation) return

      try {
        const route = await map.calculateRoute(fromLocation, toLocation)

        const distanceKm = route.distance >= 1000
          ? (route.distance / 1000).toFixed(1) + 'km'
          : route.distance + 'm'

        this.distance = route.distance
        this.distanceText = distanceKm
        this.eta = Math.ceil(route.duration / 60)

        // 绘制路线
        this.polyline = [{
          points: route.polyline.map(p => ({ latitude: p.lat, longitude: p.lng })),
          color: '#3B82F6',
          width: 6,
          dottedLine: false
        }]
      } catch (err) {
        console.error('路线规划失败:', err)
      }
    },

    // 获取步骤索引（4 步：已支付/已接单/运输中/已完成）
    getStepIndex(status) {
      const statusMap = {
        'pending': -1,
        'paid': 0,
        'matching': 0,
        'accepted': 1,
        'arriving': 1,
        'loading': 2,
        'transporting': 2,
        'arrived': 2,
        'completed': 3,
        'cancelled': -1
      }
      return statusMap[status] ?? 0
    },

    // 拨打电话
    onCallDriver() {
      const { driver } = this
      if (driver && driver.phone) {
        uni.makePhoneCall({
          phoneNumber: driver.phone,
          fail: () => {
            toast.error('拨打失败')
          }
        })
      }
    },

    // 在线消息
    onMessageDriver() {
      const { driver, orderNo, orderId } = this
      uni.navigateTo({
        url: `/pages/chat/chat?driverName=${encodeURIComponent(driver?.name || '司机')}&orderNo=${orderNo}&orderId=${orderId}&driverOpenid=${driver?.openid || ''}`
      })
    },

    // 匹配中遮罩返回（导航栏被遮罩盖住时的退出通道）
    onBackFromMatching() {
      uni.navigateBack({
        fail: () => {
          uni.switchTab({ url: '/pages/home/home' })
        }
      })
    },

    // 取消订单
    async onCancelOrder() {
      const confirm = await new Promise(resolve => {
        uni.showModal({
          title: '确认取消',
          content: '确定要取消此订单吗？取消后订单将无法恢复。',
          confirmColor: '#EF4444',
          success: resolve
        })
      })

      if (!confirm.confirm) return

      toast.loading('取消中...')

      try {
        await cloudCall('order', {
          action: 'cancel',
          data: { orderId: this.orderId }
        }, { showLoading: false, showError: true })

        toast.hideLoading()

        // 发送取消事件
        emit(EVENTS.ORDER_CANCELLED, {
          orderId: this.orderId,
          orderNo: this.orderNo
        })

        getApp().globalData.currentOrder = null
        clearCurrentOrder()

        toast.success('订单已取消')

        setTimeout(() => {
          uni.switchTab({ url: '/pages/home/home' })
        }, 1500)
      } catch (err) {
        toast.hideLoading()
        console.error('取消订单失败:', err)
      }
    },

    // 查看全屏地图
    onViewFullMap() {
      const { fromLocation, fromAddress } = this

      if (fromLocation) {
        uni.openLocation({
          latitude: fromLocation.lat,
          longitude: fromLocation.lng,
          name: fromAddress,
          address: fromAddress,
          scale: 14
        })
      }
    },

    // 地图 tap（占位，避免未绑定方法告警）
    onMapTap() {
      // 可以获取点击位置坐标
    },

    // 地图区域变化
    onMapRegionChange(e) {
      // 处理地图区域变化
    }
  }
}
</script>

<style lang="scss" scoped>
/* MD3 订单跟踪页 */
.track-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 200rpx;
}

/* ========== 地图区域 ========== */
.track-map {
  height: 480rpx;
  position: relative;
}

.map {
  width: 100%;
  height: 100%;
}

.map-overlay {
  position: absolute;
  top: calc(24rpx + 88rpx);
  left: 24rpx;
  right: 24rpx;
  display: flex;
  gap: 12rpx;
}

.eta-chip {
  background: var(--md-surface-container-lowest);
  padding: 14rpx 24rpx;
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-3);
  font-size: 24rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.eta-ico {
  width: 32rpx;
  height: 32rpx;
}

.eta-ico image {
  width: 100%;
  height: 100%;
  opacity: 0.7;
}

.distance-chip {
  background: var(--md-primary);
  padding: 14rpx 24rpx;
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-3);
  font-size: 24rpx;
  font-weight: 600;
  color: var(--md-on-primary);
}

.fullscreen-btn {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: var(--md-surface-container-lowest);
  box-shadow: var(--shadow-3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.fullscreen-btn image {
  width: 44rpx;
  height: 44rpx;
}

/* ========== 状态卡片 ========== */
.status-card {
  margin: -48rpx 28rpx 24rpx;
  position: relative;
  z-index: 2;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 32rpx 28rpx;
  box-shadow: var(--shadow-3);
  border-top: 4rpx solid var(--md-primary);
}

.status-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.status-pulse {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background: var(--md-success);
  box-shadow: 0 0 0 8rpx rgba(5, 135, 85, 0.14);
  animation: status-blink 2s var(--ease-standard) infinite;
}

@keyframes status-blink {
  0%, 100% { box-shadow: 0 0 0 8rpx rgba(5, 135, 85, 0.14); }
  50% { box-shadow: 0 0 0 14rpx rgba(5, 135, 85, 0.05); }
}

.status-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  letter-spacing: -0.01em;
}

/* ========== 步骤进度 ========== */
.steps {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  position: relative;
}

.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  width: 25%;
  position: relative;
  z-index: 1;
}

.step-icon {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: var(--md-surface-container-high);
  border: 3rpx solid var(--md-outline-variant);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--md-on-surface-variant);
  transition: all var(--duration-3) var(--ease-emphasized);
  box-sizing: border-box;
}

.step.is-done .step-icon,
.step.is-now .step-icon {
  background: var(--md-primary);
  border-color: var(--md-primary);
  color: var(--md-on-primary);
}

.step.is-now .step-icon {
  box-shadow: 0 0 0 10rpx var(--md-primary-container);
  transform: scale(1.08);
}

.step-icon image {
  width: 32rpx;
  height: 32rpx;
  filter: brightness(0) invert(1);
}

.step-label {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  white-space: nowrap;
}

.step.is-done .step-label,
.step.is-now .step-label {
  color: var(--md-on-surface);
  font-weight: 700;
}

.step-line {
  position: absolute;
  top: 28rpx;
  left: 12.5%;
  right: 12.5%;
  height: 4rpx;
  background: var(--md-outline-variant);
  z-index: 0;
}

.step-line.is-done {
  background: var(--md-primary);
}

/* ========== 司机信息 ========== */
.driver-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 28rpx;
  margin: 0 28rpx 24rpx;
  box-shadow: var(--shadow-2);
}

.driver-main {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-bottom: 24rpx;
}

.avatar {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #1A5ECB 0%, #3B82F6 100%);
  color: var(--md-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 40rpx;
  flex-shrink: 0;
  box-shadow: var(--shadow-brand, 0 8rpx 24rpx rgba(26, 94, 203, 0.35));
}

.driver-info {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.name {
  font-size: 33rpx;
  font-weight: 700;
  color: var(--md-on-surface);
}

.rating {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-full);
  background: var(--md-warning-container);
}

.star {
  color: var(--md-gold, #B98900);
  font-size: 24rpx;
}

.score {
  font-size: 24rpx;
  color: var(--md-on-warning-container);
  font-weight: 700;
  font-family: var(--font-mono);
}

.car {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
}

.driver-actions {
  display: flex;
  gap: 20rpx;
}

.action-btn {
  flex: 1;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  border-radius: var(--radius-md);
  background: var(--md-surface-container-low);
  transition: all var(--duration-1) var(--ease-standard);
}

.action-btn.call {
  background: var(--md-success-container);
}

.action-hover {
  filter: brightness(0.92);
  transform: scale(0.98);
}

.action-ico {
  width: 40rpx;
  height: 40rpx;
}

.action-ico image {
  width: 100%;
  height: 100%;
  opacity: 0.75;
}

.action-btn text {
  font-size: 26rpx;
  color: var(--md-on-surface);
  font-weight: 600;
}

.action-btn.call text {
  color: var(--md-on-success-container);
}

/* ========== 订单信息 ========== */
.order-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 12rpx 28rpx;
  margin: 0 28rpx 24rpx;
  box-shadow: var(--shadow-2);
}

.order-row {
  display: flex;
  align-items: center;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--md-outline-variant);
}

.order-row:last-child {
  border-bottom: none;
}

.row-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  flex-shrink: 0;
  margin-right: -24rpx;
}

.row-dot.origin {
  background: var(--md-origin);
}

.row-dot.dest {
  background: var(--md-dest);
}

.row-dot.svc {
  background: var(--md-info);
}

.row-label {
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  flex-shrink: 0;
  width: 200rpx;
  padding-left: 40rpx;
}

.row-value {
  font-size: 26rpx;
  font-weight: 500;
  color: var(--md-on-surface);
  text-align: right;
  flex: 1;
  word-break: break-all;
}

.row-value.mono {
  font-family: var(--font-mono);
  font-size: 24rpx;
}

/* ========== 费用信息 ========== */
.fee-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 28rpx;
  margin: 0 28rpx 24rpx;
  box-shadow: var(--shadow-2);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.fee-body {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.fee-label {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
}

.fee-amount-wrap {
  display: flex;
  align-items: baseline;
}

.fee-rmb {
  font-size: 28rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

.fee-amount {
  font-size: 48rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
  letter-spacing: -0.02em;
}

.fee-tag {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 10rpx 20rpx;
  border-radius: var(--radius-full);
  background: var(--md-success-container);
}

.fee-tag-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--md-success);
}

.fee-tag text {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--md-on-success-container);
}

/* ========== 底部按钮 ========== */
.bottom-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 24rpx 32rpx;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
  background: var(--md-surface-container-lowest);
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  z-index: 20;
}

.btn-cancel {
  width: 100%;
  height: 96rpx;
  border: 2rpx solid var(--md-error);
  background: var(--md-surface-container-lowest);
  color: var(--md-error);
  font-size: 31rpx;
  font-weight: 600;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-cancel::after {
  border: none;
}

.btn-cancel:active {
  background: var(--md-error-container);
}

/* ========== 匹配中状态 ========== */
.matching-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

/* 遮罩返回通道（位于顶部安全区内，不遮挡主卡片） */
.matching-back {
  position: absolute;
  top: calc(96rpx + env(safe-area-inset-top, 0px));
  left: 28rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 16rpx 28rpx;
  border-radius: var(--radius-full);
  background: rgba(255, 255, 255, 0.18);
  border: 1.5rpx solid rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: background var(--duration-1) var(--ease-standard);
}

.matching-back image {
  width: 34rpx;
  height: 34rpx;
  filter: brightness(0) invert(1);
  opacity: 0.9;
}

.matching-back text {
  font-size: 26rpx;
  font-weight: 600;
  color: #FFFFFF;
}

.matching-back-hover {
  background: rgba(255, 255, 255, 0.32);
}

.matching-box {
  width: 600rpx;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-xl);
  padding: 56rpx 44rpx;
  text-align: center;
  box-shadow: var(--shadow-4);
}

.matching-icon {
  width: 136rpx;
  height: 136rpx;
  border-radius: 50%;
  background: var(--md-primary-container);
  margin: 0 auto 36rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  animation: pulse 1.5s ease infinite;
}

.matching-ring {
  position: absolute;
  inset: -16rpx;
  border-radius: 50%;
  border: 4rpx solid var(--md-primary-container);
  animation: ring-expand 1.8s var(--ease-standard) infinite;
}

@keyframes ring-expand {
  0% { transform: scale(0.9); opacity: 0.9; }
  100% { transform: scale(1.25); opacity: 0; }
}

.matching-icon image {
  width: 72rpx;
  height: 72rpx;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}

.matching-title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 14rpx;
}

.matching-desc {
  font-size: 27rpx;
  color: var(--md-on-surface-variant);
}

.matching-progress {
  height: 8rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-high);
  overflow: hidden;
  margin-top: 40rpx;
}

.matching-progress .bar {
  width: 40%;
  height: 100%;
  border-radius: var(--radius-full);
  background: var(--md-primary);
  animation: progress-slide 1.6s var(--ease-emphasized) infinite;
}

@keyframes progress-slide {
  0% { transform: translateX(-120%); }
  50% { transform: translateX(250%); }
  100% { transform: translateX(400%); }
}
</style>
