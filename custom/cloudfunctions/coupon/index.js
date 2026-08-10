/**
 * 优惠券云函数
 * 处理优惠券的领取、使用、查询等功能
 */
const cloud = require('wx-server-sdk');
const { SuccessModel, ErrorModel } = require('./utils');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  try {
    switch (action) {
      case 'getList':
        return await getCouponList(openid);
      case 'getAvailable':
        return await getAvailableCoupons(openid, data);
      case 'claim':
        return await claimCoupon(openid, data.couponId);
      case 'use':
        return await useCoupon(openid, data.couponId, data.orderId);
      case 'getByOrder':
        return await getCouponByOrder(openid, data.orderAmount);
      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[coupon] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// 获取用户优惠券列表
async function getCouponList(openid) {
  const result = await db.collection('user_coupons')
    .where({ openid })
    .orderBy('createTime', 'desc')
    .get();

  // 查询优惠券详情
  const coupons = [];
  for (const userCoupon of result.data) {
    const couponResult = await db.collection('coupons')
      .doc(userCoupon.couponId)
      .get();
    
    if (couponResult.data) {
      coupons.push({
        ...couponResult.data,
        userCouponId: userCoupon._id,
        status: userCoupon.status,
        claimTime: userCoupon.createTime,
        useTime: userCoupon.useTime
      });
    }
  }

  return new SuccessModel({
    list: coupons
  });
}

// 获取可用优惠券（用于订单页）
async function getAvailableCoupons(openid, data) {
  const { orderAmount } = data || {};

  // 获取用户已领取的未使用优惠券
  const userCoupons = await db.collection('user_coupons')
    .where({ openid, status: 'available' })
    .get();

  const availableCoupons = [];

  for (const userCoupon of userCoupons.data) {
    const couponResult = await db.collection('coupons')
      .doc(userCoupon.couponId)
      .get();
    
    if (!couponResult.data) continue;

    const coupon = couponResult.data;

    // 检查是否过期
    const now = new Date();
    const expireTime = new Date(coupon.expireTime);
    if (expireTime < now) continue;

    // 检查是否满足使用条件
    if (orderAmount !== undefined && coupon.threshold > orderAmount) continue;

    // 检查库存
    if (coupon.remainCount <= 0) continue;

    availableCoupons.push({
      ...coupon,
      userCouponId: userCoupon._id,
      status: 'available'
    });
  }

  return new SuccessModel({
    list: availableCoupons
  });
}

// 领取优惠券
async function claimCoupon(openid, couponId) {
  if (!couponId) {
    return new ErrorModel(400, '优惠券ID不能为空');
  }

  // 查询优惠券
  const couponResult = await db.collection('coupons').doc(couponId).get();
  if (!couponResult.data) {
    return new ErrorModel(404, '优惠券不存在');
  }

  const coupon = couponResult.data;

  // 检查库存
  if (coupon.remainCount <= 0) {
    return new ErrorModel(400, '优惠券已领完');
  }

  // 检查是否已过期
  const now = new Date();
  const expireTime = new Date(coupon.expireTime);
  if (expireTime < now) {
    return new ErrorModel(400, '优惠券已过期');
  }

  // 检查用户是否已领取
  const existing = await db.collection('user_coupons')
    .where({ openid, couponId })
    .get();

  if (existing.data && existing.data.length > 0) {
    return new ErrorModel(400, '您已领取过此优惠券');
  }

  // 领取优惠券
  await db.collection('user_coupons').add({
    data: {
      openid,
      couponId,
      status: 'available',
      createTime: new Date()
    }
  });

  // 扣减库存
  await db.collection('coupons').doc(couponId).update({
    data: {
      remainCount: _.inc(-1)
    }
  });

  return new SuccessModel({
    success: true,
    message: '优惠券领取成功'
  });
}

// 使用优惠券
async function useCoupon(openid, userCouponId, orderId) {
  if (!userCouponId) {
    return new ErrorModel(400, '用户优惠券ID不能为空');
  }

  // 查询用户优惠券
  const userCouponResult = await db.collection('user_coupons').doc(userCouponId).get();
  if (!userCouponResult.data) {
    return new ErrorModel(404, '优惠券不存在');
  }

  const userCoupon = userCouponResult.data;

  // 校验用户
  if (userCoupon.openid !== openid) {
    return new ErrorModel(403, '无权限使用此优惠券');
  }

  // 校验状态
  if (userCoupon.status !== 'available') {
    return new ErrorModel(400, '优惠券不可用');
  }

  // 更新优惠券状态
  await db.collection('user_coupons').doc(userCouponId).update({
    data: {
      status: 'used',
      orderId,
      useTime: new Date()
    }
  });

  return new SuccessModel({
    success: true,
    message: '优惠券使用成功'
  });
}

// 根据订单金额获取可用优惠券
async function getCouponByOrder(openid, orderAmount) {
  return await getAvailableCoupons(openid, { orderAmount });
}
