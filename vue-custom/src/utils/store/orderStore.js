/**
 * OrderStore（uni-app 版）
 * 与原生版 utils/store/orderStore.js 功能对齐：下单数据缓存 + 当前订单 + 订阅
 * 持久化使用 uni.storage；订阅使用简单监听器表
 */

const STORAGE_KEYS = {
  ORDER_DATA: 'app_order_form',
  CURRENT_ORDER: 'app_current_order'
}

let listeners = [] // { key, callback }

function notify(key, value, oldValue) {
  listeners
    .filter((l) => l.key === key)
    .forEach((l) => {
      try {
        l.callback(value, oldValue)
      } catch (e) {
        console.error('[OrderStore] 订阅回调失败:', e)
      }
    })
}

/**
 * 规范化地址（兼容字符串/对象）
 */
export function normalizeAddr(addr) {
  if (!addr) return { name: '', detail: '', lat: undefined, lng: undefined }
  if (typeof addr === 'string') return { name: addr, detail: '', lat: undefined, lng: undefined }
  return {
    name: addr.name || addr.address || '',
    detail: addr.detail || '',
    lat: addr.lat,
    lng: addr.lng
  }
}

/**
 * 设置下单信息（页面间传递）
 */
export function setOrderData(data) {
  const prev = getOrderData() || {}
  const merged = {
    ...prev,
    ...data,
    serviceType: data.serviceType || prev.serviceType,
    vehicle: data.vehicle || prev.vehicle,
    movePkg: data.movePkg !== undefined ? data.movePkg : prev.movePkg,
    fromAddress: data.fromAddress !== undefined ? data.fromAddress : prev.fromAddress,
    toAddress: data.toAddress !== undefined ? data.toAddress : prev.toAddress
  }
  uni.setStorageSync(STORAGE_KEYS.ORDER_DATA, merged)
  notify('orderData', merged, prev)
}

export function getOrderData() {
  return uni.getStorageSync(STORAGE_KEYS.ORDER_DATA) || null
}

export function clearOrderData() {
  uni.removeStorageSync(STORAGE_KEYS.ORDER_DATA)
  notify('orderData', null, null)
}

/**
 * 当前订单
 */
export function setCurrentOrder(order) {
  const prev = getCurrentOrder()
  uni.setStorageSync(STORAGE_KEYS.CURRENT_ORDER, order)
  notify('currentOrder', order, prev)
}

export function getCurrentOrder() {
  return uni.getStorageSync(STORAGE_KEYS.CURRENT_ORDER) || null
}

export function updateStatus(orderId, status) {
  const order = getCurrentOrder()
  if (order && (order._id === orderId || order.id === orderId)) {
    setCurrentOrder({ ...order, status })
  }
}

export function clearCurrentOrder() {
  uni.removeStorageSync(STORAGE_KEYS.CURRENT_ORDER)
  notify('currentOrder', null, null)
}

/**
 * 订阅
 * @returns {function} 取消订阅函数
 */
export function subscribe(key, callback) {
  const item = { key, callback }
  listeners.push(item)
  return () => {
    listeners = listeners.filter((l) => l !== item)
  }
}

export function subscribeStatus(callback) {
  return subscribe('orderStatus', callback)
}

export function subscribeOrder(callback) {
  return subscribe('currentOrder', callback)
}

export default {
  normalizeAddr,
  setOrderData,
  getOrderData,
  clearOrderData,
  setCurrentOrder,
  getCurrentOrder,
  updateStatus,
  clearCurrentOrder,
  subscribe,
  subscribeStatus,
  subscribeOrder
}
