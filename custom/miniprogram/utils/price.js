// utils/price.js - 价格计算工具
// 参考实际市场定价（货拉拉、闪送、美团）

const INCLUDE_KM = 5; // 起步包含公里数

/**
 * 车型配置 - 符合市场实际定价
 */
const VEHICLE_PRICING = {
  two_wheels: {
    name: '两轮车',
    startPrice: 15,   // 起步价（5公里内）— 与云端 system_config 一致
    perKm: 2,         // 超出单价
    desc: '文件、小件、加急配送',
    canCarry: false,  // 不能搬运
    maxWeight: '5kg',
    maxVolume: '0.1m³'
  },
  small_van: {
    name: '小型面包车',
    startPrice: 30,
    perKm: 3,
    desc: '家电、日用品、小件搬运',
    canCarry: true,
    maxWeight: '500kg',
    maxVolume: '2m³'
  },
  medium_van: {
    name: '中型面包车',
    startPrice: 56,
    perKm: 4,
    desc: '少量行李、物品较多',
    canCarry: true,
    maxWeight: '1吨',
    maxVolume: '4.5m³'
  },
  small_truck: {
    name: '小型厢货',
    startPrice: 65,
    perKm: 5,
    desc: '整屋搬家、家电齐全',
    canCarry: true,
    maxWeight: '1.5吨',
    maxVolume: '8m³'
  },
  medium_truck: {
    name: '中型厢货',
    startPrice: 128,
    perKm: 6,
    desc: '公司搬迁、货物较多',
    canCarry: true,
    maxWeight: '3吨',
    maxVolume: '14m³'
  },
  flat_truck: {
    name: '平板货车',
    startPrice: 168,
    perKm: 7,
    desc: '设备机械、建材',
    canCarry: true,
    maxWeight: '5吨',
    maxVolume: '20m³'
  },
  large_truck: {
    name: '大货车(6.8米)',
    startPrice: 268,
    perKm: 8,
    desc: '大批量、重型货物',
    canCarry: true,
    maxWeight: '8吨',
    maxVolume: '35m³'
  }
};

/**
 * 附加服务配置 - 基于市场实际
 */
const EXTRA_SERVICES = {
  // 配送方式（互斥，只能选一个）
  delivery: {
    dedicated: { name: '1对1专送', desc: '专属车辆直送', fee: 0 },
    express: { name: '加急', desc: '优先配送', fee: 5 },
    share: { name: '拼车', desc: '与其他货物共乘，费用更省', fee: 0, discount: 0.8 }
  },
  // 随车服务（独立选项）
  escort: {
    escort: { name: '随车', desc: '客户可跟车到达', fee: 0 }
  },
  // 搬运服务（仅限 canCarry=true 的车型）
  labor: {
    carry_floor: { name: '搬运上楼', desc: '师傅协助搬运上楼', fee: 30 },
    carry_full: { name: '全程搬运', desc: '师傅全程搬运装卸', fee: 60 }
  },
  // 其他服务
  other: {
    cart: { name: '小推车', desc: '辅助搬运工具', fee: 5 },
    receipt: { name: '纸质回单', desc: '收货签字回单', fee: 10 },
    return_trip: { name: '返程服务', desc: '单程加收返程费', fee: 0, returnRate: 0.5 }
  }
};

/**
 * 计算订单价格
 * @param {Object} options - 计算参数
 * @param {string} options.service - 服务类型：haul/move/porter
 * @param {Object} options.vehicle - 车型对象
 * @param {Array} options.extras - 选中的附加服务列表
 * @param {number} options.distance - 运输距离（公里）
 * @returns {Object} 价格明细
 */
