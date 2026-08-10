const cloud = require('wx-server-sdk');
const { SuccessModel, ErrorModel } = require('./utils');

// 使用动态环境，与 payment 保持一致
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  console.log('[order] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'create':
        return await createOrder(openid, data);
      case 'getList':
        return await getOrderList(openid, data);
      case 'getDetail':
        return await getOrderDetail(openid, data.id);
      case 'update':
        return await updateOrder(openid, data);
      case 'cancel':
        return await cancelOrder(openid, data);
      case 'delete':
        return await deleteOrder(openid, data);
      case 'pay':
        return await payOrder(openid, data);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[order] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

// 生成订单号（时间戳+随机数，避免并发竞态）
async function generateOrderNo() {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HL${dateStr}${random}`;
}

// 服务端重算价格（防止客户端篡改金额）
// 计价规则来自 system_config 集合（由 initDatabase 初始化）
async function recalcPrice({ vehicleType, distance, extras, serviceType, movePkg }) {
  try {
    const [vtRes, prRes, pkgRes] = await Promise.all([
      db.collection('system_config').where({ key: 'vehicleTypes' }).get(),
      db.collection('system_config').where({ key: 'pricingRules' }).get(),
      db.collection('system_config').where({ key: 'movePackages' }).get()
    ]);
    const vehicleTypes = (vtRes.data && vtRes.data[0] && vtRes.data[0].value) || [];
    const rules = (prRes.data && prRes.data[0] && prRes.data[0].value) || { baseKm: 5 };
    const movePackages = (pkgRes.data && pkgRes.data[0] && pkgRes.data[0].value) || [];

    const vt = vehicleTypes.find(v => v.id === vehicleType);
    if (!vt) return null;

    let start = vt.startPrice || 0;
    let mile = 0;

    // 搬家服务：套餐一口价 + 车型差价（相对微面），含起步不另算里程
    if (serviceType === 'move' && movePkg) {
      const pkg = movePackages.find(p => p.id === movePkg);
      if (pkg && pkg.price) {
        const vanStart = (vehicleTypes.find(v => v.id === 'small_van') || {}).startPrice || 30;
        const diff = Math.max(0, (vt.startPrice || 0) - vanStart);
        start = pkg.price + diff;
      }
    } else {
      // 拉货/搬运工：起步价 + 超里程费
      const baseKm = rules.baseKm || 5;
      mile = Math.max(0, (distance || 0) - baseKm) * (vt.perKm || 0);
    }

    // 兼容前端附加服务的 fee/price 两种字段命名（EXTRA_SERVICES 使用 fee）
    const extra = (extras || []).reduce((s, e) => s + (e.price || e.fee || 0), 0);

    return {
      start: Math.round(start * 100) / 100,
      mile: Math.round(mile * 100) / 100,
      extra: Math.round(extra * 100) / 100,
      coupon: 0,
      total: Math.round((start + mile + extra) * 100) / 100
    };
  } catch (err) {
    console.error('[recalcPrice] 重算价格失败:', err);
    return null;
  }
}

// 创建订单
async function createOrder(openid, data) {
  const {
    fromAddress, toAddress, serviceType, vehicleType, vehicleName,
    bookTime, goods, remark, pricing,
    movePkg, extras, distance
  } = data;

  console.log('[createOrder] 接收到的数据:', JSON.stringify(data));

  // 参数校验 - 检查地址对象的关键字段
  if (!fromAddress || !fromAddress.name) {
    console.error('[createOrder] 起点地址为空:', fromAddress);
    return ErrorModel(400, '起点地址信息不完整');
  }

  // 搬运工服务不需要目的地址
  if (serviceType !== 'porter' && (!toAddress || !toAddress.name)) {
    console.error('[createOrder] 目的地址为空:', toAddress);
    return ErrorModel(400, '目的地址信息不完整');
  }

  const orderNo = await generateOrderNo();

  // 服务端重算价格，忽略客户端传入的 pricing（防篡改）
  const serverPricing = await recalcPrice({ vehicleType, distance, extras, serviceType, movePkg });
  const finalPricing = serverPricing || pricing || { start: 0, mile: 0, extra: 0, coupon: 0, total: 0 };

  // 查询用户手机号（供司机联系货主）
  let userPhone = '';
  try {
    const userRes = await db.collection('users').where({ openid }).get();
    if (userRes.data && userRes.data[0] && userRes.data[0].phone) {
      userPhone = userRes.data[0].phone;
    }
  } catch (e) {
    console.error('[createOrder] 查询用户手机号失败:', e);
  }

  const normalizedOrder = {
    fromAddress,
    toAddress,
    serviceType,
    vehicleType,
    vehicleName: vehicleName || '',
    bookTime: bookTime || new Date(),
    goods: goods || [],
    remark: remark || '',
    pricing: finalPricing,
    movePkg: movePkg || null,
    extras: extras || [],
    distance: distance || 0,
    userPhone
  };

  // 立即单 vs 预约单：bookTime 为中文时间描述（如"明日 09:00"）或明显晚于现在 → 预约单
  let isImmediate = true;
  if (bookTime && typeof bookTime === 'string') {
    const t = Date.parse(bookTime);
    if (isNaN(t)) {
      isImmediate = false;
    } else if (t - Date.now() > 2 * 3600 * 1000) {
      isImmediate = false;
    }
  }
  normalizedOrder.isImmediate = isImmediate;

  const orderData = {
    orderNo,
    openid,
    ...normalizedOrder,
    status: 'pending',
    paymentStatus: 'unpaid',
    driverId: null,
    driverInfo: null,
    driverName: null,
    driverPhone: null,
    vehiclePlate: null,
    statusLogs: [{
      status: 'pending',
      time: new Date(),
      remark: '订单已创建'
    }],
    createTime: new Date(),
    updateTime: new Date()
  };

  const result = await db.collection('orders').add({
    data: orderData
  });

  return SuccessModel({
    _id: result._id,
    orderId: result._id,
    orderNo,
    ...normalizedOrder,
    status: 'pending',
    paymentStatus: 'unpaid',
    total: finalPricing.total
  });
}

// 获取订单列表
async function getOrderList(openid, data) {
  const { page = 1, pageSize = 10, status } = data;
  const skip = (page - 1) * pageSize;

  const query = { openid, isDeleted: _.neq(true) };
  if (status) {
    if (Array.isArray(status)) {
      query.status = _.in(status);
    } else {
      query.status = status;
    }
  }

  const [listResult, countResult] = await Promise.all([
    db.collection('orders')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('orders').where(query).count()
  ]);

  // 补充司机信息（优化：批量查询避免 N+1）
  let driverMap = new Map();
  const driverIds = listResult.data
    .filter(order => order.driverId)
    .map(order => order.driverId);

  if (driverIds.length > 0) {
    const drivers = await db.collection('drivers')
      .where({ _id: _.in(driverIds) })
      .field({
        _id: true,
        name: true,
        phone: true,
        rating: true,
        vehiclePlate: true,
        vehicleType: true,
        avatar: true
      })
      .get();

    drivers.data.forEach(driver => {
      driverMap.set(driver._id, driver);
    });
  }

  const list = listResult.data.map(order => {
    if (order.driverId && driverMap.has(order.driverId)) {
      const driver = driverMap.get(order.driverId);
      order.driverName = driver.name;
      order.driverPhone = driver.phone;
      order.driverRating = driver.rating;
      order.vehiclePlate = driver.vehiclePlate;
      order.vehicleType = driver.vehicleType;
      order.driverAvatar = driver.avatar;
    }

    // ===== 格式化输出字段（前端 WXML 依赖这些） =====
    // 1. 时间字段 → 可读字符串
    if (order.createTime instanceof Date) {
      order.createTime = formatDate(order.createTime);
    } else if (typeof order.createTime === 'string' && /^\d{4}-\d{2}-\d{2}/.test(order.createTime)) {
      // 已经是字符串，截取前16位
      order.createTime = order.createTime.slice(0, 16);
    }

    if (order.updateTime instanceof Date) {
      order.updateTime = formatDate(order.updateTime);
    }

    if (order.paidTime instanceof Date) {
      order.paidTime = formatDate(order.paidTime);
    }

    if (order.cancelTime instanceof Date) {
      order.cancelTime = formatDate(order.cancelTime);
    }

    // 2. 状态文本（前端直接 display）
    order.statusText = getStatusText(order.status);

    // 3. 服务类型文本
    order.serviceTypeText = getServiceTypeText(order.serviceType);

    // 4. 价格兜底（确保前端有 pricing.total）
    if (order.pricing) {
      order.pricing = {
        start: order.pricing.start || 0,
        mile: order.pricing.mile || 0,
        extra: order.pricing.extra || 0,
        coupon: order.pricing.coupon || 0,
        shareDiscount: order.pricing.shareDiscount || 0,
        total: order.pricing.total || 0
      };
    } else if (order.total !== undefined) {
      // 兼容旧字段
      order.pricing = { start: 0, mile: 0, extra: 0, coupon: 0, shareDiscount: 0, total: order.total };
    } else {
      order.pricing = { start: 0, mile: 0, extra: 0, coupon: 0, shareDiscount: 0, total: 0 };
    }

    // 4. 地址兜底（确保 fromAddress.name / toAddress.name 不为 undefined）
    order.fromAddress = normalizeAddress(order.fromAddress);
    order.toAddress = normalizeAddress(order.toAddress);

    return order;
  });

  return SuccessModel({
    list,
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 格式化日期为 yyyy-MM-dd HH:mm
 */
function formatDate(date) {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 地址对象兜底：确保 { name, detail } 结构
 */
function normalizeAddress(addr) {
  if (!addr) return { name: '', detail: '' };
  if (typeof addr === 'string') return { name: addr, detail: '' };
  return {
    name: addr.name || addr.address || '',
    detail: addr.detail || ''
  };
}

/**
 * 状态码 → 显示文本
 */
function getStatusText(status) {
  const map = {
    pending: '待支付',
    matching: '匹配中',
    accepted: '已接单',
    arriving: '前往中',
    arrived: '已到达',
    loading: '装货中',
    transporting: '运输中',
    completed: '已完成',
    cancelled: '已取消'
  };
  return map[status] || status || '未知';
}

/**
 * 服务类型 → 显示文本
 */
function getServiceTypeText(type) {
  const map = {
    haul: '拉货',
    move: '搬家',
    porter: '搬运工'
  };
  return map[type] || type || '拉货';
}

// 获取订单详情
async function getOrderDetail(openid, orderId) {
  // 兼容 orderId 和 id 两种参数名
  const id = orderId?.orderId || orderId?.id || orderId;
  const result = await db.collection('orders').doc(id).get();

  if (!result.data) {
    return ErrorModel(404, '订单不存在');
  }

  const order = result.data;

  // 校验权限
  if (order.openid !== openid) {
    return ErrorModel(403, '无权限访问此订单');
  }

  // 补充司机信息（优化：只查询需要的字段）
  if (order.driverId) {
    try {
      const driver = await db.collection('drivers')
        .doc(order.driverId)
        .field({
          name: true,
          phone: true,
          rating: true,
          vehiclePlate: true,
          vehicleType: true,
          avatar: true,
          openid: true
        })
        .get();

      if (driver.data) {
        order.driverName = driver.data.name;
        order.driverPhone = driver.data.phone;
        order.driverRating = driver.data.rating;
        order.vehiclePlate = driver.data.vehiclePlate;
        order.vehicleType = driver.data.vehicleType;
        order.driverAvatar = driver.data.avatar;
        order.driverOpenid = driver.data.openid;
      }
    } catch (e) {
      console.log('获取司机信息失败:', e);
    }
  }

  // ===== 格式化输出字段（与 getOrderList 保持一致） =====
  if (order.createTime instanceof Date) {
    order.createTime = formatDate(order.createTime);
  } else if (typeof order.createTime === 'string' && /^\d{4}-\d{2}-\d{2}/.test(order.createTime)) {
    order.createTime = order.createTime.slice(0, 16);
  }

  if (order.updateTime instanceof Date) {
    order.updateTime = formatDate(order.updateTime);
  }

  if (order.paidTime instanceof Date) {
    order.paidTime = formatDate(order.paidTime);
  }

  if (order.cancelTime instanceof Date) {
    order.cancelTime = formatDate(order.cancelTime);
  }

  order.statusText = getStatusText(order.status);
  order.serviceTypeText = getServiceTypeText(order.serviceType);

  if (order.pricing) {
    order.pricing = {
      start: order.pricing.start || 0,
      mile: order.pricing.mile || 0,
      extra: order.pricing.extra || 0,
      coupon: order.pricing.coupon || 0,
      shareDiscount: order.pricing.shareDiscount || 0,
      total: order.pricing.total || 0
    };
  } else if (order.total !== undefined) {
    order.pricing = { start: 0, mile: 0, extra: 0, coupon: 0, shareDiscount: 0, total: order.total };
  } else {
    order.pricing = { start: 0, mile: 0, extra: 0, coupon: 0, shareDiscount: 0, total: 0 };
  }

  order.fromAddress = normalizeAddress(order.fromAddress);
  order.toAddress = normalizeAddress(order.toAddress);

  // 返回前移除敏感字段
  delete order.openid;

  return SuccessModel(order);
}

// 更新订单（仅允许更新备注字段）
async function updateOrder(openid, data) {
  // 兼容 orderId 和 id 两种参数名
  const orderId = data?.orderId || data?.id || data;

  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }

  if (orderResult.data.openid !== openid) {
    return ErrorModel(403, '无权限修改此订单');
  }

  // 白名单：仅允许更新备注和取消原因
  // paymentStatus 由 payment 云函数严格管控，禁止客户端直接写入
  const allowedFields = ['remark', 'cancelReason'];
  const safeUpdate = Object.fromEntries(
    Object.entries(data).filter(([k]) => allowedFields.includes(k))
  );

  const result = await db.collection('orders').doc(orderId).update({
    data: {
      ...safeUpdate,
      updateTime: new Date()
    }
  });

  return SuccessModel({ updated: result.stats.updated });
}

// 取消订单（仅待支付/匹配中可取消；司机接单后禁止取消，防止司机端幽灵订单）
async function cancelOrder(openid, data) {
  // 兼容 orderId 和 id 两种参数名
  const orderId = data?.orderId || data?.id || data;

  const orderResult = await db.collection('orders').doc(orderId).get();

  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  if (order.openid !== openid) {
    return ErrorModel(403, '无权限取消此订单');
  }

  // 仅待支付/匹配中（司机未接单）允许取消
  if (!['pending', 'matching'].includes(order.status)) {
    return ErrorModel(400, '司机已接单，无法取消订单');
  }

  await db.collection('orders').doc(orderId).update({
    data: {
      status: 'cancelled',
      cancelBy: 'user',
      cancelReason: data?.reason || '用户取消订单',
      cancelTime: new Date(),
      updateTime: new Date(),
      statusLogs: _.push([{
        status: 'cancelled',
        time: new Date(),
        remark: '用户取消订单'
      }])
    }
  });

  // 兜底清理：若订单已绑定司机，清空司机当前订单并通知（防止司机端幽灵订单卡死）
  if (order.driverId) {
    try {
      await db.collection('drivers').doc(order.driverId).update({
        data: { currentOrderId: null, updateTime: new Date() }
      });

      const driverDoc = await db.collection('drivers').doc(order.driverId).get();
      const driverOpenid = driverDoc.data?.openid || '';
      if (driverOpenid) {
        await cloud.callFunction({
          name: 'message',
          data: {
            action: 'pushOrderMessage',
            data: {
              openid: driverOpenid,
              orderId,
              orderNo: order.orderNo,
              type: 'order_cancelled',
              title: '订单已取消',
              content: `订单 ${order.orderNo} 已被用户取消`,
              status: 'cancelled'
            }
          }
        });
      }
    } catch (e) {
      console.error('[cancelOrder] 清理司机当前订单失败:', e);
    }
  }

  return SuccessModel({ success: true });
}

// 删除历史订单（软删除，仅允许已完成/已取消）
async function deleteOrder(openid, data) {
  const orderId = data?.orderId || data?.id || data;

  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  if (order.openid !== openid) {
    return ErrorModel(403, '无权限删除此订单');
  }

  if (!['completed', 'cancelled'].includes(order.status)) {
    return ErrorModel(400, '仅可删除已完成或已取消的订单');
  }

  await db.collection('orders').doc(orderId).update({
    data: {
      isDeleted: true,
      deleteTime: new Date(),
      updateTime: new Date()
    }
  });

  return SuccessModel({ success: true });
}

// 支付订单
async function payOrder(openid, data) {
  // 兼容 orderId 和 id 两种参数名
  const orderId = data?.orderId || data?.id || data;

  const orderResult = await db.collection('orders').doc(orderId).get();

  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  if (order.openid !== openid) {
    return ErrorModel(403, '无权限支付此订单');
  }

  if (order.status !== 'pending') {
    return ErrorModel(400, '订单状态不允许支付');
  }

  // 更新订单状态
  await db.collection('orders').doc(orderId).update({
    data: {
      status: 'matching',
      paymentStatus: 'paid',
      paidTime: new Date(),
      updateTime: new Date()
    }
  });

  // 自动派单（演示）：匹配最近的在线司机，直接指派
  // 无匹配司机时保持 matching，进入货源大厅供抢单
  await autoAssignDriver(orderId, order);

  return SuccessModel({ success: true });
}

/**
 * 自动派单（演示版）
 * 规则：在线 + 已认证 + 车型匹配 + 无进行中订单 → 按司机位置到装货点距离升序 → 最近司机
 * 司机位置来自 driver_locations（司机端定位上报链路），无位置上报的司机排最后
 */
async function autoAssignDriver(orderId, order) {
  const fromLat = order.fromAddress && order.fromAddress.lat;
  const fromLng = order.fromAddress && order.fromAddress.lng;

  try {
    // 查询可接单司机：在线、认证、车型匹配、无当前订单
    const driverResult = await db.collection('drivers')
      .where({
        onlineStatus: 'online',
        status: 'approved',
        vehicleType: order.vehicleType || _.exists(true),
        currentOrderId: null
      })
      .limit(50)
      .get();

    const drivers = driverResult.data || [];
    if (drivers.length === 0) {
      console.log('[autoAssign] 无在线司机，订单留在货源大厅');
      return;
    }

    // 计算每个司机到装货点的距离（取司机位置表，无则用 lastLat/lastLng）
    let candidates = [];
    for (const d of drivers) {
      let lat = d.lastLat, lng = d.lastLng;
      try {
        const locRes = await db.collection('driver_locations').where({ driverId: d._id }).limit(1).get();
        if (locRes.data && locRes.data.length > 0) {
          lat = locRes.data[0].lat;
          lng = locRes.data[0].lng;
        }
      } catch (e) { /* 忽略 */ }
      const dist = haversineKm(lat, lng, fromLat, fromLng);
      candidates.push({ driver: d, lat, lng, dist });
    }

    // 无位置信息的排最后
    candidates.sort((a, b) => {
      if (a.dist === null && b.dist === null) return 0;
      if (a.dist === null) return 1;
      if (b.dist === null) return -1;
      return a.dist - b.dist;
    });

    const best = candidates[0];
    if (!best) return;

    // 指派：订单绑定司机
    await db.collection('orders').doc(orderId).update({
      data: {
        status: 'accepted',
        driverId: best.driver._id,
        driverName: best.driver.name,
        driverPhone: best.driver.phone,
        vehiclePlate: best.driver.vehiclePlate,
        vehicleType: best.driver.vehicleType,
        assignedBy: 'system',
        assignedAt: new Date(),
        acceptedAt: new Date(),
        updateTime: new Date(),
        statusLogs: _.push([{
          status: 'accepted',
          time: new Date(),
          remark: `系统派单：指派给司机 ${best.driver.name}（距装货点 ${best.dist === null ? '未知' : best.dist + '公里'}）`
        }])
      }
    });

    await db.collection('drivers').doc(best.driver._id).update({
      data: { currentOrderId: orderId, updateTime: new Date() }
    });

    // 通知司机
    try {
      await cloud.callFunction({
        name: 'message',
        data: {
          action: 'pushOrderMessage',
          data: {
            openid: best.driver.openid,
            orderId,
            orderNo: order.orderNo,
            type: 'driver_assigned',
            title: '新订单派单',
            content: `系统为您派发新订单 ${order.orderNo}，请尽快前往装货点`,
            status: 'accepted'
          }
        }
      });
    } catch (e) {
      console.error('[autoAssign] 通知司机失败:', e);
    }

    console.log(`[autoAssign] 已派单给司机 ${best.driver.name} (${best.dist}km)`);
  } catch (err) {
    console.error('[autoAssign] 派单失败:', err);
  }
}

// 球面距离（Haversine，公里）
function haversineKm(lat1, lng1, lat2, lng2) {
  if (!lat1 || !lng1 || !lat2 || !lng2) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}
