/**
 * 司机端状态管理云函数
 * 核心功能：上下线切换、位置更新、今日统计
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

// 响应封装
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

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  console.log('[driver-status] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'goOnline':
        return await goOnline(openid, data);
      case 'goOffline':
        return await goOffline(openid);
      case 'updateLocation':
        return await updateLocation(openid, data);
      case 'getTodayStats':
        return await getTodayStats(openid);
      case 'getDriverStatus':
        return await getDriverStatus(openid);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[driver-status] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 司机上线
 */
async function goOnline(openid, data) {
  const { lat, lng } = data;

  // 获取司机
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 检查认证状态
  if (driver.status !== 'approved') {
    return ErrorModel(403, '您的账号尚未认证通过，无法上线');
  }

  // 状态机：仅 offline/resting 允许上线
  if (!['offline', 'resting'].includes(driver.onlineStatus)) {
    return ErrorModel(400, '当前状态不允许上线');
  }

  // 检查是否有进行中的订单（如果有则不能上线）
  if (driver.currentOrderId) {
    return ErrorModel(400, '您有进行中的订单，无法切换状态');
  }

  const updateData = {
    onlineStatus: 'online',
    onlineStartAt: new Date(),
    updateTime: new Date()
  };

  // 如果传入了位置，更新位置
  if (lat !== undefined && lng !== undefined) {
    updateData.lastLat = lat;
    updateData.lastLng = lng;
  }

  await db.collection('drivers').doc(driver._id).update({ data: updateData });

  // 更新位置表
  if (lat !== undefined && lng !== undefined) {
    await updateDriverLocation(driver._id, lat, lng);
  }

  return SuccessModel({
    onlineStatus: 'online',
    currentOrderId: driver.currentOrderId
  }, '上线成功');
}

/**
 * 司机下线
 */
async function goOffline(openid) {
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 状态机：仅 online/resting 允许下线
  if (!['online', 'resting'].includes(driver.onlineStatus)) {
    return ErrorModel(400, '当前状态不允许下线');
  }

  // 检查是否有进行中的订单（进行中不允许下线）
  if (driver.currentOrderId) {
    return ErrorModel(400, '您有进行中的订单，无法下线');
  }

  // 累计在线时长（当日会话制，简化：跨天不结转）
  if (driver.onlineStartAt) {
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(driver.onlineStartAt).getTime()) / 1000));
    const today = new Date().toISOString().slice(0, 10);
    try {
      // 字段级合并：已存在文档 update 累加，不存在则创建完整结构
      const id = `${driver._id}_${today}`;
      let exists = false;
      try {
        const doc = await db.collection('driver_stats').doc(id).get();
        exists = !!doc.data;
      } catch (e) { exists = false; }
      if (exists) {
        await db.collection('driver_stats').doc(id).update({
          data: { onlineDuration: _.inc(seconds), updateTime: new Date() }
        });
      } else {
        await db.collection('driver_stats').doc(id).set({
          data: {
            driverId: driver._id,
            date: today,
            orderCount: 0,
            income: 0,
            onlineDuration: seconds,
            updateTime: new Date()
          }
        });
      }
    } catch (e) {
      console.error('[goOffline] 累计在线时长失败:', e);
    }
  }

  await db.collection('drivers').doc(driver._id).update({
    data: {
      onlineStatus: 'offline',
      onlineStartAt: null,
      updateTime: new Date()
    }
  });

  // 清除位置共享
  await db.collection('driver_locations').where({ driverId: driver._id }).remove();

  return SuccessModel({
    onlineStatus: 'offline'
  }, '下线成功');
}

/**
 * 更新司机位置
 */
async function updateLocation(openid, data) {
  const { lat, lng, orderId } = data;

  // 经纬度范围校验：防止客户端传入非法坐标
  if (lat === undefined || lng === undefined) {
    return ErrorModel(400, '经纬度不能为空');
  }
  if (typeof lat !== 'number' || typeof lng !== 'number' ||
      lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return ErrorModel(400, '经纬度超出合法范围');
  }

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 更新位置
  await updateDriverLocation(driver._id, lat, lng, orderId);

  // 同时更新司机表的位置
  await db.collection('drivers').doc(driver._id).update({
    data: {
      lastLat: lat,
      lastLng: lng,
      locationUpdateTime: new Date(),
      updateTime: new Date()
    }
  });

  return SuccessModel({ updated: true });
}

/**
 * 更新司机位置表
 */
