/**
 * OrderStore - 订单状态管理
 * 管理当前订单状态，支持订阅和持久化
 */

const Store = require('./index');

const store = new Store('order', {
  persistent: true
});

// 预定义的状态键
const KEYS = {
  CURRENT_ORDER: 'currentOrder',
  ORDER_STATUS: 'orderStatus',
  SELECTED_SERVICE: 'selectedService',
  SELECTED_VEHICLE: 'selectedVehicle',
  FROM_ADDRESS: 'fromAddress',
  TO_ADDRESS: 'toAddress',
  BOOK_TIME: 'bookTime',
  GOODS_INFO: 'goodsInfo',
  EXTRA_SERVICES: 'extraServices',
  PRICING: 'pricing'
};

/**
 * 获取当前订单
 */
function getCurrentOrder() {
  return store.get(KEYS.CURRENT_ORDER);
}

/**
 * 规范化地址对象（兼容 name/address/detail 三种格式）
 * 保留原始坐标，供地图追踪页使用
 * @param {any} addr 地址（字符串或对象）
 * @returns {object} { name, detail, lat, lng }
 */
function normalizeAddr(addr) {
  if (!addr) return { name: '', detail: '', lat: undefined, lng: undefined };
  if (typeof addr === 'string') return { name: addr, detail: addr, lat: undefined, lng: undefined };
  return {
    name: addr.name || addr.address || '',
    detail: addr.detail || addr.address || '',
    lat: addr.lat,
    lng: addr.lng
  };
}

/**
 * 设置当前订单
 * @param {object|null} order 订单对象
 */
function setCurrentOrder(order) {
  // 规范化地址字段，确保 { name, detail } 结构
  const normalized = order ? {
    ...order,
    fromAddress: normalizeAddr(order.fromAddress),
    toAddress: normalizeAddr(order.toAddress)
  } : null;
  store.set(KEYS.CURRENT_ORDER, normalized);
  if (order && order.status) {
    store.set(KEYS.ORDER_STATUS, order.status);
  }
}

/**
 * 更新订单状态
 * @param {string} orderId 订单ID
 * @param {string} status 新状态
 */
function updateStatus(orderId, status) {
  const currentOrder = store.get(KEYS.CURRENT_ORDER);
  if (currentOrder && currentOrder._id === orderId) {
    const updatedOrder = { ...currentOrder, status, updateTime: Date.now() };
    store.set(KEYS.CURRENT_ORDER, updatedOrder);
    store.set(KEYS.ORDER_STATUS, status);
  }
}

/**
 * 清除当前订单
 */
function clearCurrentOrder() {
  store.set(KEYS.CURRENT_ORDER, null);
  store.set(KEYS.ORDER_STATUS, null);
}

/**
 * 获取订单状态
 */
function getOrderStatus() {
  return store.get(KEYS.ORDER_STATUS);
}

/**
 * 订阅订单状态变更
 * @param {Function} callback (newStatus, oldStatus) => void
 * @returns {string} 订阅ID
 */
function subscribeStatus(callback) {
  return store.subscribe(KEYS.ORDER_STATUS, callback);
}

/**
 * 订阅当前订单变更
 * @param {Function} callback (newOrder, oldOrder) => void
 * @returns {string} 订阅ID
 */
function subscribeOrder(callback) {
  return store.subscribe(KEYS.CURRENT_ORDER, callback);
}

/**
 * 设置下单信息（用于在页面间传递）
 * @param {object} data 下单数据
 */
function setOrderData(data) {
  const updates = {};

  // 兼容多种字段名
  const serviceType = data.serviceType || data.selectedService;
  const vehicle = data.vehicle || data.selectedVehicle;
  const movePkg = data.movePkg;
  const porterTask = data.porterTask;

  if (serviceType !== undefined) {
    updates[KEYS.SELECTED_SERVICE] = serviceType;
  }
  if (vehicle !== undefined) {
    updates[KEYS.SELECTED_VEHICLE] = vehicle;
  }
  if (data.fromAddress !== undefined) {
    updates[KEYS.FROM_ADDRESS] = data.fromAddress;
  }
  if (data.toAddress !== undefined) {
    updates[KEYS.TO_ADDRESS] = data.toAddress;
  }
  if (data.bookTime !== undefined) {
    updates[KEYS.BOOK_TIME] = data.bookTime;
  }
  if (data.goodsInfo !== undefined) {
    updates[KEYS.GOODS_INFO] = data.goodsInfo;
  }
  if (data.extraServices !== undefined) {
    updates[KEYS.EXTRA_SERVICES] = data.extraServices;
  }
  if (data.pricing !== undefined) {
    updates[KEYS.PRICING] = data.pricing;
  }

  // 保存完整的订单数据（包含 serviceType, vehicle 等）
  if (data.serviceType !== undefined || data.vehicle !== undefined) {
    store.set('orderFormData', data);
  }

  // 地址变更时同步到完整表单（防止 getOrderData 优先读取 orderFormData 时读到陈旧/缺失地址）
  if (data.fromAddress !== undefined || data.toAddress !== undefined) {
    const prev = store.get('orderFormData') || {};
    store.set('orderFormData', {
      ...prev,
      ...(data.fromAddress !== undefined ? { fromAddress: data.fromAddress } : {}),
      ...(data.toAddress !== undefined ? { toAddress: data.toAddress } : {})
    });
  }

  if (Object.keys(updates).length > 0) {
    store.set(updates);
  }
}

/**
 * 获取下单信息（返回完整格式）
 */
function getOrderData() {
  // 优先从完整数据中获取
  const orderFormData = store.get('orderFormData');
  if (orderFormData) {
    return orderFormData;
  }

  // 兼容旧格式
  return {
    selectedService: store.get(KEYS.SELECTED_SERVICE),
    selectedVehicle: store.get(KEYS.SELECTED_VEHICLE),
    fromAddress: store.get(KEYS.FROM_ADDRESS),
    toAddress: store.get(KEYS.TO_ADDRESS),
    bookTime: store.get(KEYS.BOOK_TIME),
    goodsInfo: store.get(KEYS.GOODS_INFO),
    extraServices: store.get(KEYS.EXTRA_SERVICES),
    pricing: store.get(KEYS.PRICING)
  };
}

/**
 * 清除下单信息（完成后调用，防止旧草稿覆盖新订单）
 */
function clearOrderData() {
  // 清除完整订单数据
  store.set('orderFormData', null);
  // 清除旧格式各字段
  store.set({
    [KEYS.SELECTED_SERVICE]: null,
    [KEYS.SELECTED_VEHICLE]: null,
    [KEYS.FROM_ADDRESS]: null,
    [KEYS.TO_ADDRESS]: null,
    [KEYS.BOOK_TIME]: null,
    [KEYS.GOODS_INFO]: null,
    [KEYS.EXTRA_SERVICES]: null,
    [KEYS.PRICING]: null
  });
}

module.exports = {
  store,
  KEYS,

  // 订单操作
  getCurrentOrder,
  setCurrentOrder,
  updateStatus,
  clearCurrentOrder,
  getOrderStatus,

  // 订阅
  subscribeStatus,
  subscribeOrder,

  // 下单信息
  setOrderData,
  getOrderData,
  clearOrderData,
  normalizeAddr
};
