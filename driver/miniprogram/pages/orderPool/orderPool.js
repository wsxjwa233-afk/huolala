// pages/orderPool/orderPool.js
const app = getApp()
const { callCloudSimple } = require('../../utils/cloud')

Page({
  data: {
    currentFilter: 'all',
    filters: [
      { id: 'all', label: '全部' },
      { id: 'near', label: '路程近' },
      { id: 'reserved', label: '预约单' },
      { id: 'high', label: '高价优先' }
    ],
    loading: false,
    orderList: [],
    hasMore: true,
    showSheet: false,
    selectedOrder: null,
    allOrders: [],
    vehicleTypeName: '',
    driverLocation: null
  },

  onShow() {
    this.checkLogin()
    this.loadDriverVehicle()
    this.loadOrders()
    // 获取司机当前位置（用于计算到装货点的真实距离）
    this.loadDriverLocation()
  },

  // 读取司机位置（缓存/全局，缺失时尝试获取一次）
  async loadDriverLocation() {
    let loc = app.globalData.driverLocation || wx.getStorageSync('driverLocation') || null
    if (!loc || !loc.lat) {
      try {
        const pos = await new Promise((resolve) => {
          wx.getLocation({
            type: 'gcj02',
            success: (res) => resolve({ lat: res.latitude, lng: res.longitude }),
            fail: () => resolve(null)
          })
        })
        if (pos) {
          loc = pos
          app.globalData.driverLocation = pos
          wx.setStorageSync('driverLocation', pos)
        }
      } catch (e) { /* 无权限时使用订单距离兜底 */ }
    }
    this.setData({ driverLocation: loc })
    // 位置就绪后刷新列表距离
    if (loc && loc.lat && this.data.allOrders.length > 0) {
      this.applyDistances()
    }
  },

  // 球面距离（km）计算：司机位置 → 订单装货点
  calcDriverDistance(loc, order) {
    const from = order.fromAddress && order.fromAddress.lat
      ? order.fromAddress
      : (typeof order.fromAddress === 'string' ? null : order.fromAddress)
    if (!loc || !loc.lat || !from || !from.lat) return null
    const R = 6371
    const dLat = (from.lat - loc.lat) * Math.PI / 180
    const dLng = (from.lng - loc.lng) * Math.PI / 180
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(loc.lat * Math.PI / 180) * Math.cos(from.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10
  },

  // 为列表补充"距离装货点"并刷新
  applyDistances() {
    const { driverLocation, allOrders } = this.data
    const enriched = allOrders.map(o => {
      const d = this.calcDriverDistance(driverLocation, o)
      return {
        ...o,
        driverDistance: d,
        distanceText: d !== null ? `${d}公里` : o.distanceText
      }
    })
    this.setData({ allOrders: enriched, orderList: this.applyFilter(enriched, this.data.currentFilter) })
  },

  // 统一筛选逻辑（供 applyDistances / onFilter 复用）
  applyFilter(orders, filter) {
    let list = [...orders]
    if (filter === 'near') list = list.sort((a, b) => {
      const da = a.driverDistance !== null ? a.driverDistance : a.distance
      const db = b.driverDistance !== null ? b.driverDistance : b.distance
      return da - db
    })
    else if (filter === 'reserved') list = list.filter(o => o.isReserved)
    else if (filter === 'high') list = list.sort((a, b) => b.price - a.price)
    return list
  },

  onPullDownRefresh() {
    this.loadOrders()
    wx.stopPullDownRefresh()
  },

  checkLogin() {
    const driverInfo = wx.getStorageSync('driverInfo')
    if (!driverInfo || !driverInfo._id) {
      wx.redirectTo({ url: '/pages/login/login' })
    }
  },

  // 读取司机已设置的车型（云函数按此车型过滤货源）
  async loadDriverVehicle() {
    const driverInfo = wx.getStorageSync('driverInfo') || app.globalData.driverInfo || {}
    let name = driverInfo.vehicleTypeName || ''
    if (!name && driverInfo.vehicleType) {
      try {
        const res = await callCloudSimple('login-driver', { action: 'getVehicleTypes' })
        const types = (res.result && res.result.data && res.result.data.vehicleTypes) || []
        const item = types.find(v => v.id === driverInfo.vehicleType)
        name = item ? item.name : driverInfo.vehicleType
        const updated = { ...driverInfo, vehicleTypeName: name }
        wx.setStorageSync('driverInfo', updated)
        app.globalData.driverInfo = updated
      } catch (e) {
        name = driverInfo.vehicleType
      }
    }
    this.setData({ vehicleTypeName: name })
  },

  goToVehicle() {
    wx.navigateTo({ url: '/pages/vehicle/vehicle' })
  },

  async loadOrders(reset = true) {
    const page = reset ? 1 : (this.data.page || 1) + 1
    this.setData({ loading: true, page })

    try {
      const res = await callCloudSimple('driver-order', {
        action: 'getAvailableOrders',
        data: { page, pageSize: 20 }
      })
      const result = res.result
      if (result && result.code === 0 && result.data && result.data.list.length > 0) {
        const orders = this.formatOrders(result.data.list)
        if (reset) {
          this.setData({ allOrders: orders, orderList: orders, loading: false, hasMore: orders.length >= 20 })
        } else {
          const merged = [...this.data.allOrders, ...orders]
          this.setData({ allOrders: merged, orderList: merged, loading: false, hasMore: orders.length >= 20 })
        }
        return
      }
      if (!reset) {
        this.setData({ hasMore: false, loading: false })
        return
      }
    } catch (e) {
      console.log('获取订单列表失败:', e)
    }

    this.setData({ allOrders: [], orderList: [], loading: false, hasMore: false })
  },

  formatOrders(rawOrders) {
    return rawOrders.map(o => {
      const price = o.pricing?.total || o.price || 0
      const vehicleName = o.vehicleName || o.vehicle || ''
      const distance = o.estimatedDistance || o.distance || 0
      const isReserved = o.isImmediate === false || o.isReserved === true
      const tags = []
      if (o.serviceType === 'move') tags.push('move')
      if (!isReserved) tags.push('grab')
      const createTime = o.createTime ? new Date(o.createTime) : new Date()
      const now = new Date()
      const diffMin = Math.floor((now - createTime) / 60000)
      let age = ''
      if (diffMin < 1) age = '刚刚'
      else if (diffMin < 60) age = `${diffMin}分钟前`
      else if (diffMin < 1440) age = `${Math.floor(diffMin / 60)}小时前`
      else age = `${Math.floor(diffMin / 1440)}天前`

      return {
        _id: o._id,
        orderNo: o.orderNo || o._id,
        fromAddress: typeof o.fromAddress === 'string' ? { name: o.fromAddress } : o.fromAddress,
        toAddress: typeof o.toAddress === 'string' ? { name: o.toAddress } : o.toAddress,
        distance,
        price,
        vehicleName,
        tags,
        isReserved,
        // 展示司机预估到手（平台抽佣后；云端返回 driverIncome，无则 ×0.9 兜底）
        estimatedIncome: o.driverIncome !== undefined ? o.driverIncome : Math.round(price * 0.9 * 100) / 100,
        distanceText: `${distance}公里`,
        createTimeText: age
      }
    })
  },

  onFilter(e) {
    const filter = e.currentTarget.dataset.filter
    this.setData({ currentFilter: filter, loading: true })

    setTimeout(() => {
      this.setData({
        orderList: this.applyFilter(this.data.allOrders, filter),
        loading: false
      })
    }, 300)
  },

  onTapOrder(e) {
    const order = e.currentTarget.dataset.order
    if (!order) return

    const onlineStatus = app.globalData.onlineStatus
    if (onlineStatus !== 'online') {
      wx.showModal({
        title: '提示',
        content: '请先开启在线接单状态',
        confirmColor: '#3B82F6',
        confirmText: '开启',
        success: (res) => {
          if (res.confirm) {
            wx.switchTab({ url: '/pages/workbench/workbench' })
          }
        }
      })
      return
    }

    this.setData({ showSheet: true, selectedOrder: order })
    this.showGrabSheet(order)
  },

  showGrabSheet(order) {
    wx.showModal({
      title: '抢单确认',
      content: `订单 #${order.orderNo}\n起点：${order.fromAddress.name}\n终点：${order.toAddress.name}\n距离：${order.distanceText}\n预估到手：¥${order.estimatedIncome}（含平台抽佣）`,
      confirmColor: '#DC2626',
      confirmText: '立即抢单',
      cancelText: '放弃',
      success: (res) => {
        if (res.confirm) {
          this.doGrab(order)
        }
      }
    })
  },

  async doGrab(order) {
    this.setData({ showSheet: false, selectedOrder: null })
    wx.showLoading({ title: '抢单中...' })

    try {
      const res = await callCloudSimple('driver-order', {
        action: 'grabOrder',
        data: { orderId: order._id || order.id }
      })

      if (res.result && res.result.code === 0) {
        const resultData = res.result.data || {}
        const grabbedOrder = {
          ...order,
          _id: resultData.orderId || order._id,
          status: 'accepted',
          statusText: '已接单',
          statusTagClass: 'wait'
        }

        app.globalData.currentOrder = grabbedOrder
        wx.hideLoading()
        wx.showToast({ title: '抢单成功！请尽快确认', icon: 'success' })

        setTimeout(() => {
          wx.switchTab({ url: '/pages/workbench/workbench' })
        }, 1000)
      } else {
        wx.hideLoading()
        wx.showToast({ title: res.result?.message || '抢单失败', icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      console.error('抢单失败:', e)
      wx.showToast({ title: '抢单失败，请重试', icon: 'none' })
    }
  },

  loadMore() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders(false)
    }
  }
})