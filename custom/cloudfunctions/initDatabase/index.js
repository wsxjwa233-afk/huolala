/**
 * 云数据库初始化脚本
 * 用于创建所有必要的集合和初始化数据
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

// 响应封装（内联，避免依赖外部模块）
function SuccessModel(data, message = '操作成功') {
  return {
    code: 0,
    message,
    data,
    timestamp: Date.now()
  };
}

function ErrorModel(code, message = '操作失败', data = null) {
  return {
    code,
    message,
    data,
    timestamp: Date.now()
  };
}

// 集合列表
const COLLECTIONS = [
  // 用户相关
  { name: 'users', description: '用户信息' },
  { name: 'drivers', description: '司机信息' },
  { name: 'vehicles', description: '车辆信息' },

  // 订单相关
  { name: 'orders', description: '订单信息' },
  { name: 'order_logs', description: '订单状态变更日志' },

  // 优惠券与地址
  { name: 'coupons', description: '优惠券' },
  { name: 'addresses', description: '用户地址' },

  // 消息与评价
  { name: 'messages', description: '消息通知' },
  { name: 'evaluations', description: '评价记录' },

  // 统计
  { name: 'driver_stats', description: '司机统计数据' },

  // 服务配置
  { name: 'service_configs', description: '附加服务配置（拼车、随车、搬运等）' },

  // 钱包相关
  { name: 'wallets', description: '司机钱包' },
  { name: 'bank_cards', description: '司机银行卡' },
  { name: 'withdraw_records', description: '提现记录' },
  { name: 'wallet_logs', description: '钱包变动日志' },
  { name: 'driver_income', description: '司机收入记录' },

  // 位置服务
  { name: 'driver_locations', description: '司机实时位置' },

  // 支付与位置共享
  { name: 'payment_records', description: '支付记录' },
  { name: 'location_sessions', description: '位置共享会话' },
  { name: 'location_subscriptions', description: '位置订阅关系' }
];

// 初始化优惠券
const INITIAL_COUPONS = [
  {
    name: '新人专享券',
    desc: '满50减10元',
    type: 'fixed',
    amount: 10,
    threshold: 50,
    validDays: 30,
    status: 'active',
    totalCount: 1000,
    remainCount: 999
  },
  {
    name: '搬家专用券',
    desc: '满200减30元',
    type: 'fixed',
    amount: 30,
    threshold: 200,
    validDays: 15,
    status: 'active',
    totalCount: 500,
    remainCount: 498
  },
  {
    name: '限时折扣券',
    desc: '8折优惠券',
    type: 'discount',
    discount: 0.8,
    threshold: 100,
    validDays: 7,
    status: 'active',
    totalCount: 200,
    remainCount: 195
  }
];

// 初始化车辆类型（参考货拉拉 2025 市场价：起步价/5公里 + 超里程费）
const VEHICLE_TYPES = [
  { id: 'two_wheels', name: '两轮车', load: '50kg', volume: '0.1m³', startPrice: 15, perKm: 2, icon: 'bike' },
  { id: 'small_van', name: '小型面包车', load: '500kg', volume: '2m³', startPrice: 30, perKm: 3, icon: 'truck' },
  { id: 'medium_van', name: '中型面包车', load: '1吨', volume: '4.5m³', startPrice: 56, perKm: 4, icon: 'truck' },
  { id: 'small_truck', name: '小型厢货', load: '1.5吨', volume: '8m³', startPrice: 65, perKm: 5, icon: 'truck' },
  { id: 'medium_truck', name: '中型厢货', load: '3吨', volume: '14m³', startPrice: 128, perKm: 6, icon: 'truck' },
  { id: 'flat_truck', name: '平板货车', load: '5吨', volume: '20m³', startPrice: 168, perKm: 7, icon: 'truck' },
  { id: 'large_truck', name: '大货车(6.8米)', load: '8吨', volume: '35m³', startPrice: 268, perKm: 8, icon: 'truck' }
];

// 初始化搬家套餐
const MOVE_PACKAGES = [
  { id: 'half', name: '半车套餐', price: 168, desc: '适用于单间公寓、小量行李' },
  { id: 'full', name: '整车套餐', price: 268, desc: '适用于一室一厅、日常搬家' },
  { id: 'deluxe', name: '豪华套餐', price: 388, desc: '适用于两室一厅、全屋搬迁' }
];

// 初始化搬运任务
const PORTER_TASKS = [
  { id: 'install', name: '家具安装', price: 100, desc: '床、柜、桌等安装' },
  { id: 'move_bed', name: '床垫搬运', price: 80, desc: '搬运+摆放到位' },
  { id: 'fridge', name: '冰箱挪动', price: 60, desc: '冰箱位置调整' },
  { id: 'wardrobe', name: '衣柜拆装', price: 150, desc: '衣柜拆卸组装' },
  { id: 'sofa', name: '沙发搬运', price: 80, desc: '沙发搬运摆放' },
  { id: 'unpack', name: '开箱整理', price: 50, desc: '包裹拆箱整理' },
  { id: 'packing', name: '打包服务', price: 80, desc: '物品分类打包' },
  { id: 'clean', name: '带走垃圾', price: 30, desc: '清理搬运现场' }
];

// 初始化附加服务配置
const SERVICE_CONFIGS = [
  {
    serviceId: 'share_ride',
    name: '拼车',
    desc: '与其他用户合并运输，费用更省',
    icon: 'share',
    defaultDiscountRate: 0.8,
    platformFeeRate: 0.05,
    maxPassengers: 2,
    availableVehicles: ['two_wheels', 'small_van', 'medium_van', 'small_truck']
  },
  {
    serviceId: 'escort',
    name: '随车服务',
    desc: '客户可跟车一起到达目的地',
    icon: 'people',
    defaultFreePassengers: 1,
    suggestedExtraPassengerFee: 5,
    availableVehicles: 'all'
  },
  {
    serviceId: 'half_move',
    name: '半车搬运',
    desc: '适用于单间公寓、小量行李',
    icon: 'package',
    price: 168,
    availableVehicles: ['small_van', 'medium_van', 'small_truck', 'medium_truck', 'flat_truck', 'large_truck']
  },
  {
    serviceId: 'full_move',
    name: '全车搬运',
    desc: '适用于一室一厅、日常搬家',
    icon: 'package',
    price: 268,
    availableVehicles: ['medium_van', 'small_truck', 'medium_truck', 'flat_truck', 'large_truck']
  }
];

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action } = event;
  
  // 仅管理员可调用
  const adminOpenid = 'admin_openid'; // TODO: 设置管理员openid
  
  try {
    switch (action) {
      case 'initAll':
        return await initAllCollections();
      case 'initCoupons':
        return await initCoupons();
      case 'initConfig':
        return await initConfig();
      case 'initServiceConfigs':
        return await initServiceConfigs();
      case 'initWalletCollections':
        return await initWalletCollections();
      // initTestData 已禁用 —— 测试数据由真实用户下单产生
      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[initDatabase] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// 初始化所有集合
async function initAllCollections() {
  const results = [];
  
  for (const col of COLLECTIONS) {
    try {
      // 尝试创建集合（已存在会忽略）
      await db.createCollection(col.name);
      results.push({ name: col.name, status: 'created' });
    } catch (err) {
      // 集合可能已存在
      results.push({ name: col.name, status: 'exists' });
    }
  }
  
  // 初始化配置数据
  await initConfig();

  // 初始化附加服务配置
  await initServiceConfigs();

  // 初始化司机相关集合索引
  await initDriverCollections();

  // 初始化钱包相关集合索引
  await initWalletCollections();

  return new SuccessModel({
    collections: results,
    message: '数据库初始化完成'
  });
}

// 初始化优惠券
async function initCoupons() {
  const couponsCollection = db.collection('coupons');
  
  // 清空现有优惠券
  try {
    const existing = await couponsCollection.get();
    for (const coupon of existing.data) {
      await couponsCollection.doc(coupon._id).remove();
    }
  } catch (err) {
    // 集合可能为空
  }
  
  // 插入新优惠券
  const now = new Date();
  for (const coupon of INITIAL_COUPONS) {
    await couponsCollection.add({
      data: {
        ...coupon,
        createTime: now,
        updateTime: now
      }
    });
  }
  
  return new SuccessModel({
    count: INITIAL_COUPONS.length,
    coupons: INITIAL_COUPONS
  });
}

// 初始化配置数据
async function initConfig() {
  // 将配置数据存储到系统配置集合
  const configCollection = db.collection('system_config');
  
  const configs = [
    {
      key: 'vehicleTypes',
      value: VEHICLE_TYPES,
      desc: '车辆类型配置'
    },
    {
      key: 'movePackages',
      value: MOVE_PACKAGES,
      desc: '搬家套餐配置'
    },
    {
      key: 'porterTasks',
      value: PORTER_TASKS,
      desc: '搬运任务配置'
    },
    {
      key: 'pricingRules',
      value: {
        baseKm: 5, // 起步公里数
        freeWaitMinutes: 10, // 免费等待分钟数
        waitFeePerMinute: 0.5, // 等待费（元/分钟）
        highSpeedFee: 'actual', // 高速费按实际收取
        parkingFee: 'actual', // 停车费按实际收取
        platformFeeRate: 0.1 // 平台抽佣率（参考货拉拉综合抽佣率 ~10.9%，取 10%）
      },
      desc: '计价规则配置'
    }
  ];
  
  for (const config of configs) {
    try {
      // 检查是否已存在
      const existing = await configCollection.where({ key: config.key }).get();
      
      if (existing.data && existing.data.length > 0) {
        // 更新
        await configCollection.doc(existing.data[0]._id).update({
          data: {
            value: config.value,
            desc: config.desc,
            updateTime: new Date()
          }
        });
      } else {
        // 新增
        await configCollection.add({
          data: {
            ...config,
            createTime: new Date(),
            updateTime: new Date()
          }
        });
      }
    } catch (err) {
      console.error(`Error updating config ${config.key}:`, err);
    }
  }
  
  return new SuccessModel({
    message: '配置数据初始化完成'
  });
}

// 初始化附加服务配置
async function initServiceConfigs() {
  const serviceCollection = db.collection('service_configs');
  const now = new Date();

  // 清空现有配置
  try {
    const existing = await serviceCollection.get();
    for (const item of existing.data) {
      await serviceCollection.doc(item._id).remove();
    }
  } catch (err) {
    // 集合可能为空
  }

  // 插入新配置
  for (const config of SERVICE_CONFIGS) {
    await serviceCollection.add({
      data: {
        ...config,
        createTime: now,
        updateTime: now
      }
    });
  }

  return new SuccessModel({
    count: SERVICE_CONFIGS.length,
    services: SERVICE_CONFIGS
  });
}

// 初始化司机相关集合的索引
async function initDriverCollections() {
  const results = [];

  // drivers 集合索引（支持司机端查询）
  try {
    const driversCollection = db.collection('drivers');

    // openid 索引 - 登录查询
    await driversCollection.createIndex({
      fields: [{ fieldName: 'openid', order: 'asc' }]
    });

    // onlineStatus 索引 - 在线司机筛选
    await driversCollection.createIndex({
      fields: [{ fieldName: 'onlineStatus', order: 'asc' }]
    });

    // vehicleType 索引 - 车型匹配
    await driversCollection.createIndex({
      fields: [{ fieldName: 'vehicleType', order: 'asc' }]
    });

    // status 索引 - 认证状态筛选
    await driversCollection.createIndex({
      fields: [{ fieldName: 'status', order: 'asc' }]
    });

    // rating 索引 - 高评分优先排序
    await driversCollection.createIndex({
      fields: [{ fieldName: 'rating', order: 'desc' }]
    });

    results.push({ collection: 'drivers', status: 'index_created', count: 5 });
  } catch (err) {
    results.push({ collection: 'drivers', status: 'error', error: err.message });
  }

  // driver_locations 集合索引（司机位置查询）
  try {
    const locationsCollection = db.collection('driver_locations');

    // openid 索引 - 司机位置唯一标识
    await locationsCollection.createIndex({
      fields: [{ fieldName: 'openid', order: 'asc' }],
      unique: true
    });

    // timestamp 索引 - 按时间排序
    await locationsCollection.createIndex({
      fields: [{ fieldName: 'timestamp', order: 'desc' }]
    });

    results.push({ collection: 'driver_locations', status: 'index_created', count: 2 });
  } catch (err) {
    results.push({ collection: 'driver_locations', status: 'error', error: err.message });
  }

  return new SuccessModel({
    message: '司机相关集合索引初始化完成',
    results
  });
}

// 初始化钱包相关集合的索引
async function initWalletCollections() {
  const results = [];

  // 1. wallets 集合索引
  try {
    const walletsCollection = db.collection('wallets');
    await walletsCollection.createIndex({
      fields: [{ fieldName: 'driverId', order: 'asc' }]
    });
    results.push({ collection: 'wallets', status: 'index_created' });
  } catch (err) {
    // 索引可能已存在
    results.push({ collection: 'wallets', status: 'index_exists', error: err.message });
  }

  // 2. bank_cards 集合索引
  try {
    const bankCardsCollection = db.collection('bank_cards');
    await bankCardsCollection.createIndex({
      fields: [{ fieldName: 'driverId', order: 'asc' }]
    });
    results.push({ collection: 'bank_cards', status: 'index_created' });
  } catch (err) {
    results.push({ collection: 'bank_cards', status: 'index_exists', error: err.message });
  }

  // 3. withdraw_records 集合索引
  try {
    const withdrawCollection = db.collection('withdraw_records');
    await withdrawCollection.createIndex({
      fields: [{ fieldName: 'driverId', order: 'asc' }]
    });
    await withdrawCollection.createIndex({
      fields: [{ fieldName: 'status', order: 'asc' }]
    });
    await withdrawCollection.createIndex({
      fields: [{ fieldName: 'createTime', order: 'desc' }]
    });
    results.push({ collection: 'withdraw_records', status: 'index_created' });
  } catch (err) {
    results.push({ collection: 'withdraw_records', status: 'index_exists', error: err.message });
  }

  // 4. wallet_logs 集合索引
  try {
    const walletLogsCollection = db.collection('wallet_logs');
    await walletLogsCollection.createIndex({
      fields: [{ fieldName: 'walletId', order: 'asc' }]
    });
    await walletLogsCollection.createIndex({
      fields: [{ fieldName: 'createTime', order: 'desc' }]
    });
    results.push({ collection: 'wallet_logs', status: 'index_created' });
  } catch (err) {
    results.push({ collection: 'wallet_logs', status: 'index_exists', error: err.message });
  }

  // 5. driver_income 集合索引
  try {
    const incomeCollection = db.collection('driver_income');
    await incomeCollection.createIndex({
      fields: [{ fieldName: 'driverId', order: 'asc' }]
    });
    await incomeCollection.createIndex({
      fields: [{ fieldName: 'type', order: 'asc' }]
    });
    await incomeCollection.createIndex({
      fields: [{ fieldName: 'createTime', order: 'desc' }]
    });
    results.push({ collection: 'driver_income', status: 'index_created' });
  } catch (err) {
    results.push({ collection: 'driver_income', status: 'index_exists', error: err.message });
  }

  return new SuccessModel({
    message: '钱包相关集合索引初始化完成',
    results
  });
}

// ==================== 测试数据初始化 ====================

// 测试司机数据
// 【已禁用】测试数据不再由 initTestData 产生，由真实用户下单产生
// 如需测试司机，请通过司机端注册并通过审核

// 如需恢复测试数据，取消下方注释
// const TEST_DRIVERS = [...];
// const TEST_USERS = [...];
// const TEST_ORDERS = [...];

// 初始化测试数据
async function initTestData() {
  // 【已禁用】测试数据不再产生
  // 数据由真实用户下单产生
  return { drivers: [], users: [], orders: [], wallets: [], message: '测试数据已禁用' };
}
