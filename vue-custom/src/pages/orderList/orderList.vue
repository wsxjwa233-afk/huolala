<template>
  <view class="order-list-page">
    <!-- Tab 切换（MD3 Segmented） -->
    <view class="tabs-wrap">
      <view class="tabs">
        <view
          v-for="item in tabs"
          :key="item.key"
          class="tab-item"
          :class="{ active: currentTab === item.key }"
          @tap="onTabChange(item.key)"
        >
          {{ item.text }}
        </view>
      </view>
    </view>

    <!-- 订单列表 -->
    <scroll-view
      scroll-y
      class="order-list"
      style="height: calc(100vh - 128rpx);"
      enable-back-to-top
      :scroll-top="scrollTop"
      @scroll="onScroll"
    >
      <!-- 空状态 -->
      <view class="md-empty" v-if="orderList.length === 0">
        <view class="md-empty-icon">
          <image src="/static/icons/package.png" mode="aspectFit"></image>
        </view>
        <view class="md-empty-title">暂无订单</view>
        <view class="md-empty-desc">新订单会在这里展示，快去下一单吧</view>
        <button class="md-btn md-btn--filled" style="width: 320rpx; margin-top: 40rpx;" @tap="goToHome">
          立即下单
        </button>
      </view>

      <!-- 订单卡片 -->
      <view
        v-for="item in orderList"
        :key="item._id || item.id"
        class="order-card"
      >
        <view class="order-header" @tap="goToDetail(item)" hover-class="card-hover">
          <view class="header-left">
            <text class="order-no">{{ item.orderNo }}</text>
            <text class="order-service">{{ item.serviceTypeText }} · {{ item.vehicleName }}</text>
          </view>
          <view class="md-tag" :class="'tag-' + item.status">{{ item.statusText }}</view>
        </view>

        <view class="route" @tap="goToDetail(item)" hover-class="card-hover">
          <view class="route-points">
            <view class="route-dot from">
              <view class="dot-core"></view>
            </view>
            <view class="route-line"></view>
            <view class="route-dot to">
              <view class="dot-core"></view>
            </view>
          </view>
          <view class="route-text">
            <text class="from-text">{{ item.fromAddress.name }}</text>
            <text class="to-text">{{ item.toAddress.name }}</text>
          </view>
          <view class="route-arrow">
            <image src="/static/icons/arrow-right.png" mode="aspectFit"></image>
          </view>
        </view>

        <!-- 司机信息 -->
        <view class="driver-info" v-if="item.driverName">
          <view class="driver-avatar">{{ item.driverInitial }}</view>
          <view class="driver-detail">
            <text class="driver-name">{{ item.driverName }}</text>
            <text class="driver-phone">{{ item.driverPhone }}</text>
          </view>
          <view class="contact-btn" @tap.stop="onContact(item.driverPhone)" hover-class="contact-hover">
            <image src="/static/icons/phone-blue.png" mode="aspectFit"></image>
          </view>
        </view>

        <!-- 价格栏（卡片下半部） -->
        <view class="order-footer">
          <text class="order-time">{{ item.createTime }}</text>
          <view class="order-price-wrap">
            <text class="price-rmb">¥</text>
            <text class="order-price">{{ item.pricing.total }}</text>
          </view>
        </view>

        <!-- 操作按钮：待支付仅可取消/去支付，不可查看进度 -->
        <view class="order-actions" v-if="item.status === 'pending'">
          <view class="action-btn outline" @tap.stop="onCancelOrder(item)">取消订单</view>
          <view class="action-btn primary" @tap.stop="goToPay(item)">去支付</view>
        </view>

        <view class="order-actions" v-if="item.status === 'matching'">
          <view class="action-btn outline" @tap.stop="onCancelOrder(item)">取消订单</view>
          <view class="action-btn primary" @tap.stop="goToTracking(item)">查看进度</view>
        </view>

        <view class="order-actions" v-if="item.status === 'accepted' || item.status === 'arriving' || item.status === 'loading' || item.status === 'transporting'">
          <view class="action-btn primary" @tap.stop="goToTracking(item)">查看进度</view>
        </view>

        <view class="order-actions" v-if="item.status === 'completed'">
          <view class="action-btn outline" @tap.stop="onRateOrder(item)">去评价</view>
          <view class="action-btn danger" @tap.stop="onDeleteOrder(item)">删除</view>
          <view class="action-btn primary" @tap.stop="goToHome">再次下单</view>
        </view>

        <!-- 已取消状态：删除 -->
        <view class="order-actions" v-if="item.status === 'cancelled'">
          <text class="cancelled-text">订单已取消</text>
          <view class="action-btn danger" @tap.stop="onDeleteOrder(item)">删除</view>
        </view>
      </view>

      <!-- 安全区占位 -->
      <view class="safe-bottom"></view>
    </scroll-view>
  </view>
