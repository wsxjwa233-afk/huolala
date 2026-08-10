/**
 * 司机端收入统计云函数
 * 核心功能：收入统计、收入明细、收入趋势
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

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

  console.log('[driver-income] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'getStats':
        return await getStats(openid, data);
      case 'getDetail':
        return await getDetail(openid, data);
      case 'getTrend':
        return await getTrend(openid, data);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[driver-income] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 获取收入统计
 */
async function getStats(openid, data) {
  const { period = 'today' } = data;

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  // 计算日期范围
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  let startDate, endDate;
  let periodLabel;

  switch (period) {
    case 'today':
      startDate = today;
      endDate = today;
      periodLabel = '今日';
      break;
    case 'week':
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      startDate = weekStart.toISOString().slice(0, 10);
      endDate = today;
      periodLabel = '本周';
      break;
    case 'month':
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      startDate = monthStart.toISOString().slice(0, 10);
      endDate = today;
      periodLabel = '本月';
      break;
    default:
      startDate = today;
      endDate = today;
      periodLabel = '今日';
  }

  const startTime = new Date(startDate);
  const endTime = new Date(endDate + 'T23:59:59.999Z');

  // 查询该时间段完成的订单
  const orderResult = await db.collection('orders')
    .where({
      driverId: driver._id,
      status: 'completed',
      completedAt: _.and(_.gte(startTime), _.lte(endTime))
    })
    .get();

  const orders = orderResult.data;
  const totalIncome = orders.reduce((sum, order) => {
    return sum + (order.income || order.pricing?.total || 0);
  }, 0);

  const totalOrders = orders.length;
  const avgOrderIncome = totalOrders > 0 ? Math.round(totalIncome / totalOrders * 100) / 100 : 0;

  // 计算总资产（历史累计）
  const allOrdersResult = await db.collection('orders')
    .where({
      driverId: driver._id,
      status: 'completed'
    })
    .get();

  const totalAsset = allOrdersResult.data.reduce((sum, order) => {
    return sum + (order.income || order.pricing?.total || 0);
  }, 0);

  // 可提现金额（简化：总资产 - 已提现）
  const withdrawnResult = await db.collection('withdraw_records')
    .where({ driverId: driver._id, status: 'success' })
    .get();

  const totalWithdrawn = withdrawnResult.data.reduce((sum, record) => {
    return sum + (record.amount || 0);
  }, 0);

  return SuccessModel({
    period,
    periodLabel,
    income: totalIncome,
    orderCount: totalOrders,
    avgOrderIncome,
    totalAsset: Math.round(totalAsset * 100) / 100,
    withdrawable: Math.round((totalAsset - totalWithdrawn) * 100) / 100,
    totalWithdrawn
  });
}

/**
 * 获取收入明细
 */
async function getDetail(openid, data) {
  const { date, page = 1, pageSize = 20 } = data;

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const skip = (page - 1) * pageSize;

  let startDate, endDate;

  if (date) {
    startDate = date;
    endDate = date;
  } else {
    const today = new Date().toISOString().slice(0, 10);
    startDate = today;
    endDate = today;
  }

  const startTime = new Date(startDate);
  const endTime = new Date(endDate + 'T23:59:59.999Z');

  const [listResult, countResult] = await Promise.all([
    db.collection('orders')
      .where({
        driverId: driver._id,
        status: 'completed',
        completedAt: _.and(_.gte(startTime), _.lte(endTime))
      })
      .orderBy('completedAt', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('orders')
      .where({
        driverId: driver._id,
        status: 'completed',
        completedAt: _.and(_.gte(startTime), _.lte(endTime))
      })
      .count()
  ]);

  const list = listResult.data.map(order => ({
    _id: order._id,
    orderNo: order.orderNo,
    date: order.completedAt ? new Date(order.completedAt).toLocaleString('zh-CN') : '',
    fromAddress: order.fromAddress?.name || '',
    toAddress: order.toAddress?.name || '',
    distance: order.distance,
    income: order.income || order.pricing?.total || 0,
    serviceType: order.serviceType
  }));

  // 计算当日总计
  const dayTotal = listResult.data.reduce((sum, order) => {
    return sum + (order.income || order.pricing?.total || 0);
  }, 0);

  return SuccessModel({
    list,
    total: countResult.total,
    page,
    pageSize,
    dayTotal: Math.round(dayTotal * 100) / 100,
    date: startDate
  });
}

/**
 * 获取收入趋势
 */
async function getTrend(openid, data) {
  const { days = 7 } = data;

  const driverResult = await db.collection('drivers').where({ openid }).get();
  if (!driverResult.data || driverResult.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = driverResult.data[0];

  const now = new Date();
  const endDate = now.toISOString().slice(0, 10);
  const startDateObj = new Date(now);
  startDateObj.setDate(startDateObj.getDate() - days + 1);
  const startDate = startDateObj.toISOString().slice(0, 10);

  const startTime = new Date(startDate);
  const endTime = new Date(endDate + 'T23:59:59.999Z');

  const result = await db.collection('orders')
    .where({
      driverId: driver._id,
      status: 'completed',
      completedAt: _.and(_.gte(startTime), _.lte(endTime))
    })
    .get();

  // 按日期分组
  const dailyMap = new Map();

  // 初始化所有日期
  for (let i = 0; i < days; i++) {
    const d = new Date(startDateObj);
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    dailyMap.set(dateStr, { date: dateStr, income: 0, orderCount: 0 });
  }

  // 填充数据
  result.data.forEach(order => {
    const dateStr = order.completedAt
      ? new Date(order.completedAt).toISOString().slice(0, 10)
      : null;
    if (dateStr && dailyMap.has(dateStr)) {
      const entry = dailyMap.get(dateStr);
      const income = order.income || order.pricing?.total || 0;
      entry.income += income;
      entry.orderCount += 1;
    }
  });

  const list = Array.from(dailyMap.values()).map(item => ({
    ...item,
    income: Math.round(item.income * 100) / 100
  }));

  // 计算趋势（与上一个周期对比）
  const avgIncome = list.reduce((sum, item) => sum + item.income, 0) / days;
  const trend = avgIncome > 0 ? 'up' : 'stable';

  return SuccessModel({
    list,
    period: `${startDate} ~ ${endDate}`,
    days,
    totalIncome: Math.round(list.reduce((sum, item) => sum + item.income, 0) * 100) / 100,
    totalOrders: list.reduce((sum, item) => sum + item.orderCount, 0),
    avgDailyIncome: Math.round(avgIncome * 100) / 100,
    trend
  });
}