async function updateDriverLocation(driverId, lat, lng, orderId) {
  // 使用 upsert 模式：以 driverId 作为记录主键，防止并发插入多条
  const locationData = {
    driverId,
    lat,
    lng,
    timestamp: new Date()
  };

  if (orderId) {
    locationData.orderId = orderId;
  }

  // upsert：不存在则插入，存在则更新（原子操作，无并发风险）
  await db.collection('driver_locations').doc(driverId).set({ data: locationData });
}

/**
 * 获取今日统计
 */
async function getTodayStats(openid) {
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  // 按北京时间计算今日 0 点（UTC+8）
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
  const endOfDay = new Date(startOfDay.getTime() + 24 * 3600 * 1000 - 1);

  // 查询今日统计
  const statsResult = await db.collection('driver_stats')
    .where({ driverId: driver._id, date: todayStr })
    .get();

  // 查询今日完成的订单
  const orderResult = await db.collection('orders')
    .where({
      driverId: driver._id,
      status: 'completed',
      completedAt: _.and(_.gte(startOfDay), _.lte(endOfDay))
    })
    .get();

  // 今日总收入
  const todayIncome = orderResult.data.reduce((sum, order) => {
    return sum + (order.income || order.pricing?.total || 0);
  }, 0);

  let stats = {
    date: todayStr,
    orderCount: orderResult.data.length,
    income: todayIncome,
    onlineDuration: 0,  // 由下方累计逻辑填充
    rating: driver.rating || 5.0
  };

  // 合并数据库统计（如果存在）
  if (statsResult.data && statsResult.data.length > 0) {
    const dbStats = statsResult.data[0];
    stats = { ...stats, ...dbStats };
  }

  // 在线时长 = 已累计 + 本次上线至今（含跨午夜简化处理）
  if (driver.onlineStartAt) {
    const sessionSeconds = Math.max(0, Math.floor((Date.now() - new Date(driver.onlineStartAt).getTime()) / 1000));
    stats.onlineDuration = (stats.onlineDuration || 0) + sessionSeconds;
  }

  return SuccessModel(stats);
}

/**
 * 获取司机完整状态（工作台用）
 */
async function getDriverStatus(openid) {
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 获取今日统计
  const todayStats = await getTodayStatsInternal(driver);

  // 如果有当前订单，获取订单信息
  let currentOrder = null;
  if (driver.currentOrderId) {
    const orderResult = await db.collection('orders').doc(driver.currentOrderId).get();
    if (orderResult.data) {
      currentOrder = {
        _id: orderResult.data._id,
        orderNo: orderResult.data.orderNo,
        status: orderResult.data.status,
        statusText: getStatusText(orderResult.data.status),
        fromAddress: orderResult.data.fromAddress,
        toAddress: orderResult.data.toAddress,
        pricing: orderResult.data.pricing,
        serviceType: orderResult.data.serviceType
      };
    }
  }

  return SuccessModel({
    status: driver.status,
    onlineStatus: driver.onlineStatus,
    rating: driver.rating || 5.0,
    name: driver.name,
    phone: driver.phone,
    phoneMask: driver.phone ? driver.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') : '',
    avatar: driver.avatar || '',
    vehiclePlate: driver.vehiclePlate || '',
    vehicleType: driver.vehicleType || '',
    todayStats: todayStats,
    currentOrder: currentOrder
  });
}

/**
 * 内部方法：获取今日统计
 */
async function getTodayStatsInternal(driver) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
  const endOfDay = new Date(startOfDay.getTime() + 24 * 3600 * 1000 - 1);

  const orderResult = await db.collection('orders')
    .where({
      driverId: driver._id,
      status: 'completed',
      completedAt: _.and(_.gte(startOfDay), _.lte(endOfDay))
    })
    .get();

  const todayIncome = orderResult.data.reduce((sum, order) => {
    return sum + (order.income || order.pricing?.total || 0);
  }, 0);

  return {
    date: todayStr,
    orderCount: orderResult.data.length,
    income: todayIncome,
    rating: driver.rating || 5.0
  };
}

/**
 * 获取状态文本
 */
function getStatusText(status) {
  const map = {
    pending: '待支付',
    paid: '已支付',
    matching: '匹配中（待抢）',
    accepted: '已接单',
    arriving: '前往中',
    loading: '装货中',
    transporting: '运输中',
    arrived: '已到达',
    completed: '已完成',
    cancelled: '已取消'
  };
  return map[status] || status;
}