</template>

<script>
// pages/orderList/orderList.vue — MD3 订单列表
import toast from '../../utils/toast'
import { on, emit, EVENTS } from '../../utils/eventBus'
import { cloudCall } from '../../utils/request'
import { getCurrentOrder } from '../../utils/store/orderStore'

// 列表页状态持久化 key（对应原生版 utils/pageState）
const STATE_KEY = 'orderList_page_state'

export default {
  data() {
    return {
      tabs: [
        { key: 'all', text: '全部' },
        { key: 'ongoing', text: '进行中' },
        { key: 'pending', text: '待支付' },
        { key: 'completed', text: '已完成' }
      ],
      currentTab: 'all',
      orderList: [],
      allOrders: [],
      page: 1,
      hasMore: true,
      loading: false,
      scrollTop: 0
    }
  },

  onLoad() {
    const app = getApp()
    if (!app.globalData.isLoggedIn) {
      uni.redirectTo({ url: '/pages/login/login' })
      return
    }

    // 订阅订单创建事件
    this._unsubCreated = on(EVENTS.ORDER_CREATED, (order) => {
      const localOrders = uni.getStorageSync('orderList') || []
      const newOrders = [order, ...localOrders]
      uni.setStorageSync('orderList', newOrders)
      this.loadOrders()
    })

    // 订阅订单取消事件
    this._unsubCancelled = on(EVENTS.ORDER_CANCELLED, () => {
      this.loadOrders()
    })

    // 订阅订单状态变更事件（订单跟踪页状态变化时更新列表）
    this._unsubStatus = on(EVENTS.ORDER_STATUS_CHANGED, (data) => {
      console.log('[OrderList] 收到订单状态变更:', data)
      // 更新本地列表中的订单状态
      this.updateOrderInList(data.orderId, data.newStatus)
    })

    // 订阅订单完成事件
    this._unsubCompleted = on(EVENTS.ORDER_COMPLETED, () => {
      this.loadOrders()
    })
  },

  onUnload() {
    // 保存状态
    this.saveState()

    // 取消订阅：直接调用 on() 返回的 unsubscribe 函数
    if (this._unsubCreated) this._unsubCreated()
    if (this._unsubCancelled) this._unsubCancelled()
    if (this._unsubStatus) this._unsubStatus()
    if (this._unsubCompleted) this._unsubCompleted()
  },

  onShow() {
    // 恢复状态
    this.restoreState()

    // 刷新数据
    this.loadOrders()
  },

  onHide() {
    // 页面隐藏时保存状态
    this.saveState()
  },

  onPullDownRefresh() {
    this.loadOrders()
    uni.stopPullDownRefresh()
  },

  onReachBottom() {
    if (this.hasMore) {
      this.loadMoreOrders()
    }
  },

  methods: {
    // 恢复保存的状态
    restoreState() {
      try {
        const state = uni.getStorageSync(STATE_KEY)
        if (state && !this._stateExpired()) {
          this.currentTab = state.currentTab || 'all'
          this.scrollTop = state.scrollTop || 0
        }
      } catch (e) {
        console.log('恢复列表状态失败:', e)
      }
    },

    // 状态过期判断：5 分钟内有效（对应原生版 orderListState.isExpired）
    _stateExpired() {
      const saved = uni.getStorageSync(STATE_KEY)
      if (!saved || !saved.savedAt) return true
      return Date.now() - saved.savedAt > 5 * 60 * 1000
    },

    // 保存当前状态
    saveState() {
      try {
        uni.setStorageSync(STATE_KEY, {
          currentTab: this.currentTab,
          scrollTop: this.scrollTop,
          savedAt: Date.now()
        })
      } catch (e) {
        console.log('保存列表状态失败:', e)
      }
    },

    // 滚动位置变化
    onScroll(e) {
      const scrollTop = e.detail.scrollTop
      if (this._scrollTimer) clearTimeout(this._scrollTimer)
      this._scrollTimer = setTimeout(() => {
        try {
          uni.setStorageSync(STATE_KEY, {
            currentTab: this.currentTab,
            scrollTop,
            savedAt: Date.now()
          })
        } catch (err) {
          console.log('保存滚动位置失败:', err)
        }
      }, 300)
    },

    loadOrders() {
      // 优先从云函数加载
      this.loadOrdersFromCloud()
    },

    // 从云函数加载订单
    async loadOrdersFromCloud(reset = true) {
      try {
        const page = reset ? 1 : (this.page || 1) + 1
        const result = await cloudCall('order', {
          action: 'getList',
          data: {
            page,
            pageSize: 20
          }
        }, { showLoading: false, showError: false })

        if (result && result.list) {
          let cloudOrders = result.list

          if (reset) {
            // 合并本地存储的订单（去重）
            const localOrders = uni.getStorageSync('orderList') || []
            const orderIds = new Set(cloudOrders.map(o => o._id))
            for (const order of localOrders) {
              if (order._id && !orderIds.has(order._id)) {
                cloudOrders.push(order)
              }
            }
            uni.setStorageSync('orderList', cloudOrders)
          } else {
            // 翻页：追加到已有列表（去重）
            const merged = [...this.allOrders, ...cloudOrders]
            const seen = new Set()
            cloudOrders = merged.filter(o => {
              if (seen.has(o._id)) return false
              seen.add(o._id)
              return true
            })
          }

          // 预处理显示字段（模板不支持方法调用）
          cloudOrders = this.decorateOrders(cloudOrders)

          this.allOrders = cloudOrders
          this.orderList = this.filterOrders(cloudOrders, this.currentTab)
          this.page = page
          this.hasMore = result.list.length >= 20
          return
        } else {
          this.hasMore = false
        }
      } catch (err) {
        console.log('从云函数加载订单失败:', err)
        if (reset) {
          this.loadOrdersFromLocal()
        } else {
          this.hasMore = false
        }
      }
    },

    // 预处理订单显示字段（driverInitial 等）
    decorateOrders(orders) {
      return orders.map(o => ({
        ...o,
        driverInitial: o.driverName ? o.driverName.charAt(0) : '',
        statusText: o.statusText || o.status || ''
      }))
    },

    // 从本地存储加载订单（兜底方案）
    loadOrdersFromLocal() {
      const app = getApp()
      const globalOrder = app.globalData.currentOrder
      const storeOrder = getCurrentOrder()
      const localOrders = uni.getStorageSync('orderList') || []

      // 合并订单（去重）
      let allOrders = []
      const orderIds = new Set()

      // 优先使用 orderStore 的订单（新版）
      if (storeOrder && storeOrder._id) {
        allOrders.push(storeOrder)
        orderIds.add(storeOrder._id)
      }

      // 添加 globalData 订单（兼容旧版）
      if (globalOrder && globalOrder._id && !orderIds.has(globalOrder._id)) {
        allOrders.push(globalOrder)
        orderIds.add(globalOrder._id)
      }

      // 添加本地存储订单
      for (const order of localOrders) {
        if (order._id && !orderIds.has(order._id)) {
          allOrders.push(order)
          orderIds.add(order._id)
        }
      }

      allOrders = this.decorateOrders(allOrders)

      const filtered = this.filterOrders(allOrders, this.currentTab)
      this.orderList = filtered
    },

    /**
     * 更新列表中指定订单的状态
     */
    updateOrderInList(orderId, newStatus) {
      const updateList = list => list.map(order => {
        if (order._id === orderId) {
          return { ...order, status: newStatus }
        }
        return order
      })

      this.orderList = updateList(this.orderList)
      this.allOrders = updateList(this.allOrders)

      // 同时更新本地存储
      const localOrders = uni.getStorageSync('orderList') || []
      const updatedLocal = localOrders.map(order => {
        if (order._id === orderId) {
          return { ...order, status: newStatus }
        }
        return order
      })
      uni.setStorageSync('orderList', updatedLocal)
    },

    loadMoreOrders() {
      // 翻页加载（云函数 getList 分页）
      this.loadOrdersFromCloud(false)
    },

    filterOrders(orders, tab) {
      if (tab === 'all') return orders

      const statusMap = {
        ongoing: ['matching', 'accepted', 'arriving', 'loading', 'transporting', 'arrived'],
        pending: ['pending'],
        completed: ['completed']
      }

      const statuses = statusMap[tab]
      if (!statuses) return orders

      return orders.filter(o => statuses.includes(o.status))
    },

    onTabChange(key) {
      this.currentTab = key
      this.orderList = []
      this.scrollTop = 0 // Tab切换时重置滚动位置

      // 保存Tab状态
      this.saveState()

      this.loadOrders()
    },

    goToHome() {
      uni.switchTab({ url: '/pages/home/home' })
    },

    goToDetail(order) {
      getApp().globalData.currentOrder = order
      uni.navigateTo({ url: `/pages/orderDetail/orderDetail?id=${order._id || order.id}` })
    },

    goToTracking(order) {
      getApp().globalData.currentOrder = order
      uni.navigateTo({ url: `/pages/orderTracking/orderTracking?id=${order._id || order.id}` })
    },

    // 待支付订单 → 收银台继续支付
    goToPay(order) {
      const amount = (order.pricing && order.pricing.total) || 0
      uni.navigateTo({
        url: `/pages/payment/payment?orderId=${order._id || order.id}&orderNo=${order.orderNo}&amount=${amount}`
      })
    },

    onContact(phone) {
      uni.makePhoneCall({
        phoneNumber: phone || '13800138000',
        fail: () => {
          toast.info('拨打失败')
        }
      })
    },

    onRateOrder(order) {
      uni.navigateTo({
        url: `/pages/evaluation/evaluation?orderId=${order._id || order.id}&driverName=${encodeURIComponent(order.driverName || '司机')}`
      })
    },

    onCancelOrder(order) {
      const id = order._id || order.id

      uni.showModal({
        title: '确认取消',
        content: '确定要取消此订单吗？',
        confirmColor: '#EF4444',
        success: async (res) => {
          if (!res.confirm) return

          // 调用云函数取消（data 包裹参数）
          try {
            await cloudCall('order', {
              action: 'cancel',
              data: { orderId: id }
            }, { showLoading: false })

            // 更新内存中的订单列表
            const cancelList = list => list.map(o => {
              if ((o._id || o.id) === id) {
                return { ...o, status: 'cancelled', statusText: '已取消' }
              }
              return o
            })
            this.orderList = cancelList(this.orderList)
            this.allOrders = cancelList(this.allOrders)

            // 更新本地存储
            const localOrders = uni.getStorageSync('orderList') || []
            const updatedLocal = localOrders.map(o => {
              if ((o._id || o.id) === id) {
                return { ...o, status: 'cancelled', statusText: '已取消' }
              }
              return o
            })
            uni.setStorageSync('orderList', updatedLocal)

            // 发送取消事件
            emit(EVENTS.ORDER_CANCELLED, {
              orderId: id,
              orderNo: order.orderNo
            })

            toast.success('订单已取消')
          } catch (err) {
            console.error('取消订单失败:', err)
            toast.error('取消失败')
          }
        }
      })
    },

    // 删除历史订单（仅已完成/已取消）
    onDeleteOrder(order) {
      if (!order) return
      const id = order._id || order.id

      uni.showModal({
        title: '删除订单',
        content: '删除后订单将从列表中移除，确定删除吗？',
        confirmColor: '#EF4444',
        success: async (res) => {
          if (!res.confirm) return

          try {
            await cloudCall('order', {
              action: 'delete',
              data: { orderId: id }
            }, { showLoading: false })

            toast.success('订单已删除')

            // 本地列表移除（含分页缓存）
            const filterList = list => list.filter(o => (o._id || o.id) !== id)
            this.orderList = filterList(this.orderList)
            this.allOrders = filterList(this.allOrders)

            // 同步本地存储
            const localOrders = uni.getStorageSync('orderList') || []
            const updatedLocal = localOrders.filter(o => (o._id || o.id) !== id)
            uni.setStorageSync('orderList', updatedLocal)
          } catch (err) {
            console.error('删除订单失败:', err)
            toast.error('删除失败，请重试')
          }
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.order-list-page {
  min-height: 100vh;
  background: var(--md-surface);
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

/* ========== Tab 切换（MD3 Segmented） ========== */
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

.tab-item:active {
  opacity: 0.7;
}

/* ========== 列表 ========== */
.order-list {
  padding: 24rpx 28rpx;
  box-sizing: border-box;
  overflow-x: hidden;
  flex: 1;
}

/* ========== 空状态 ========== */
.md-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 96rpx 48rpx;
  text-align: center;
}

.md-empty-icon {
  width: 160rpx;
  height: 160rpx;
  border-radius: 50%;
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 32rpx;
}

.md-empty-icon image {
  width: 88rpx;
  height: 88rpx;
  opacity: 0.55;
}

.md-empty-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  margin-bottom: 16rpx;
}

.md-empty-desc {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
  max-width: 30ch;
  line-height: 1.6;
}

.md-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  height: 96rpx;
  padding: 0 48rpx;
  border-radius: var(--radius-full);
  font-size: 30rpx;
  font-weight: 600;
  letter-spacing: 0.02em;
  border: 0;
  transition: all var(--duration-2) var(--ease-emphasized);
  box-sizing: border-box;
}

.md-btn:active {
  transform: scale(0.97);
}

.md-btn--filled {
  background: var(--md-primary);
  color: var(--md-on-primary);
  box-shadow: var(--shadow-2);
}

.md-btn--filled:active {
  background: var(--md-primary);
  filter: brightness(0.88);
  box-shadow: var(--shadow-1);
}

.md-btn--filled::after {
  border: none;
}

/* ========== 订单卡片 ========== */
.order-card {
  position: relative;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1.5rpx solid rgba(255, 255, 255, 0.9);
  border-radius: var(--radius-lg);
  padding: 26rpx 26rpx 24rpx;
  margin-bottom: 24rpx;
  box-shadow:
    0 12rpx 32rpx rgba(31, 60, 120, 0.08),
    0 2rpx 8rpx rgba(31, 60, 120, 0.05);
  overflow: hidden;
  transition: box-shadow var(--duration-2) var(--ease-emphasized),
              transform var(--duration-2) var(--ease-emphasized);
}

.order-card:active {
  box-shadow:
    0 6rpx 16rpx rgba(31, 60, 120, 0.06),
    0 1rpx 4rpx rgba(31, 60, 120, 0.04);
  transform: scale(0.99);
}

.card-hover {
  background: rgba(255, 255, 255, 0.9);
}

/* ========== 卡片头部 ========== */
.order-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20rpx;
}

.header-left {
  flex: 1;
  min-width: 0;
}

.order-no {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  margin-bottom: 6rpx;
  font-family: var(--font-mono);
  letter-spacing: 0.02em;
}

.order-service {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
  font-weight: 400;
}

/* 状态标签（毛玻璃配色，MD3 语义） */
.md-tag {
  flex-shrink: 0;
  margin-left: 16rpx;
  padding: 8rpx 20rpx;
  border-radius: var(--radius-full);
  font-size: 22rpx;
  font-weight: 600;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.md-tag.tag-matching { background: rgba(0, 99, 155, 0.1); color: #00639B; border: 1rpx solid rgba(0, 99, 155, 0.2); }
.md-tag.tag-pending { background: rgba(178, 94, 0, 0.12); color: #B25E00; border: 1rpx solid rgba(178, 94, 0, 0.22); }
.md-tag.tag-accepted { background: rgba(59, 130, 246, 0.12); color: #1D4ED8; border: 1rpx solid rgba(59, 130, 246, 0.24); }
.md-tag.tag-arriving,
.md-tag.tag-loading,
.md-tag.tag-transporting { background: rgba(0, 99, 155, 0.1); color: #00639B; border: 1rpx solid rgba(0, 99, 155, 0.2); }
.md-tag.tag-arrived { background: rgba(5, 135, 85, 0.1); color: #058755; border: 1rpx solid rgba(5, 135, 85, 0.22); }
.md-tag.tag-completed { background: rgba(5, 135, 85, 0.1); color: #058755; border: 1rpx solid rgba(5, 135, 85, 0.22); }
.md-tag.tag-cancelled { background: rgba(110, 110, 110, 0.1); color: #6B7280; border: 1rpx solid rgba(110, 110, 110, 0.18); }

/* ========== 路线 ========== */
.route {
  display: flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 16rpx 20rpx 16rpx 24rpx;
  border-radius: var(--radius-md);
  background: var(--md-surface-container-low);
  border: 1rpx solid var(--md-outline-variant);
  margin-bottom: 16rpx;
}

.route-points {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8rpx;
  flex-shrink: 0;
}

.route-dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.route-dot.from {
  background: var(--md-origin-container);
}

.route-dot.to {
  background: var(--md-dest-container);
}

.dot-core {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: var(--md-origin);
}

.route-dot.to .dot-core {
  background: var(--md-dest);
}

.route-line {
  width: 2rpx;
  height: 30rpx;
  background: var(--md-outline-variant);
  margin: 4rpx 0;
  flex-shrink: 0;
}

.route-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 22rpx;
  padding-top: 4rpx;
}

.route-text text {
  display: block;
  font-size: 27rpx;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: -0.01em;
}

.from-text {
  color: var(--md-on-surface);
  font-weight: 600;
}

.to-text {
  color: var(--md-on-surface-variant);
  font-weight: 400;
}

.route-arrow {
  width: 40rpx;
  height: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--md-surface-container-lowest);
  box-shadow: var(--shadow-1);
}

.route-arrow image {
  width: 24rpx;
  height: 24rpx;
  opacity: 0.5;
}

/* ========== 订单底部 ========== */
.order-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid var(--md-outline-variant);
}

.order-time {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

.order-price-wrap {
  display: flex;
  align-items: baseline;
}

.price-rmb {
  font-size: 24rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

.order-price {
  font-size: 36rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
  flex-shrink: 0;
  padding-left: 4rpx;
  letter-spacing: -0.02em;
}

/* ========== 司机信息 ========== */
.driver-info {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 16rpx;
  padding: 20rpx 24rpx;
  background: rgba(59, 130, 246, 0.08);
  border: 1rpx solid rgba(59, 130, 246, 0.1);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: var(--radius-md);
}

.driver-avatar {
  width: 68rpx;
  height: 68rpx;
  border-radius: 50%;
  background: var(--md-primary);
  color: var(--md-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: var(--shadow-2);
}

.driver-detail {
  flex: 1;
  min-width: 0;
}

.driver-name {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--md-on-primary-container);
  display: block;
  margin-bottom: 4rpx;
}

.driver-phone {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  font-family: var(--font-mono);
}

.contact-btn {
  width: 72rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--md-surface-container-lowest);
  border-radius: 50%;
  transition: all var(--duration-2) var(--ease-emphasized);
  box-shadow: var(--shadow-1);
}

.contact-hover {
  background: var(--md-primary);
  transform: scale(0.92);
}

.contact-btn image {
  width: 40rpx;
  height: 40rpx;
}

/* ========== 操作按钮 ========== */
.order-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.action-btn {
  flex: 1;
  height: 76rpx;
  border-radius: var(--radius-full);
  font-size: 26rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--duration-2) var(--ease-emphasized);
  letter-spacing: 0.01em;
  box-sizing: border-box;
}

.action-btn:active {
  transform: scale(0.96);
}

.action-btn.primary {
  background: var(--md-primary);
  color: var(--md-on-primary);
  box-shadow: var(--shadow-2);
}

.action-btn.primary:active {
  filter: brightness(0.88);
}

.action-btn.outline {
  border: 2rpx solid var(--md-outline);
  background: var(--md-surface-container-lowest);
  color: var(--md-on-surface-variant);
}

.action-btn.outline:active {
  background: var(--md-primary-container);
  border-color: var(--md-primary);
  color: var(--md-primary);
}

.cancelled-text {
  color: var(--md-on-surface-variant);
  font-size: 25rpx;
  margin-right: auto;
  align-self: center;
}

.action-btn.danger {
  color: var(--md-error);
  border: 2rpx solid var(--md-error-container);
  background: var(--md-error-container);
}

.action-btn.danger:active {
  filter: brightness(0.94);
}

/* ========== 安全区 ========== */
.safe-bottom {
  height: calc(156rpx + env(safe-area-inset-bottom));
}
</style>
