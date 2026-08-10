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
  matching: ['grabOrder'],      // 待抢单状态 → 可抢单
  accepted: ['arrivedOrigin'],  // 已接单 → 到达起点
  arriving: ['loadedCargo'],     // 前往中 → 装货完成
  loading: ['arrivedDest'],      // 装货中 → 到达终点
  transporting: ['completeOrder'] // 运输中 → 完成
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
 * 根据司机位置筛选附近的匹配中订单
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

  // 可选：按车型筛选
  if (vehicleType) {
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

  // 补充用户信息（脱敏手机号）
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
    // 脱敏货主信息
    userPhone: order.fromAddress?.phone
      ? order.fromAddress.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
      : '',
    // 距离计算（前端可传入司机位置计算实际距离）
    estimatedDistance: order.distance || 0
  }));

  return SuccessModel({
    list: orders,
    total: countResult.total,
    page,
    pageSize
  });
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
 * 到达起点打卡
 */
async function arrivedOrigin(openid, data) {
  return await updateDriverOrderStatus(openid, data, 'arriving', '已到达起点');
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
    accepted: 'arriving',
    arriving: 'transporting',
    loading: 'arrived',
    transporting: 'arrived'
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

  const income = order.pricing?.total || 0;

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

  // 幂等 upsert：今日统计
  const today = new Date().toISOString().slice(0, 10);
  await db.collection('driver_stats').doc(`${driver._id}_${today}`).set({
    data: {
      driverId: driver._id,
      date: today,
      orderCount: _.inc(1),
      income: _.inc(income),
      updateTime: new Date()
    }
  });

  return SuccessModel({
    orderId,
    status: 'completed',
    income: income
  }, '订单已完成，收入已到账');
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

  // 补充货主信息（脱敏）
  order.userPhone = order.fromAddress?.phone
    ? order.fromAddress.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
    : '';
  order.userName = order.fromAddress?.name || '';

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
    // 货主信息
    userPhone: order.fromAddress?.phone
      ? order.fromAddress.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')
      : '',
    userName: order.fromAddress?.name || '',
    userPhoneRaw: order.fromAddress?.phone || '',
    // 附加信息
    goods: order.goods,
    remark: order.remark,
    movePkg: order.movePkg,
    extras: order.extras,
    // 状态日志
    statusLogs: order.statusLogs,
    // 收入
    income: order.income,
    // 时间线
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
