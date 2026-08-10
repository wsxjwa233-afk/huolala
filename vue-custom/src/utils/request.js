/**
 * 云函数调用封装（uni-app 版）
 * - MP-WEIXIN：wx.cloud 调用原云函数（共享云环境 cloud1-d7gd75mqs954fdf5b）
 * - H5/APP：内置 Mock 处理器（localStorage 模拟数据库，契约与云函数一致）
 */

// 云环境 ID（与原生版一致）
const ENV_ID = 'cloud1-d7gd75mqs954fdf5b'

// =====================================================================
// H5 Mock 层（仅 H5/APP 端启用）
// 契约与云函数一致：返回 { code, message, data, timestamp }
// 数据持久化：uni storage（H5 为 localStorage）
// =====================================================================
// #ifndef MP-WEIXIN

const MOCK_KEYS = {
  orders: 'mock_orders',
  messages: 'mock_messages',
  evaluations: 'mock_evaluations'
}

function mockDb(key) {
  return uni.getStorageSync(key) || []
}

function mockSave(key, list) {
  uni.setStorageSync(key, list)
}

function mockSuccess(data, message = '操作成功') {
  return { code: 0, message, data, timestamp: Date.now() }
}

function mockError(code, message) {
  return { code, message, data: null, timestamp: Date.now() }
}

function genOrderNo() {
  const d = new Date()
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `HL${dateStr}${Math.random().toString(36).slice(2, 6).toUpperCase()}`
}

