/**
 * 评价云函数
 * 处理用户对订单的评价，包括创建评价、查询评价、获取评分统计等
 */
const cloud = require('wx-server-sdk');
const { SuccessModel, ErrorModel } = require('./utils');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

/**
 * 评分维度定义
 */
const RATING_DIMENSIONS = [
  { key: 'serviceAttitude', label: '服务态度', icon: '😊' },
  { key: 'transportSpeed', label: '运输速度', icon: '⏱️' },
  { key: 'goodsProtection', label: '货物安全', icon: '📦' }
];

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  try {
    switch (action) {
      // 用户操作
      case 'create':
        return await createEvaluation(openid, data);
      case 'getList':
        return await getEvaluationList(openid, data);
      case 'getOrderEvaluation':
        // 任何人可查（用于详情页展示），但返回的字段已脱敏
        return await getOrderEvaluation(data.orderId);
      case 'getMyEvaluations':
        return await getMyEvaluations(openid, data);

      // 司机/订单查询（公开统计允许任何人查，保护隐私字段已脱敏）
      case 'getDriverEvaluations':
        return await getDriverEvaluations(data.driverId, data);
      case 'getDriverStats':
        return await getDriverStats(data.driverId);

      // 订单相关
      case 'canEvaluate':
        return await canEvaluateOrder(openid, data.orderId);
      case 'updateEvaluation':
        return await updateEvaluation(openid, data);

      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[evaluation] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 验证用户身份
 */
async function verifyUser(openid) {
  const result = await db.collection('users').where({ openid }).get();
  return result.data && result.data.length > 0 ? result.data[0] : null;
}

/**
 * 创建评价
 * @param {string} openid 用户openid
 * @param {object} data 评价数据
 */
async function createEvaluation(openid, data) {
  const { orderId, ratings, content, images, isAnonymous, tags } = data;

  // 参数校验
  if (!orderId) {
    return new ErrorModel(400, '订单ID不能为空');
  }

  if (!ratings || typeof ratings !== 'object') {
    return new ErrorModel(400, '评分数据不能为空');
  }

  // 验证用户
  const user = await verifyUser(openid);
  if (!user) {
    return new ErrorModel(401, '用户未登录');
  }

  // 验证订单
  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return new ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  // 验证订单状态（必须已完成）
  if (order.status !== 'completed') {
    return new ErrorModel(400, '订单未完成，无法评价');
  }

  // 验证订单归属
  if (order.openid !== openid) {
    return new ErrorModel(403, '无权评价此订单');
  }

  // 检查是否已评价
  const existingEval = await db.collection('evaluations')
    .where({ orderId, openid })
    .get();

  if (existingEval.data && existingEval.data.length > 0) {
    return new ErrorModel(400, '您已评价过此订单');
  }

  // 评分范围校验：强制限制在 1-5 范围内，防止异常值
  const clamp = (n) => Math.max(1, Math.min(5, Math.round(Number(n) || 5)));
  const safeRatings = {
    serviceAttitude: clamp(ratings.serviceAttitude),
    transportSpeed: clamp(ratings.transportSpeed),
    goodsProtection: clamp(ratings.goodsProtection)
  };
  const scoreValues = [safeRatings.serviceAttitude, safeRatings.transportSpeed, safeRatings.goodsProtection];
  const overallRating = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;

  // 创建评价记录
  const evaluationData = {
    orderId,
    orderNo: order.orderNo,
    openid,
    userName: isAnonymous ? '匿名用户' : (user.nickname || '用户'),
    userAvatar: isAnonymous ? '' : (user.avatar || ''),
    isAnonymous: isAnonymous || false,

    // 评分（已强制 clamp）
    ratings: {
      serviceAttitude: safeRatings.serviceAttitude,
      transportSpeed: safeRatings.transportSpeed,
      goodsProtection: safeRatings.goodsProtection,
      overall: Math.round(overallRating * 10) / 10
    },

    // 内容
    content: content || '',
    images: images || [],
    tags: tags || [],

    // 关联信息
    driverId: order.driverId,
    driverName: order.driverName,
    driverOpenid: order.driverOpenid,

    // 元数据
    status: 'published',  // published, hidden, deleted
    reply: null,          // 司机回复
    replyTime: null,

    createTime: new Date(),
    updateTime: new Date()
  };

  const result = await db.collection('evaluations').add({
    data: evaluationData
  });

  // 更新订单的评价状态
  await db.collection('orders').doc(orderId).update({
    data: {
      isEvaluated: true,
      evaluationId: result._id,
      evaluationTime: new Date()
    }
  });

  // 异步更新司机评分
  updateDriverRating(order.driverId).catch(err => {
    console.error('[createEvaluation] 更新司机评分失败:', err);
  });

  return new SuccessModel({
    _id: result._id,
    message: '评价成功'
  });
}

/**
 * 更新评价（用户修改评价）
 */
async function updateEvaluation(openid, data) {
  const { evaluationId, ratings, content, images, tags } = data;

  if (!evaluationId) {
    return new ErrorModel(400, '评价ID不能为空');
  }

  // 查询评价
  const evalResult = await db.collection('evaluations').doc(evaluationId).get();
  if (!evalResult.data) {
    return new ErrorModel(404, '评价不存在');
  }

  const evaluation = evalResult.data;

  // 验证权限
  if (evaluation.openid !== openid) {
    return new ErrorModel(403, '无权修改此评价');
  }

  // 检查是否超过修改时限（订单完成后7天内可修改）
  const orderResult = await db.collection('orders').doc(evaluation.orderId).get();
  if (orderResult.data) {
    const order = orderResult.data;
    const daysSinceComplete = (Date.now() - new Date(order.completedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceComplete > 7) {
      return new ErrorModel(400, '评价已超过修改时限');
    }
  }

  // 构建更新数据
  const updateData = {
    updateTime: new Date()
  };

  if (ratings) {
    const scoreValues = Object.values(ratings).filter(v => typeof v === 'number');
    const overallRating = scoreValues.length > 0
      ? scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length
      : 5;

    updateData.ratings = {
      serviceAttitude: ratings.serviceAttitude || evaluation.ratings.serviceAttitude,
      transportSpeed: ratings.transportSpeed || evaluation.ratings.transportSpeed,
      goodsProtection: ratings.goodsProtection || evaluation.ratings.goodsProtection,
      overall: Math.round(overallRating * 10) / 10
    };
  }

  if (content !== undefined) updateData.content = content;
  if (images !== undefined) updateData.images = images;
  if (tags !== undefined) updateData.tags = tags;

  await db.collection('evaluations').doc(evaluationId).update({
    data: updateData
  });

  // 异步更新司机评分
  updateDriverRating(evaluation.driverId).catch(err => {
    console.error('[updateEvaluation] 更新司机评分失败:', err);
  });

  return new SuccessModel({
    success: true,
    message: '评价已更新'
  });
}

/**
 * 获取订单评价
 */
async function getOrderEvaluation(orderId) {
  const result = await db.collection('evaluations')
    .where({ orderId })
    .get();

  if (!result.data || result.data.length === 0) {
    return new SuccessModel(null);
  }

  const evaluation = result.data[0];

  // 获取司机回复
  if (evaluation.reply) {
    return new SuccessModel(formatEvaluation(evaluation));
  }

  return new SuccessModel(formatEvaluation(evaluation));
}

/**
 * 检查订单是否可以评价
 */
async function canEvaluateOrder(openid, orderId) {
  if (!orderId) {
    return new ErrorModel(400, '订单ID不能为空');
  }

  // 验证订单
  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return new ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  // 验证订单归属
  if (order.openid !== openid) {
    return new SuccessModel({ canEvaluate: false, reason: '无权评价此订单' });
  }

  // 检查订单状态
  if (order.status !== 'completed') {
    return new SuccessModel({ canEvaluate: false, reason: '订单未完成' });
  }

  // 检查是否已评价
  if (order.isEvaluated) {
    return new SuccessModel({ canEvaluate: false, reason: '已评价过此订单' });
  }

  return new SuccessModel({ canEvaluate: true });
}

/**
 * 获取我的评价列表
 */
async function getMyEvaluations(openid, data) {
  const { page = 1, pageSize = 10 } = data || {};
  const skip = (page - 1) * pageSize;

  const [listResult, countResult] = await Promise.all([
    db.collection('evaluations')
      .where({ openid, status: 'published' })
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('evaluations')
      .where({ openid, status: 'published' })
      .count()
  ]);

  return new SuccessModel({
    list: listResult.data.map(formatEvaluation),
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 获取评价列表（通用）
 */
async function getEvaluationList(openid, data) {
  const { page = 1, pageSize = 10, orderId, driverId } = data || {};
  const skip = (page - 1) * pageSize;

  const query = { status: 'published' };
  if (orderId) query.orderId = orderId;
  if (driverId) query.driverId = driverId;

  const [listResult, countResult] = await Promise.all([
    db.collection('evaluations')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('evaluations').where(query).count()
  ]);

  return new SuccessModel({
    list: listResult.data.map(formatEvaluation),
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 获取司机收到的评价列表
 */
async function getDriverEvaluations(driverId, data) {
  const { page = 1, pageSize = 10, startDate, endDate } = data || {};
  const skip = (page - 1) * pageSize;

  const query = {
    driverId,
    status: 'published'
  };

  // 日期筛选
  if (startDate || endDate) {
    query.createTime = {};
    if (startDate) query.createTime.$gte = new Date(startDate);
    if (endDate) query.createTime.$lte = new Date(endDate);
  }

  const [listResult, countResult] = await Promise.all([
    db.collection('evaluations')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('evaluations').where(query).count()
  ]);

  // 格式化输出（处理匿名）
  const formattedList = listResult.data.map(eval => {
    const formatted = formatEvaluation(eval);
    return formatted;
  });

  return new SuccessModel({
    list: formattedList,
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 获取司机评分统计
 */
async function getDriverStats(driverId) {
  if (!driverId) {
    return new ErrorModel(400, '司机ID不能为空');
  }

  // 获取所有已发布的评价
  const evaluations = await db.collection('evaluations')
    .where({
      driverId,
      status: 'published'
    })
    .get();

  const list = evaluations.data || [];

  // 计算各项评分
  const stats = {
    totalCount: list.length,
    averageRating: 0,
    dimensions: {
      serviceAttitude: { avg: 0, count: 0 },
      transportSpeed: { avg: 0, count: 0 },
      goodsProtection: { avg: 0, count: 0 }
    },
    ratingDistribution: {
      5: 0,  // 非常好
      4: 0,  // 好评
      3: 0,  // 中评
      2: 0,  // 差评
      1: 0   // 很差
    },
    tagsDistribution: {},
    recentStats: {
      week: { count: 0, avgRating: 0 },
      month: { count: 0, avgRating: 0 }
    }
  };

  if (list.length === 0) {
    return new SuccessModel(stats);
  }

  // 计算各维度评分
  const dimensionSums = {
    serviceAttitude: 0,
    transportSpeed: 0,
    goodsProtection: 0
  };
  const dimensionCounts = {
    serviceAttitude: 0,
    transportSpeed: 0,
    goodsProtection: 0
  };

  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

  let weekRatings = [];
  let monthRatings = [];

  list.forEach(eval => {
    const ratings = eval.ratings || {};

    // 累加各项评分
    if (ratings.serviceAttitude) {
      dimensionSums.serviceAttitude += ratings.serviceAttitude;
      dimensionCounts.serviceAttitude++;
    }
    if (ratings.transportSpeed) {
      dimensionSums.transportSpeed += ratings.transportSpeed;
      dimensionCounts.transportSpeed++;
    }
    if (ratings.goodsProtection) {
      dimensionSums.goodsProtection += ratings.goodsProtection;
      dimensionCounts.goodsProtection++;
    }

    // 评分分布
    const overall = ratings.overall || 5;
    const rounded = Math.round(overall);
    if (stats.ratingDistribution[rounded] !== undefined) {
      stats.ratingDistribution[rounded]++;
    }

    // 标签分布
    if (eval.tags && Array.isArray(eval.tags)) {
      eval.tags.forEach(tag => {
        stats.tagsDistribution[tag] = (stats.tagsDistribution[tag] || 0) + 1;
      });
    }

    // 近期统计
    const createTime = new Date(eval.createTime).getTime();
    if (createTime >= weekAgo) {
      stats.recentStats.week.count++;
      weekRatings.push(overall);
    }
    if (createTime >= monthAgo) {
      stats.recentStats.month.count++;
      monthRatings.push(overall);
    }
  });

  // 计算平均值
  const totalRatings = dimensionCounts.serviceAttitude +
    dimensionCounts.transportSpeed +
    dimensionCounts.goodsProtection;

  if (totalRatings > 0) {
    stats.dimensions.serviceAttitude = {
      avg: dimensionCounts.serviceAttitude > 0
        ? Math.round(dimensionSums.serviceAttitude / dimensionCounts.serviceAttitude * 10) / 10
        : 0,
      count: dimensionCounts.serviceAttitude
    };
    stats.dimensions.transportSpeed = {
      avg: dimensionCounts.transportSpeed > 0
        ? Math.round(dimensionSums.transportSpeed / dimensionCounts.transportSpeed * 10) / 10
        : 0,
      count: dimensionCounts.transportSpeed
    };
    stats.dimensions.goodsProtection = {
      avg: dimensionCounts.goodsProtection > 0
        ? Math.round(dimensionSums.goodsProtection / dimensionCounts.goodsProtection * 10) / 10
        : 0,
      count: dimensionCounts.goodsProtection
    };

    // 综合评分 = 三项平均
    const totalSum = dimensionSums.serviceAttitude +
      dimensionSums.transportSpeed +
      dimensionSums.goodsProtection;
    stats.averageRating = Math.round(totalSum / totalRatings * 10) / 10;
  }

  // 近期平均分
  if (weekRatings.length > 0) {
    stats.recentStats.week.avgRating = Math.round(
      weekRatings.reduce((a, b) => a + b, 0) / weekRatings.length * 10
    ) / 10;
  }
  if (monthRatings.length > 0) {
    stats.recentStats.month.avgRating = Math.round(
      monthRatings.reduce((a, b) => a + b, 0) / monthRatings.length * 10
    ) / 10;
  }

  return new SuccessModel(stats);
}

/**
 * 更新司机评分
 */
async function updateDriverRating(driverId) {
  if (!driverId) return;

  // 计算平均分
  const evaluations = await db.collection('evaluations')
    .where({
      driverId,
      status: 'published'
    })
    .get();

  const list = evaluations.data || [];
  if (list.length === 0) return;

  let totalScore = 0;
  let count = 0;

  list.forEach(eval => {
    const ratings = eval.ratings || {};
    const overall = ratings.overall || 5;
    totalScore += overall;
    count++;
  });

  const averageRating = count > 0 ? Math.round(totalScore / count * 10) / 10 : 5;

  // 更新司机评分
  await db.collection('drivers').doc(driverId).update({
    data: {
      rating: averageRating,
      evaluationCount: count,
      updateTime: new Date()
    }
  });
}

/**
 * 格式化评价数据
 */
function formatEvaluation(evaluation) {
  return {
    _id: evaluation._id,
    orderId: evaluation.orderId,
    orderNo: evaluation.orderNo,
    userName: evaluation.isAnonymous ? '匿名用户' : evaluation.userName,
    userAvatar: evaluation.isAnonymous ? '' : evaluation.userAvatar,
    isAnonymous: evaluation.isAnonymous,
    ratings: evaluation.ratings,
    content: evaluation.content,
    images: evaluation.images || [],
    tags: evaluation.tags || [],
    reply: evaluation.reply,
    replyTime: evaluation.replyTime,
    createTime: evaluation.createTime,
    formattedTime: formatTime(evaluation.createTime)
  };
}

/**
 * 格式化时间
 */
function formatTime(date) {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;

  return `${d.getMonth() + 1}-${d.getDate()}`;
}