function calcPrice(options) {
  const { service, vehicle, extras = [], distance = 0 } = options;

  let startPrice = 0;
  let milePrice = 0;
  let extraTotal = 0;
  let expressFee = 0;      // 加急费
  let shareDiscount = 0;    // 拼车折扣
  let carryFee = 0;        // 搬运费
  let otherFee = 0;        // 其他服务费

  // 获取车型定价配置
  const vehicleId = vehicle?.id || 'small_van';
  const vehicleConfig = VEHICLE_PRICING[vehicleId] || VEHICLE_PRICING.small_van;

  if (service === 'haul' || service === 'move') {
    // 拉货/搬家：起步价 + 里程费
    startPrice = vehicleConfig.startPrice;
    milePrice = Math.max(0, distance - INCLUDE_KM) * vehicleConfig.perKm;

    // 计算附加服务费用
    extras.forEach(e => {
      const extraId = e.id || e;
      const extraInfo = findExtraInfo(extraId);

      if (extraInfo) {
        switch (extraInfo.type) {
          case 'delivery':
            if (extraId === 'express') {
              // 加急：固定费用
              expressFee = extraInfo.fee;
            } else if (extraId === 'share') {
              // 拼车：里程费打折
              shareDiscount = milePrice * (1 - (extraInfo.discount || 0.8));
            }
            break;
          case 'escort':
            // 随车：免费
            break;
          case 'labor':
            // 搬运费（只有能搬运的车型才能选）
            carryFee += extraInfo.fee;
            break;
          case 'other':
            if (extraId === 'return_trip') {
              // 返程：里程费 × 50%
              otherFee += milePrice * (extraInfo.returnRate || 0.5);
            } else {
              otherFee += extraInfo.fee;
            }
            break;
        }
      }
    });
  } else if (service === 'porter') {
    // 搬运工：按任务计费（暂用起步价）
    startPrice = 50;
  }

  extraTotal = expressFee + carryFee + otherFee;
  const subtotal = startPrice + milePrice + extraTotal;
  const total = Math.max(0, subtotal - shareDiscount);

  return {
    start: startPrice,
    mile: milePrice,
    express: expressFee,
    carry: carryFee,
    other: otherFee,
    shareDiscount: Math.round(shareDiscount * 100) / 100,
    extra: extraTotal,
    total: Math.round(total * 100) / 100,
    vehicleConfig,
    distance,
    includeKm: INCLUDE_KM
  };
}

/**
 * 查找附加服务信息
 */
function findExtraInfo(extraId) {
  // 配送方式
  if (EXTRA_SERVICES.delivery[extraId]) {
    return { ...EXTRA_SERVICES.delivery[extraId], type: 'delivery' };
  }
  // 随车服务
  if (EXTRA_SERVICES.escort[extraId]) {
    return { ...EXTRA_SERVICES.escort[extraId], type: 'escort' };
  }
  // 搬运服务
  if (EXTRA_SERVICES.labor[extraId]) {
    return { ...EXTRA_SERVICES.labor[extraId], type: 'labor' };
  }
  // 其他服务
  if (EXTRA_SERVICES.other[extraId]) {
    return { ...EXTRA_SERVICES.other[extraId], type: 'other' };
  }
  return null;
}

/**
 * 获取车型配置
 */
function getVehicleConfig(vehicleId) {
  return VEHICLE_PRICING[vehicleId] || VEHICLE_PRICING.small_van;
}

/**
 * 获取车型列表（用于页面展示）
 */
function getVehicleList() {
  return Object.entries(VEHICLE_PRICING).map(([id, config]) => ({
    id,
    ...config
  }));
}

/**
 * 获取附加服务列表（按分组）
 */
function getExtraServices() {
  return {
    delivery: Object.entries(EXTRA_SERVICES.delivery).map(([id, config]) => ({
      id,
      ...config,
      type: 'delivery'
    })),
    escort: Object.entries(EXTRA_SERVICES.escort).map(([id, config]) => ({
      id,
      ...config,
      type: 'escort'
    })),
    labor: Object.entries(EXTRA_SERVICES.labor).map(([id, config]) => ({
      id,
      ...config,
      type: 'labor'
    })),
    other: Object.entries(EXTRA_SERVICES.other).map(([id, config]) => ({
      id,
      ...config,
      type: 'other'
    }))
  };
}

/**
 * 根据车型获取可用的附加服务
 */
function getAvailableExtras(vehicleId) {
  const vehicleConfig = VEHICLE_PRICING[vehicleId];
  const canCarry = vehicleConfig?.canCarry || false;

  const extras = {
    delivery: getExtraServices().delivery,
    escort: getExtraServices().escort
  };

  // 只有能搬运的车型才显示搬运服务
  if (canCarry) {
    extras.labor = getExtraServices().labor;
    extras.other = getExtraServices().other;
  } else {
    // 两轮车只能选配送方式和随车
    extras.other = getExtraServices().other.filter(e => e.id === 'return_trip');
  }

  return extras;
}

/**
 * 格式化金额
 */
function formatMoney(amount) {
  return '¥' + ((amount || 0)).toFixed(0);
}

/**
 * 计算距离描述
 */
function formatDistance(km) {
  if (km < 1) {
    return Math.round(km * 1000) + 'm';
  }
  return km.toFixed(1) + 'km';
}

module.exports = {
  calcPrice,
  getVehicleConfig,
  getVehicleList,
  getExtraServices,
  getAvailableExtras,
  formatMoney,
  formatDistance,
  VEHICLE_PRICING,
  EXTRA_SERVICES,
  INCLUDE_KM
};
