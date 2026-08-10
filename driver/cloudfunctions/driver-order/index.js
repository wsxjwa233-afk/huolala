/**
 * 司机端订单云函数
 * 核心功能：货源大厅、抢单、订单执行（接单→到达→装货→完成）
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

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

// 允许司机更新的订单状态流转
const DRIVER_STATUS_FLOW = ['pending', 'paid', 'matching', 'accepted', 'arriving', 'loading', 'transporting', 'arrived', 'completed', 'cancelled'];

// 司机可执行的操作映射
const STATUS_ACTIONS = {
  matching: ['grabOrder'],
  accepted: ['arrivedOrigin'],
  loading: ['loadedCargo'],
  transporting: ['arrivedDest'],
  arrived: ['completeOrder']
};

// 状态 → 执行步骤索引（与前端 orderExecute 页 steps 对齐）
const STATUS_EXEC_STEP = {
  accepted: 0,
  loading: 1,
  transporting: 2,
  arrived: 3,
  completed: 4
};

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  console.log('[driver-order] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'getAvailableOrders':
        return await getAvailableOrders(openid, data);
      case 'grabOrder':
        return await grabOrder(openid, data);
      case 'acceptOrder':
        return await acceptOrder(openid, data);
      case 'arrivedOrigin':
        return await arrivedOrigin(openid, data);
      case 'loadedCargo':
        return await loadedCargo(openid, data);
      case 'arrivedDest':
        return await arrivedDest(openid, data);
      case 'completeOrder':
        return await completeOrder(openid, data);
      case 'cancelOrder':
        return await cancelOrder(openid, data);
      case 'getCurrentOrder':
        return await getCurrentOrder(openid);
      case 'getOrderHistory':
        return await getOrderHistory(openid, data);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[driver-order] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 获取可抢订单列表（货源大厅）
 * 车型匹配规则：按司机已设置的车型过滤；车型无效/未设置时展示全部货源
 * （演示模式：未实现按司机位置的距离过滤）
 */
