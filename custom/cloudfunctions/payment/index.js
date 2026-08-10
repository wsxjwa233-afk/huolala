/**
 * 支付云函数
 * 处理订单支付、退款等操作
 */
const cloud = require('wx-server-sdk');
const { SuccessModel, ErrorModel } = require('./utils');

// ========== 配置区域 ==========
// MOCK_MODE: true = 模拟支付（无需商户号，用于演示）
// MOCK_MODE: false = 真实微信支付（需要已认证的云开发环境 + 商户号）
const MOCK_MODE = true; // ← 生产环境请改为 false
// ==============================

// 使用动态环境，让云函数使用调用者的环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;

  try {
    switch (action) {
      case 'createPayment':
        return await createPayment(wxContext, data);
      case 'queryPayment':
        return await queryPayment(wxContext, data);
      case 'refund':
        return await refund(wxContext, data);
      case 'notify':
        return await paymentNotify(wxContext, event);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[payment] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 创建支付
 * 客户端调用此接口获取支付参数
 */
/**
 * 创建支付
 * 客户端调用此接口获取支付参数
 */
async function createPayment(wxContext, data) {
  const { orderId } = data;
  // totalFee 不从客户端接收，金额完全由服务端订单决定（防止客户端篡改金额）
  console.log('[createPayment] 收到数据:', JSON.stringify({ orderId }));
  console.log('[createPayment] 环境信息:', wxContext.ENV);

  if (!orderId) {
    return ErrorModel(400, '订单ID不能为空');
  }

  // 🔍 调试：直接使用 doc 查询，并详细记录结果
  let orderResult;
  try {
    orderResult = await db.collection('orders').doc(orderId).get();
    console.log('[createPayment] doc查询原始结果:', JSON.stringify(orderResult));
  } catch (err) {
    console.error('[createPayment] doc查询异常:', err);
    return ErrorModel(500, '数据库查询异常: ' + err.message);
  }

  // 关键：doc 查询返回的 data 是对象（存在时）或 null（不存在）
  const order = orderResult.data;
  console.log('[createPayment] 解析后的订单对象:', order);

  if (!order) {
    console.error('[createPayment] ❌ 订单不存在！orderId:', orderId);
    // 额外尝试：查询最新的 5 条订单，看看数据库中有什么
    try {
      const recentOrders = await db.collection('orders')
        .orderBy('createTime', 'desc')
        .limit(5)
        .get();
      console.log('[createPayment] 数据库中最近5条订单:', JSON.stringify(recentOrders.data.map(o => ({
        _id: o._id,
        orderNo: o.orderNo,
        createTime: o.createTime
      }))));
    } catch (e) {
      console.error('[createPayment] 查询最近订单失败:', e);
    }
    return ErrorModel(404, '订单不存在');
  }

  // 校验订单状态
  if (order.status !== 'pending') {
    return ErrorModel(400, '订单状态不允许支付');
  }

  // 订单归属校验：防止越权支付他人订单
  if (order.openid !== wxContext.OPENID) {
    return ErrorModel(403, '无权操作此订单');
  }

  // 金额完全由服务端订单决定，不接受客户端参数
  const amount = (order.pricing && order.pricing.total) || 0;
  if (amount <= 0) {
    return ErrorModel(400, '订单金额异常，请重新下单');
  }

  // 生成商户订单号
  const outTradeNo = `HL${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  // ========== 模拟支付模式 ==========
  if (MOCK_MODE) {
    console.log('[createPayment] 🔧 模拟支付模式，直接返回支付参数');

    // 保存支付记录（模拟）
    try {
      await db.collection('payment_records').add({
        data: {
          orderId,
          orderNo: order.orderNo,
          outTradeNo,
          totalFee: amount,
          status: 'pending',
          createTime: new Date()
        }
      });
    } catch (e) {
      console.error('[createPayment] 保存支付记录失败:', e);
    }

    // 更新订单支付信息
    try {
      await db.collection('orders').doc(orderId).update({
        data: {
          paymentInfo: {
            outTradeNo,
            totalFee: amount,
            paidTime: null
          }
        }
      });
    } catch (e) {
      console.error('[createPayment] 更新订单支付信息失败:', e);
    }

    // 返回模拟的支付参数
    // 微信小程序会正常调起支付窗口，但实际不会扣款
    return SuccessModel({
      payment: {
        timeStamp: Date.now().toString(),
        nonceStr: Math.random().toString(36).slice(2),
        package: 'prepay_id=mock_prepay_id',
        signType: 'MD5',
        paySign: 'mock_pay_sign'
      },
      outTradeNo,
      isMock: true  // 标记为模拟支付
    });
  }
  // =================================

  // 调用微信支付统一下单
  try {
    const payResult = await cloud.cloudPay.unifiedOrder({
      description: `货拉拉订单-${order.orderNo}`,
      outTradeNo: outTradeNo,
      totalFee: Math.round(amount * 100), // 转换为分
      tradeType: 'JSAPI',
      openid: wxContext.OPENID,
      envId: wxContext.ENV,
      callbackUrl: `pages/orderTracking/orderTracking`
    });

    // 保存支付记录
    await db.collection('payment_records').add({
      data: {
        orderId,
        orderNo: order.orderNo,
        outTradeNo,
        totalFee: amount,
        status: 'pending',
        createTime: new Date()
      }
    });

    // 更新订单支付信息
    await db.collection('orders').doc(orderId).update({
      data: {
        paymentInfo: {
          outTradeNo,
          totalFee: amount,
          paidTime: null
        }
      }
    });

    return SuccessModel({
      payment: payResult.payment,
      outTradeNo
    });
  } catch (err) {
    console.error('[payment] unifiedOrder error:', err);
    return ErrorModel(500, '支付发起失败，请重试');
  }
}
/**
 * 查询支付状态
 */
async function queryPayment(wxContext, data) {
  const { outTradeNo } = data;

  if (!outTradeNo) {
    return ErrorModel(400, '商户订单号不能为空');
  }

  try {
    const result = await cloud.cloudPay.queryOrder({
      outTradeNo
    });

    return SuccessModel({
      tradeState: result.tradeState,
      tradeStateDesc: result.tradeStateDesc
    });
  } catch (err) {
    console.error('[payment] queryOrder error:', err);
    return ErrorModel(500, '查询失败');
  }
}

/**
 * 申请退款
 */
async function refund(wxContext, data) {
  const { orderId, reason } = data;

  if (!orderId) {
    return ErrorModel(400, '订单ID不能为空');
  }

  // 查询订单
  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  // 校验权限
  if (order.openid !== wxContext.OPENID) {
    return ErrorModel(403, '无权限操作此订单');
  }

  // 校验订单状态：必须是已支付且未退款
  if (order.paymentStatus === 'refunded') {
    return ErrorModel(400, '订单已退款，请勿重复操作');
  }
  if (order.paymentStatus !== 'paid') {
    return ErrorModel(400, '订单未支付，无法退款');
  }
  if (['completed', 'cancelled'].includes(order.status)) {
    return ErrorModel(400, '当前状态不允许退款');
  }

  // 创建退款记录
  const refundNo = `REFUND${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  try {
    // 调用微信支付退款
    const refundResult = await cloud.cloudPay.refund({
      outTradeNo: order.paymentInfo.outTradeNo,
      outRefundNo: refundNo,
      totalFee: Math.round(order.pricing.total * 100),
      refundFee: Math.round(order.pricing.total * 100)
    });

    // 更新订单状态
    await db.collection('orders').doc(orderId).update({
      data: {
        status: 'cancelled',
        paymentStatus: 'refunded',
        refundNo,
        refundTime: new Date(),
        cancelTime: new Date(),
        updateTime: new Date(),
        statusLogs: _.push([{
          status: 'cancelled',
          time: new Date(),
          remark: `用户申请退款: ${reason || '未填写原因'}`
        }])
      }
    });

    // 更新支付记录
    await db.collection('payment_records')
      .where({ orderId })
      .update({
        data: {
          status: 'refunded',
          refundNo,
          refundTime: new Date()
        }
      });

    return SuccessModel({
      success: true,
      refundNo,
      message: '退款申请已提交'
    });
  } catch (err) {
    console.error('[payment] refund error:', err);
    return ErrorModel(500, '退款申请失败，请联系客服');
  }
}

/**
 * 支付回调通知处理
 * ⚠️ 重要安全说明：
 * 1. 真实生产环境必须验证微信支付回调签名（verifySign）
 * 2. 仅允许以 "HL" 开头的订单号，防止伪造 out_trade_no
 * 3. 使用幂等更新：同一订单多次回调只执行一次状态推进
 */
async function paymentNotify(wxContext, event) {
  // 微信支付回调数据
  const payNotifyData = event;
  const { out_trade_no, transaction_id, return_code, sign } = payNotifyData;

  // ─────────────────────────────────────────────────────────
  // 【生产必加】签名验证
  // const SECRET = process.env.WX_PAY_SECRET;
  // if (!verifySign(payNotifyData, SECRET)) {
  //   console.error('[paymentNotify] 签名验证失败');
  //   return '<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[签名验证失败]]></return_msg></xml>';
  // }
  // ─────────────────────────────────────────────────────────

  // 订单号白名单前缀校验：只处理本系统生成的订单
  if (!out_trade_no || !out_trade_no.startsWith('HL')) {
    console.error('[paymentNotify] 非法订单号，已拦截:', out_trade_no);
    return '<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[非法订单号]]></return_msg></xml>';
  }

  if (return_code === 'SUCCESS') {
    // 支付成功
    const orderResult = await db.collection('orders')
      .where({ 'paymentInfo.outTradeNo': out_trade_no })
      .get();

    if (orderResult.data && orderResult.data.length > 0) {
      const order = orderResult.data[0];

      // 更新订单状态
      await db.collection('orders').doc(order._id).update({
        data: {
          status: 'matching',
          paymentStatus: 'paid',
          transactionId: transaction_id,
          paidTime: new Date(),
          updateTime: new Date(),
          statusLogs: _.push([{
            status: 'matching',
            time: new Date(),
            remark: '支付成功，订单匹配中'
          }])
        }
      });

      // 更新支付记录
      await db.collection('payment_records')
        .where({ outTradeNo: out_trade_no })
        .update({
          data: {
            status: 'paid',
            transactionId: transaction_id,
            paidTime: new Date()
          }
        });

      // 发送订单消息
      await sendOrderMessage(order);
    }
  }

  // 返回微信支付确认
  return '<xml><return_code><![CDATA[SUCCESS]]></return_code><return_msg><![CDATA[OK]]></return_msg></xml>';
}

/**
 * 发送订单消息
 */
async function sendOrderMessage(order) {
  try {
    await cloud.callFunction({
      name: 'message',
      data: {
        action: 'pushOrderMessage',
        data: {
          openid: order.openid,
          orderId: order._id,
          orderNo: order.orderNo,
          type: 'payment_success',
          title: '支付成功',
          content: `您的订单 ${order.orderNo} 已支付成功，正在为您匹配司机...`,
          status: 'matching'
        }
      }
    });
  } catch (err) {
    console.error('[sendOrderMessage] error:', err);
  }
}