function formatTime(createTime) {
  const d = new Date(createTime)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const STATUS_TEXT = {
  pending: '待支付',
  matching: '匹配中',
  accepted: '已接单',
  arriving: '前往中',
  loading: '装货中',
  transporting: '运输中',
  arrived: '已到达',
  completed: '已完成',
  cancelled: '已取消'
}

// Mock 订单重算价格（与云端 recalcPrice 对齐：起步+超里程；move 套餐+车型差价）
function mockRecalcPrice({ serviceType, vehicleType, movePkg, distance, extras }) {
  const VEHICLES = {
    two_wheels: { startPrice: 15, perKm: 2 },
    small_van: { startPrice: 30, perKm: 3 },
    medium_van: { startPrice: 56, perKm: 4 },
    small_truck: { startPrice: 65, perKm: 5 },
    medium_truck: { startPrice: 128, perKm: 6 },
    flat_truck: { startPrice: 168, perKm: 7 },
    large_truck: { startPrice: 268, perKm: 8 }
  }
  const MOVE_PKGS = { half: 168, full: 268, deluxe: 388 }

  let start = 0
  let mile = 0
  if (serviceType === 'move' && movePkg) {
    const van = (VEHICLES.small_van || {}).startPrice || 30
    const vt = VEHICLES[vehicleType] || VEHICLES.small_van
    start = (MOVE_PKGS[movePkg] || 0) + Math.max(0, vt.startPrice - van)
  } else {
    const vt = VEHICLES[vehicleType] || VEHICLES.small_van
    start = vt.startPrice
    mile = Math.max(0, (distance || 0) - 5) * vt.perKm
  }
  const extra = (extras || []).reduce((s, e) => s + (e.price || e.fee || 0), 0)
  const total = Math.round((start + mile + extra) * 100) / 100
  return { start, mile, extra, coupon: 0, total }
}

function mockGetUser() {
  return uni.getStorageSync('userInfo') || null
}

async function mockCloudCall(name, params) {
  const { action } = params
  const data = params.data || {}
  const app = getApp()

  switch (name) {
    // ===== login =====
    case 'login': {
      if (action === 'login') {
        const phone = data.phone || '13800138888'
        const user = {
          _id: 'mock_user_001',
          openid: 'mock_openid_001',
          nickname: data.nickname || '用户' + phone.slice(-4),
          phone,
          phoneMask: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
          role: 'shipper',
          balance: 0,
          couponCount: 0
        }
        uni.setStorageSync('userInfo', user)
        uni.setStorageSync('openid', user.openid)
        return mockSuccess({ user, isNewUser: false }, '登录成功')
      }
      if (action === 'getUserInfo') {
        const user = mockGetUser()
        return user ? mockSuccess(user) : mockError(404, '用户不存在')
      }
      return mockError(404, '未知的操作类型')
    }

    // ===== order =====
    case 'order': {
      const orders = mockDb(MOCK_KEYS.orders)

      if (action === 'create') {
        const serverPricing = mockRecalcPrice({
          serviceType: data.serviceType,
          vehicleType: data.vehicleType,
          movePkg: data.movePkg,
          distance: data.distance,
          extras: data.extras
        }) || data.pricing
        const order = {
          _id: 'mock_' + Date.now(),
          orderNo: genOrderNo(),
          ...data,
          pricing: serverPricing,
          total: serverPricing.total,
          status: 'pending',
          paymentStatus: 'unpaid',
          driverId: null,
          isImmediate: true,
          statusLogs: [{ status: 'pending', time: new Date(), remark: '订单已创建' }],
          createTime: new Date(),
          updateTime: new Date()
        }
        orders.unshift(order)
        mockSave(MOCK_KEYS.orders, orders)
        return mockSuccess({
          _id: order._id,
          orderId: order._id,
          orderNo: order.orderNo,
          status: 'pending',
          total: order.pricing.total
        }, '下单成功')
      }

      if (action === 'getList') {
        const page = data.page || 1
        const pageSize = data.pageSize || 10
        const list = orders
          .filter((o) => !o.isDeleted)
          .slice((page - 1) * pageSize, page * pageSize)
          .map((o) => ({
            ...o,
            createTime: formatTime(o.createTime),
            updateTime: formatTime(o.updateTime),
            statusText: STATUS_TEXT[o.status] || o.status,
            serviceTypeText: { haul: '拉货', move: '搬家', porter: '搬运工' }[o.serviceType] || '拉货',
            fromAddress: o.fromAddress && o.fromAddress.name ? o.fromAddress : { name: o.fromAddress || '' },
            toAddress: o.toAddress && o.toAddress.name ? o.toAddress : { name: o.toAddress || '' },
            driverInitial: o.driverName ? o.driverName.charAt(0) : ''
          }))
        return mockSuccess({ list, total: orders.length, page, pageSize })
      }

      if (action === 'getDetail') {
        const id = data.id || data.orderId
        const order = orders.find((o) => o._id === id)
        if (!order) return mockError(404, '订单不存在')
        return mockSuccess({
          ...order,
          statusText: STATUS_TEXT[order.status] || order.status,
          serviceTypeText: { haul: '拉货', move: '搬家', porter: '搬运工' }[order.serviceType] || '拉货'
        })
      }

      if (action === 'pay') {
        const id = data.id || data.orderId
        const order = orders.find((o) => o._id === id)
        if (!order) return mockError(404, '订单不存在')
        if (order.status !== 'pending') return mockError(400, '订单状态不允许支付')
        order.status = 'matching'
        order.paymentStatus = 'paid'
        order.paidTime = new Date()
        order.updateTime = new Date()
        mockSave(MOCK_KEYS.orders, orders)
        return mockSuccess({ success: true })
      }

      if (action === 'cancel') {
        const id = data.id || data.orderId
        const order = orders.find((o) => o._id === id)
        if (!order) return mockError(404, '订单不存在')
        if (!['pending', 'matching'].includes(order.status)) return mockError(400, '司机已接单，无法取消订单')
        order.status = 'cancelled'
        order.cancelTime = new Date()
        order.updateTime = new Date()
        mockSave(MOCK_KEYS.orders, orders)
        return mockSuccess({ success: true })
      }

      if (action === 'delete') {
        const id = data.id || data.orderId
        const order = orders.find((o) => o._id === id)
        if (!order) return mockError(404, '订单不存在')
        if (!['completed', 'cancelled'].includes(order.status)) return mockError(400, '仅可删除已完成或已取消的订单')
        order.isDeleted = true
        mockSave(MOCK_KEYS.orders, orders)
        return mockSuccess({ success: true })
      }

      return mockError(404, '未知的操作类型')
    }

    // ===== payment =====
    case 'payment': {
      if (action === 'createPayment') {
        const orders = mockDb(MOCK_KEYS.orders)
        const order = orders.find((o) => o._id === data.orderId)
        if (!order) return mockError(404, '订单不存在')
        if (order.status !== 'pending') return mockError(400, '订单状态不允许支付')
        return mockSuccess({
          payment: {
            timeStamp: String(Date.now()),
            nonceStr: Math.random().toString(36).slice(2),
            package: 'prepay_id=mock_prepay_id',
            signType: 'MD5',
            paySign: 'mock_pay_sign'
          },
          outTradeNo: 'MOCK' + Date.now(),
          isMock: true
        }, '支付参数生成成功（Mock）')
      }
      return mockError(404, '未知的操作类型')
    }

    // ===== wallet =====
    case 'wallet': {
      if (action === 'getWalletInfo') {
        return mockSuccess({ balance: 0, totalAsset: 0, withdrawable: 0 })
      }
      return mockError(404, '未知的操作类型')
    }

    // ===== message =====
    case 'message': {
      const messages = mockDb(MOCK_KEYS.messages)

      if (action === 'getMessageList') {
        const type = data.type
        const list = messages
          .filter((m) => !type || m.type === type)
          .map((m) => ({ ...m }))
        return mockSuccess({ list, total: list.length, unreadCount: messages.filter((m) => !m.isRead).length })
      }

      if (action === 'getUnreadCount') {
        return mockSuccess({ unreadCount: messages.filter((m) => !m.isRead).length })
      }

      if (action === 'markAsRead') {
        const msg = messages.find((m) => m._id === data.messageId)
        if (msg) msg.isRead = true
        mockSave(MOCK_KEYS.messages, messages)
        return mockSuccess({ success: true })
      }

      return mockError(404, '未知的操作类型')
    }

    // ===== location =====
    case 'location': {
      if (action === 'getDriverLocation') {
        return mockSuccess({ available: false, message: 'H5 演示环境无司机位置' })
      }
      return mockError(404, '未知的操作类型')
    }

    // ===== evaluation =====
    case 'evaluation': {
      if (action === 'canEvaluate') {
        return mockSuccess({ canEvaluate: true })
      }
      if (action === 'create') {
        const evaluations = mockDb(MOCK_KEYS.evaluations)
        const record = {
          _id: 'mock_eval_' + Date.now(),
          orderId: data.orderId,
          ratings: data.ratings,
          content: data.content || '',
          tags: data.tags || [],
          images: data.images || [],
          isAnonymous: data.isAnonymous || false,
          createTime: new Date()
        }
        evaluations.unshift(record)
        mockSave(MOCK_KEYS.evaluations, evaluations)
        return mockSuccess({ _id: record._id }, '评价成功')
      }
      if (action === 'getOrderEvaluation') {
        const evaluations = mockDb(MOCK_KEYS.evaluations)
        const evalRecord = evaluations.find((e) => e.orderId === data.orderId)
        if (!evalRecord) return mockError(404, '暂无评价')
        const values = Object.values(evalRecord.ratings || {})
        const overall = values.length
          ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
          : 5
        return mockSuccess({ ...evalRecord, ratings: { ...evalRecord.ratings, overall } })
      }
      return mockError(404, '未知的操作类型')
    }

    default:
      return mockError(404, '未知的操作类型')
  }
}
// #endif
// =====================================================================
// Mock 层结束
// =====================================================================

function getCloud() {
  // #ifdef MP-WEIXIN
  if (!wx.cloud) {
    throw new Error('当前基础库不支持云开发')
  }
  return wx.cloud
  // #endif
  // #ifndef MP-WEIXIN
  throw new Error('云开发仅支持微信小程序端')
  // #endif
}

/**
 * 云函数调用
 * @param {string} name 云函数名
 * @param {object} params { action, data? } 或 { action, ...rest }
 * @param {object} options { showLoading, showError }
 * @returns {Promise<any>} 成功返回 res.result.data
 */
export function cloudCall(name, params = {}, options = {}) {
  params = params || {}
  options = options || {}
  const action = params.action || 'default'

  // 参数包裹：有 data 直接用，否则把其余字段包成 data（与原生版契约一致）
  let requestData
  if (params.data !== undefined) {
    requestData = { action, data: params.data }
  } else {
    const rest = {}
    for (const key in params) {
      if (key !== 'action') rest[key] = params[key]
    }
    requestData = { action, data: rest }
  }

  if (options.showLoading !== false) {
    uni.showLoading({ title: '加载中...', mask: true })
  }

  return new Promise((resolve, reject) => {
    // #ifndef MP-WEIXIN
    // H5/APP：走 Mock 处理器
    setTimeout(() => {
      if (options.showLoading !== false) uni.hideLoading()
      mockCloudCall(name, requestData).then((result) => {
        if (result && typeof result.code !== 'undefined') {
          if (result.code === 0) {
            resolve(result.data)
          } else {
            if (options.showError !== false) {
              uni.showToast({ title: result.message || '请求失败', icon: 'none', duration: 2500 })
            }
            reject(result)
          }
        } else {
          resolve(result)
        }
      })
    }, 200)
    return
    // #endif

    // #ifdef MP-WEIXIN
    const cloud = getCloud()
    cloud.callFunction({
      name,
      data: requestData,
      success: (res) => {
        if (options.showLoading !== false) uni.hideLoading()
        const result = res.result
        if (result && typeof result.code !== 'undefined') {
          if (result.code === 0) {
            resolve(result.data)
          } else {
            if (options.showError !== false) {
              uni.showToast({ title: result.message || '请求失败', icon: 'none', duration: 2500 })
            }
            reject(result)
          }
        } else {
          resolve(result)
        }
      },
      fail: (err) => {
        if (options.showLoading !== false) uni.hideLoading()
        console.error('[cloudCall]', name, '错误:', err)
        if (options.showError !== false) {
          uni.showToast({ title: '网络连接失败', icon: 'none' })
        }
        reject(err)
      }
    })
    // #endif
  })
}

/**
 * 带登录态检查的云函数调用
 */
export function authCloudCall(name, params, options) {
  const app = getApp()
  if (!app.globalData.openid) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    return Promise.reject({ code: 401, message: '请先登录' })
  }
  params = params || {}
  params.openid = app.globalData.openid
  return cloudCall(name, params, options)
}

export const ERROR_CODES = {
  NETWORK_ERROR: { code: -1, message: '网络连接失败，请检查网络' },
  SERVER_ERROR: { code: 500, message: '服务器繁忙，请稍后重试' },
  TIMEOUT: { code: 408, message: '请求超时，请重试' },
  NOT_LOGGED_IN: { code: 401, message: '请先登录' },
  ORDER_NOT_FOUND: { code: 2002, message: '订单不存在' },
  ORDER_CANNOT_CANCEL: { code: 2003, message: '当前状态无法取消订单' },
  INVALID_PARAMS: { code: 400, message: '参数错误' }
}
