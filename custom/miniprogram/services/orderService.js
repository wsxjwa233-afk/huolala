/**
 * OrderService - 订单业务逻辑服务层
 * 抽离首页的订单相关业务逻辑
 */

const app = getApp();
const orderStore = require('../utils/store/orderStore');

// 预定义的服务类型
const SERVICE_TYPES = {
  HAUL: 'haul',      // 拉货
  MOVE: 'move',      // 搬家
  PORTER: 'porter'   // 搬运工
};

// 预定义的搬家套餐
const MOVE_PACKAGES = {
  HALF: { id: 'half', name: '半车套餐', price: 168 },
  FULL: { id: 'full', name: '整车套餐', price: 268 },
  DELUXE: { id: 'deluxe', name: '豪华套餐', price: 388 }
};

// 预定义的搬运任务
const PORTER_TASKS = [
  { id: 'install',  name: '家具安装', emoji: '🔧', price: 100, desc: '床、柜、桌等安装' },
  { id: 'move_bed', name: '床垫搬运', emoji: '🛏️', price: 80,  desc: '搬运+摆放到位' },
  { id: 'fridge',   name: '冰箱挪动', emoji: '🧊', price: 60,  desc: '冰箱位置调整' },
  { id: 'wardrobe', name: '衣柜拆装', emoji: '👕', price: 150, desc: '衣柜拆卸组装' },
  { id: 'sofa',     name: '沙发搬运', emoji: '🛋️', price: 80,  desc: '沙发搬运摆放' },
  { id: 'unpack',   name: '开箱整理', emoji: '📦', price: 50,  desc: '包裹拆箱整理' },
  { id: 'packing',  name: '打包服务', emoji: '📋', price: 80,  desc: '物品分类打包' },
  { id: 'clean',    name: '带走垃圾', emoji: '🗑️', price: 30,  desc: '清理搬运现场' }
];

/**
 * 获取服务类型配置
 */
function getServiceTypes() {
  return [
    { id: SERVICE_TYPES.HAUL, name: '拉货', desc: '纯货物运输' },
    { id: SERVICE_TYPES.MOVE, name: '搬家', desc: '包含搬运服务' },
    { id: SERVICE_TYPES.PORTER, name: '搬运工', desc: '仅需人工搬运' }
  ];
}

/**
 * 获取搬家套餐列表
 */
function getMovePackages() {
  return Object.values(MOVE_PACKAGES);
}

/**
 * 获取搬运任务列表
 */
function getPorterTasks() {
  return PORTER_TASKS;
}

/**
 * 获取地址提示文本
 * @param {string} serviceType 服务类型
 * @returns {object} { from, to } 地址提示
 */
function getAddressHints(serviceType) {
  const hints = {
    [SERVICE_TYPES.HAUL]: { from: '装货地 · 点击搜索地址', to: '卸货地 · 点击搜索地址' },
    [SERVICE_TYPES.MOVE]: { from: '搬出地址 · 点击搜索地址', to: '搬入地址 · 点击搜索地址' },
    [SERVICE_TYPES.PORTER]: { from: '服务地点 · 点击搜索地址', to: '送达/终点（可选）· 点击填写' }
  };
  return hints[serviceType] || hints[SERVICE_TYPES.HAUL];
}

/**
 * 获取服务类型对应的按钮文字
 */
function getServiceButtonText(serviceType) {
  const texts = {
    [SERVICE_TYPES.HAUL]: '立即叫车',
    [SERVICE_TYPES.MOVE]: '立即预约搬家',
    [SERVICE_TYPES.PORTER]: '立即预约师傅'
  };
  return texts[serviceType] || '立即叫车';
}

/**
 * 获取服务类型对应的默认时间文字
 */
function getDefaultTimeText(serviceType) {
  return serviceType === SERVICE_TYPES.PORTER ? '现在上门' : '现在用车';
}

/**
 * 计算预估价格
 * @param {object} params { serviceType, vehicle, movePkg, porterTask }
 * @returns {number} 预估价格
 */
function calculateEstimatePrice(params) {
  const { serviceType, vehicle, movePkg, porterTask } = params;

  switch (serviceType) {
    case SERVICE_TYPES.HAUL:
      // 拉货：使用车辆的起步价
      return vehicle?.startPrice || 30;

    case SERVICE_TYPES.MOVE:
      // 搬家：套餐价
      const pkgPrices = { half: 168, full: 268, deluxe: 388 };
      return pkgPrices[movePkg] || 268;

    case SERVICE_TYPES.PORTER:
      // 搬运工：任务价格
      return porterTask?.price || 50;

    default:
      return 30;
  }
}

/**
 * 校验订单数据
 * @param {object} orderData 订单数据
 * @returns {object} { valid: boolean, error?: string }
 */
function validateOrderData(orderData) {
  const { serviceType, fromAddress, toAddress } = orderData;

  if (!fromAddress) {
    return { valid: false, error: '请填写服务地点' };
  }

  // 搬运工服务不需要目的地址
  if (serviceType !== SERVICE_TYPES.PORTER && !toAddress) {
    return { valid: false, error: '请填写目的地点' };
  }

  return { valid: true };
}

/**
 * 构建订单数据（与 orderStore 格式一致）
 * @param {object} formData 表单数据
 * @returns {object} 标准化的订单数据
 */
function buildOrderData(formData) {
  const {
    serviceType,
    fromAddress, fromLocation,
    toAddress, toLocation,
    bookTime,
    selectedVehicle,
    movePkg,
    selectedPorterTask
  } = formData;

  return {
    serviceType,
    fromAddress: {
      name: fromAddress,
      lat: fromLocation?.lat,
      lng: fromLocation?.lng
    },
    toAddress: serviceType !== SERVICE_TYPES.PORTER ? {
      name: toAddress,
      lat: toLocation?.lat,
      lng: toLocation?.lng
    } : null,
    bookTime: bookTime || getDefaultTimeText(serviceType),
    vehicle: selectedVehicle,
    movePkg: movePkg || 'full',
    porterTask: selectedPorterTask,
    pricing: {
      start: 0,
      mile: 0,
      extra: 0,
      coupon: 0,
      total: 0
    }
  };
}

/**
 * 提交订单（保存到 Store 并跳转）
 * @param {object} formData 表单数据
 */
function submitOrder(formData) {
  // 校验
  const validation = validateOrderData(formData);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  // 构建订单数据
  const orderData = buildOrderData(formData);

  // 计算预估价格
  const pricing = calculatePrice({
    serviceType: orderData.serviceType,
    vehicle: orderData.vehicle,
    movePkg: orderData.movePkg,
    porterTask: orderData.porterTask
  });
  orderData.pricing = pricing;

  // 保存到 Store
  orderStore.setOrderData(orderData);

  return { success: true, orderData };
}

// 兼容旧的价格计算（调用统一的 price.js）
function calculatePrice(params) {
  const priceUtil = require('../utils/price');
  return priceUtil.calcPrice(params);
}

module.exports = {
  // 常量
  SERVICE_TYPES,
  MOVE_PACKAGES,
  PORTER_TASKS,

  // 方法
  getServiceTypes,
  getMovePackages,
  getPorterTasks,
  getAddressHints,
  getServiceButtonText,
  getDefaultTimeText,
  calculateEstimatePrice,
  validateOrderData,
  buildOrderData,
  submitOrder,
  calculatePrice
};