async function getAvailableOrders(openid, data) {
  const { page = 1, pageSize = 10, serviceType, vehicleType, radius = 50000 } = data;

  // 先获取司机信息（用于位置匹配）
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const skip = (page - 1) * pageSize;

  // 查询匹配中的订单
  const query = { status: 'matching' };

  // 可选：按服务类型筛选
  if (serviceType) {
    query.serviceType = serviceType;
  }

  // 车型匹配规则（优先按司机已设置的车型过滤，保证货源与司机车辆一致）
  // - 司机已设置车型：只展示该车型的货源
  // - 司机未设置车型 / 车型已失效（如车型配置下线）：展示全部货源
  const validVehicleType = await isVehicleTypeValid(driver.vehicleType);
  if (validVehicleType) {
    query.vehicleType = driver.vehicleType;
  } else if (vehicleType) {
    query.vehicleType = vehicleType;
  }

  const [listResult, countResult] = await Promise.all([
    db.collection('orders')
      .where(query)
      .orderBy('bookTime', 'asc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('orders').where(query).count()
  ]);

  // 球面距离计算（Haversine，返回公里）
  function haversineKm(lat1, lng1, lat2, lng2) {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }

  // 球面距离计算（Haversine，返回公里）
  function haversineKm(lat1, lng1, lat2, lng2) {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }

  // 补充用户信息（脱敏手机号）+ 计算司机到装货点的距离
  const orders = listResult.data.map(order => ({
    _id: order._id,
    orderNo: order.orderNo,
    serviceType: order.serviceType,
    vehicleType: order.vehicleType,
    vehicleName: order.vehicleName,
    fromAddress: order.fromAddress,
    toAddress: order.toAddress,
    distance: order.distance,
    pricing: order.pricing,
    bookTime: order.bookTime,
    isImmediate: order.isImmediate,
    goods: order.goods,
    remark: order.remark,
    createTime: order.createTime,
    // 脱敏货主信息（订单已存 userPhone 真实号码；大厅列表用脱敏版）
    userPhone: order.userPhone
      ? order.userPhone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
      : '',
    userName: order.userName || '',
    userOpenid: order.openid || '',
    // 距离计算（前端可传入司机位置计算实际距离）
    estimatedDistance: order.distance || 0,
    // 司机到装货点的真实距离（无司机位置时为 null，前端用订单里程兜底）
    driverDistanceKm: haversineKm(
      driver.lastLat, driver.lastLng,
      order.fromAddress && order.fromAddress.lat, order.fromAddress && order.fromAddress.lng
    ),
    // 司机预估到手（运费 × 90%，平台抽佣后）
    driverIncome: Math.round((order.pricing?.total || 0) * 0.9 * 100) / 100
  }));

  // 按"距离装货点"升序（近的优先），无司机位置时保持原序
  const sorted = orders.sort((a, b) => {
    if (a.driverDistanceKm === null && b.driverDistanceKm === null) return 0;
    if (a.driverDistanceKm === null) return 1;
    if (b.driverDistanceKm === null) return -1;
    return a.driverDistanceKm - b.driverDistanceKm;
  });

  return SuccessModel({
    list: sorted,
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 校验车型是否在系统配置中有效（防车型下线后司机被过滤成空列表）
 * 带 10 分钟内存缓存，避免每次查询都读配置
 */
let validVehicleTypesCache = null;
let validVehicleTypesCacheTime = 0;

async function isVehicleTypeValid(vehicleType) {
  if (!vehicleType) return false;

  const now = Date.now();
  if (validVehicleTypesCache && now - validVehicleTypesCacheTime < 10 * 60 * 1000) {
    return validVehicleTypesCache.includes(vehicleType);
  }

  try {
    const configResult = await db.collection('system_config')
      .where({ key: 'vehicleTypes' })
      .get();
    const types = (configResult.data && configResult.data[0] && configResult.data[0].value) || [];
    validVehicleTypesCache = types.map(t => t.id);
    validVehicleTypesCacheTime = now;
    return validVehicleTypesCache.includes(vehicleType);
  } catch (err) {
    console.error('[isVehicleTypeValid] 读取车型配置失败:', err);
    return true; // 配置读取失败时不过滤（保守兜底）
  }
}

/**
 * 抢单（原子操作，防超抢）
 * 使用事务确保并发安全
 */
async function grabOrder(openid, data) {
  const { orderId } = data;
  if (!orderId) return ErrorModel(400, '订单ID不能为空');

  // 获取司机信息
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 检查司机是否已有进行中的订单
  if (driver.currentOrderId) {
    return ErrorModel(400, '您有进行中的订单，请先完成当前订单');
  }

  // 检查司机认证状态
  if (driver.status !== 'approved') {
    return ErrorModel(403, '您的账号尚未认证通过，无法抢单');
  }

  // 使用事务抢单
  try {
    const transaction = await db.startTransaction();

    // 1. 查询订单（加锁）
    const orderDoc = await transaction.collection('orders').doc(orderId).get();

    if (!orderDoc.data) {
      await transaction.rollback();
      return ErrorModel(404, '订单不存在');
    }

    const order = orderDoc.data;

    // 2. 校验订单状态
    if (order.status !== 'matching') {
      await transaction.rollback();
      return ErrorModel(400, '此订单已被抢或已取消');
    }

    if (order.driverId) {
      await transaction.rollback();
      return ErrorModel(400, '此订单已被其他司机抢单');
    }

    // 车型匹配校验：司机已设置车型时，禁止抢车型不符的订单
    if (driver.vehicleType && order.vehicleType && driver.vehicleType !== order.vehicleType) {
      await transaction.rollback();
      return ErrorModel(403, `车型不匹配：该订单需 ${order.vehicleName || order.vehicleType} 车型`);
    }

    // 3. 更新订单：绑定司机
    await transaction.collection('orders').doc(orderId).update({
      data: {
        status: 'accepted',
        driverId: driver._id,
        driverName: driver.name,
        driverPhone: driver.phone,
        vehiclePlate: driver.vehiclePlate,
        vehicleType: driver.vehicleType,
        acceptedAt: new Date(),
        updateTime: new Date(),
        statusLogs: _.push([{
          status: 'accepted',
          time: new Date(),
          remark: `司机 ${driver.name} 已接单`
        }])
      }
    });

    // 4. 更新司机：绑定当前订单
    await transaction.collection('drivers').doc(driver._id).update({
      data: {
        currentOrderId: orderId,
        updateTime: new Date()
      }
    });

    await transaction.commit();

    // 异步通知用户司机已接单
    cloud.callFunction({
      name: 'message',
      data: {
        action: 'pushOrderMessage',
        data: {
          openid: order.openid,
          orderId: orderId,
          orderNo: order.orderNo,
          type: 'driver_assigned',
          title: '司机已接单',
          content: `司机${driver.name}已接单，预计${driver.vehiclePlate || ''}到达装货地点`,
          status: 'accepted'
        }
      }
    }).catch(() => {});

    return SuccessModel({
      orderId: orderId,
      orderNo: order.orderNo,
      fromAddress: order.fromAddress,
      toAddress: order.toAddress,
      pricing: order.pricing,
      serviceType: order.serviceType
    }, '抢单成功');

  } catch (err) {
    console.error('[grabOrder] 事务失败:', err);
    return ErrorModel(500, '抢单失败，请重试');
  }
}

/**
 * 接单确认（带事务，防止并发覆盖）
 */
async function acceptOrder(openid, data) {
  const { orderId } = data;
  if (!orderId) return ErrorModel(400, '订单ID不能为空');

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 使用事务防并发
  try {
    const transaction = await db.startTransaction();

    const orderDoc = await transaction.collection('orders').doc(orderId).get();
    if (!orderDoc.data) {
      await transaction.rollback();
      return ErrorModel(404, '订单不存在');
    }
    const order = orderDoc.data;

    // 校验：必须是 matching 状态且无司机
    if (order.status !== 'matching') {
      await transaction.rollback();
      return ErrorModel(400, '此订单已不可接单');
    }
    if (order.driverId && order.driverId !== driver._id) {
      await transaction.rollback();
      return ErrorModel(403, '此订单已被其他司机接单');
    }

    await transaction.collection('orders').doc(orderId).update({
      data: {
        status: 'accepted',
        driverId: driver._id,
        driverName: driver.name,
        driverPhone: driver.phone,
        acceptedAt: new Date(),
        updateTime: new Date()
      }
    });

    await transaction.collection('drivers').doc(driver._id).update({
      data: { currentOrderId: orderId, updateTime: new Date() }
    });

    await transaction.commit();
    return SuccessModel({ orderId }, '接单成功');
  } catch (err) {
    console.error('[acceptOrder] 事务失败:', err);
    return ErrorModel(500, '接单失败，请重试');
  }
}

/**
 * 到达起点打卡（置为 loading 装货中）
 */
async function arrivedOrigin(openid, data) {
  return await updateDriverOrderStatus(openid, data, 'loading', '已到达装货点，开始装货');
}

/**
 * 装货完成
 */
async function loadedCargo(openid, data) {
  return await updateDriverOrderStatus(openid, data, 'transporting', '装货完成，开始运输');
}

/**
 * 到达终点
 */
async function arrivedDest(openid, data) {
  return await updateDriverOrderStatus(openid, data, 'arrived', '已到达终点');
}

/**
 * 司机更新订单状态（通用方法）
 */
async function updateDriverOrderStatus(openid, data, newStatus, remark) {
  const { orderId } = data;
  if (!orderId) return ErrorModel(400, '订单ID不能为空');

  // 获取司机
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 获取订单
  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }
  const order = orderResult.data;

  // 权限校验
  if (order.driverId !== driver._id) {
    return ErrorModel(403, '您不是此订单的承运司机');
  }

  // 状态校验（简单校验，不做严格的状态机）
  const validNextStatuses = {
    accepted: 'loading',
    loading: 'transporting',
    transporting: 'arrived',
    arrived: 'completed'
  };

  if (validNextStatuses[order.status] !== newStatus) {
    return ErrorModel(400, `当前状态(${order.status})不允许执行此操作`);
  }

  // 更新订单
  const updateData = {
    status: newStatus,
    updateTime: new Date(),
    statusLogs: _.push([{
      status: newStatus,
      time: new Date(),
      remark: remark || ''
    }])
  };

  // 如果是到达终点，补充到达时间
  if (newStatus === 'arrived') {
    updateData.arrivedAt = new Date();
  }

  await db.collection('orders').doc(orderId).update({ data: updateData });

  // 异步通知用户订单状态变更
  const msgTypes = {
    loading: { type: 'driver_arrived', title: '司机已到达', content: `司机${driver.name}已到达装货地点，开始装货` },
    transporting: { type: 'order_shipping', title: '运输中', content: '货物已装车，正在运往目的地' },
    arrived: { type: 'order_completed', title: '已到达目的地', content: '您的货物已到达目的地' },
    completed: { type: 'order_completed', title: '订单已完成', content: '订单已完成，感谢使用货拉拉' }
  };
  const msg = msgTypes[newStatus];
  if (msg) {
    cloud.callFunction({
      name: 'message',
      data: {
        action: 'pushOrderMessage',
        data: {
          openid: order.openid,
          orderId: orderId,
          orderNo: order.orderNo,
          status: newStatus,
          ...msg
        }
      }
    }).catch(() => {});
  }

  return SuccessModel({
    orderId,
    status: newStatus,
    statusText: getStatusText(newStatus)
  }, remark || '状态更新成功');
}

/**
 * 完成订单（幂等：已完成则直接返回）
 */
async function completeOrder(openid, data) {
  const { orderId } = data;
  if (!orderId) return ErrorModel(400, '订单ID不能为空');

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }
  const order = orderResult.data;

  // 幂等：已完成则直接返回
  if (order.status === 'completed') {
    return SuccessModel({ orderId, status: 'completed', alreadyCompleted: true }, '订单已完成');
  }

  // 权限校验
  if (order.driverId !== driver._id) {
    return ErrorModel(403, '您不是此订单的承运司机');
  }

  // 状态校验
  if (!['transporting', 'arrived'].includes(order.status)) {
    return ErrorModel(400, `当前状态(${order.status})无法完成订单`);
  }

  // 司机到手收入 = 运费 × (1 - 平台抽佣率)
  // 参考货拉拉综合抽佣率 ~10.9%（单笔封顶 100 元），演示取 10%
  let platformFeeRate = 0.1;
  try {
    const ruleRes = await db.collection('system_config').where({ key: 'pricingRules' }).get();
    const rules = (ruleRes.data && ruleRes.data[0] && ruleRes.data[0].value) || {};
    platformFeeRate = Number(rules.platformFeeRate) || 0.1;
  } catch (e) {
    console.error('[completeOrder] 读取抽佣配置失败，使用默认 10%:', e);
  }
  const grossIncome = order.pricing?.total || 0;
  const platformFee = Math.round(grossIncome * platformFeeRate * 100) / 100;
  const income = Math.round((grossIncome - platformFee) * 100) / 100;

  // 幂等写入订单状态
  await db.collection('orders').doc(orderId).update({
    data: {
      status: 'completed',
      completedAt: new Date(),
      updateTime: new Date(),
      income,
      statusLogs: _.push([{
        status: 'completed',
        time: new Date(),
        remark: `订单完成，收入 ¥${income}`
      }])
    }
  });

  await db.collection('drivers').doc(driver._id).update({
    data: { currentOrderId: null, updateTime: new Date() }
  });

  // 幂等：检查是否已有收入记录，避免重复写入
  const existingIncome = await db.collection('driver_income')
    .where({ orderId, type: 'order' })
    .get();
  if (!existingIncome.data || existingIncome.data.length === 0) {
    await db.collection('driver_income').add({
      data: {
        driverId: driver._id,
        orderId,
        orderNo: order.orderNo,
        amount: income,
        type: 'order',
        remark: '订单完成收入',
        createTime: new Date()
      }
    });
  }

  // 幂等 upsert：今日统计（字段级合并，避免 .set 覆盖丢失其他字段）
  const today = new Date().toISOString().slice(0, 10);
  await upsertDriverStats(driver._id, today, {
    orderCount: 1,
    income
  }, {
    orderCount: _.inc(1),
    income: _.inc(income)
  });

  return SuccessModel({
    orderId,
    status: 'completed',
    income: income
  }, '订单已完成，收入已到账');
}

/**
 * 今日统计 upsert：已存在 → update（字段级 inc）；不存在 → set 完整结构
 * 解决 .set() 整文档覆盖导致 orderCount/income/onlineDuration 互相清空的问题
 */
async function upsertDriverStats(driverId, date, absoluteFields, incFields) {
  const id = `${driverId}_${date}`;
  let exists = false;
  try {
    const doc = await db.collection('driver_stats').doc(id).get();
    exists = !!doc.data;
  } catch (e) {
    exists = false;
  }

  if (exists) {
    await db.collection('driver_stats').doc(id).update({
      data: { ...incFields, updateTime: new Date() }
    });
  } else {
    await db.collection('driver_stats').doc(id).set({
      data: {
        driverId,
        date,
        orderCount: 0,
        income: 0,
        onlineDuration: 0,
        ...absoluteFields,
        updateTime: new Date()
      }
    });
  }
}

/**
 * 司机取消订单（仅限已接单但未出发装货，即 accepted 状态）
 */
async function cancelOrder(openid, data) {
  const { orderId, reason } = data;
  if (!orderId) return ErrorModel(400, '订单ID不能为空');

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }
  const order = orderResult.data;

  // 权限校验
  if (order.driverId !== driver._id) {
    return ErrorModel(403, '您不是此订单的承运司机');
  }

  // 状态校验：仅 accepted（已接单未出发）可取消
  if (order.status !== 'accepted') {
    return ErrorModel(400, `当前状态(${order.status})无法取消订单`);
  }

  // 司机取消接单 → 订单重新发布回货源大厅（matching），而非取消
  // 解绑司机信息，订单可被其他司机再次抢单
  await db.collection('orders').doc(orderId).update({
    data: {
      status: 'matching',
      driverId: null,
      driverName: null,
      driverPhone: null,
      vehiclePlate: null,
      vehicleType: null,
      acceptedAt: null,
      updateTime: new Date(),
      statusLogs: _.push([{
        status: 'matching',
        time: new Date(),
        remark: `司机 ${driver.name} 取消接单，订单重新匹配中`
      }])
    }
  });

  // 清空司机当前订单
  await db.collection('drivers').doc(driver._id).update({
    data: { currentOrderId: null, updateTime: new Date() }
  });

  // 通知用户：司机已取消，正在重新匹配
  cloud.callFunction({
    name: 'message',
    data: {
      action: 'pushOrderMessage',
      data: {
        openid: order.openid,
        orderId: orderId,
        orderNo: order.orderNo,
        type: 'driver_cancelled',
        title: '司机已取消接单',
        content: `很抱歉，司机${driver.name}取消了订单，正在为您重新匹配司机`,
        status: 'matching'
      }
    }
  }).catch(() => {});

  return SuccessModel({
    orderId,
    status: 'matching'
  }, '已取消接单，订单重新匹配中');
}

/**
 * 获取当前执行中的订单
 */
async function getCurrentOrder(openid) {
  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  if (!driver.currentOrderId) {
    return SuccessModel({ order: null }, '当前没有进行中的订单');
  }

  const orderResult = await db.collection('orders').doc(driver.currentOrderId).get();
  if (!orderResult.data) {
    return SuccessModel({ order: null }, '当前没有进行中的订单');
  }

  const order = orderResult.data;

  // 校验是否为该司机订单
  if (order.driverId !== driver._id) {
    return SuccessModel({ order: null }, '当前没有进行中的订单');
  }

  // 补充货主信息（已接单司机需要真实号码联系货主）
  order.userPhone = order.userPhone || (order.fromAddress?.phone || '');

  // 货主姓名：优先订单存的名字，否则查用户表，最后兜底"货主"
  if (order.userName && order.userName !== order.fromAddress?.name) {
    order.userName = order.userName;
  } else {
    order.userName = '货主';
    if (order.openid) {
      try {
        const userRes = await db.collection('users').where({ openid: order.openid }).limit(1).get();
        if (userRes.data && userRes.data[0] && userRes.data[0].nickname) {
          order.userName = userRes.data[0].nickname;
        }
      } catch (e) {
        console.error('[getCurrentOrder] 查询货主姓名失败:', e);
      }
    }
  }

  return SuccessModel({
    order: formatOrderDetail(order)
  });
}

/**
 * 获取订单历史
 */
async function getOrderHistory(openid, data) {
  const { page = 1, pageSize = 10, status } = data;

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const skip = (page - 1) * pageSize;
  const query = {
    driverId: driver._id,
    status: status ? status : _.neq('matching')
  };

  const [listResult, countResult] = await Promise.all([
    db.collection('orders')
      .where(query)
      .orderBy('updateTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('orders').where(query).count()
  ]);

  const orders = listResult.data.map(order => formatOrderSummary(order));

  return SuccessModel({
    list: orders,
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 格式化订单摘要
 */
function formatOrderSummary(order) {
  return {
    _id: order._id,
    orderNo: order.orderNo,
    serviceType: order.serviceType,
    vehicleName: order.vehicleName,
    fromAddress: order.fromAddress,
    toAddress: order.toAddress,
    distance: order.distance,
    pricing: order.pricing,
    status: order.status,
    statusText: getStatusText(order.status),
    bookTime: order.bookTime,
    completedAt: order.completedAt,
    createTime: order.createTime
  };
}

/**
 * 格式化订单详情（司机视角）
 */
function formatOrderDetail(order) {
  return {
    ...formatOrderSummary(order),
    // 货主信息（已接单司机可获取真实号码）
    userPhone: order.userPhone
      ? order.userPhone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
      : '',
    userName: order.userName || order.fromAddress?.name || '',
    userOpenid: order.openid || '',
    userPhoneRaw: order.userPhone || order.fromAddress?.phone || '',
    // 订单信息
    goods: order.goods,
    remark: order.remark,
    movePkg: order.movePkg,
    extras: order.extras,
    // 状态日志
    statusLogs: order.statusLogs,
    // 执行步骤（服务端为准，前端据此恢复步骤条，避免刷新后重置）
    execStep: STATUS_EXEC_STEP[order.status] !== undefined ? STATUS_EXEC_STEP[order.status] : 0,
    // 收入
    income: order.income,
    // 时间点
    acceptedAt: order.acceptedAt,
    arrivedAt: order.arrivedAt,
    completedAt: order.completedAt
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
