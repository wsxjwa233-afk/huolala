// utils/subscribeMessage.js - 订阅消息工具

/**
 * 订阅消息工具类
 * 用于请求和发送订阅消息
 */

// 订阅消息模板ID配置（需在小程序后台配置）
const TEMPLATE_IDS = {
  // 订单状态变更通知
  ORDER_STATUS: '', // TM00001 订单状态变更
  
  // 支付成功通知  
  PAYMENT_SUCCESS: '', // TM00002 支付成功
  
  // 司机到达通知
  DRIVER_ARRIVED: '', // TM00003 司机到达
  
  // 订单完成通知
  ORDER_COMPLETED: '', // TM00004 订单完成
};

/**
 * 请求订阅消息权限
 * @param {string} type 消息类型
 * @returns {Promise<string>} 授权结果
 */
function requestSubscribeMessage(type) {
  const templateId = TEMPLATE_IDS[type];
  
  if (!templateId) {
    console.warn('订阅消息模板ID未配置:', type);
    return Promise.resolve('reject');
  }

  return new Promise((resolve, reject) => {
    wx.requestSubscribeMessage({
      tmplIds: [templateId],
      success(res) {
        console.log('订阅消息请求结果:', res);
        resolve(res[templateId] || 'reject');
      },
      fail(err) {
        console.error('订阅消息请求失败:', err);
        resolve('reject');
      }
    });
  });
}

/**
 * 请求所有订单相关订阅消息权限
 * @returns {Promise<boolean>} 是否全部授权
 */
async function requestOrderSubscribe() {
  const templateIds = Object.values(TEMPLATE_IDS).filter(id => id);
  
  if (templateIds.length === 0) {
    console.warn('未配置任何订阅消息模板ID');
    return false;
  }

  try {
    const res = await new Promise((resolve, reject) => {
      wx.requestSubscribeMessage({
        tmplIds: templateIds,
        success: resolve,
        fail: reject
      });
    });

    // 检查是否至少有一个授权
    const accepted = Object.values(res).some(v => v === 'accept');
    return accepted;
  } catch (err) {
    console.error('订阅消息请求失败:', err);
    return false;
  }
}

/**
 * 发送订阅消息（云函数中调用）
 * @param {object} cloud - 云函数cloud对象
 * @param {string} openid - 用户openid
 * @param {string} templateId - 模板ID
 * @param {object} data - 消息数据
 * @param {string} page - 跳转页面
 */
async function sendSubscribeMessage(cloud, openid, templateId, data, page = 'pages/orderTracking/orderTracking') {
  if (!templateId) {
    console.warn('模板ID为空，跳过发送');
    return;
  }

  try {
    await cloud.openapi.subscribeMessage.send({
      touser: openid,
      template_id: templateId,
      page,
      data: {
        // 根据实际模板配置字段
        ...data
      }
    });
    console.log('订阅消息发送成功');
  } catch (err) {
    console.error('订阅消息发送失败:', err);
  }
}

/**
 * 发送订单状态变更通知
 */
async function sendOrderStatusNotification(cloud, openid, orderNo, status, page) {
  const statusText = {
    'accepted': '已接单',
    'arriving': '前往中',
    'loading': '装货中',
    'transporting': '运输中',
    'arrived': '已到达',
    'completed': '已完成'
  };

  const data = {
    character_string1: { value: orderNo },
    phrase2: { value: statusText[status] || '处理中' },
    time3: { value: new Date().toLocaleString('zh-CN') }
  };

  await sendSubscribeMessage(cloud, openid, TEMPLATE_IDS.ORDER_STATUS, data, page);
}

/**
 * 发送支付成功通知
 */
async function sendPaymentSuccessNotification(cloud, openid, orderNo, amount, page) {
  const data = {
    character_string1: { value: orderNo },
    amount2: { value: `¥${amount}` },
    time3: { value: new Date().toLocaleString('zh-CN') }
  };

  await sendSubscribeMessage(cloud, openid, TEMPLATE_IDS.PAYMENT_SUCCESS, data, page);
}

/**
 * 发送司机到达通知
 */
async function sendDriverArrivedNotification(cloud, openid, orderNo, driverName, page) {
  const data = {
    character_string1: { value: orderNo },
    name2: { value: driverName },
    phrase3: { value: '已到达' },
    time4: { value: new Date().toLocaleString('zh-CN') }
  };

  await sendSubscribeMessage(cloud, openid, TEMPLATE_IDS.DRIVER_ARRIVED, data, page);
}

/**
 * 发送订单完成通知
 */
async function sendOrderCompletedNotification(cloud, openid, orderNo, amount, page) {
  const data = {
    character_string1: { value: orderNo },
    amount2: { value: `¥${amount}` },
    time3: { value: new Date().toLocaleString('zh-CN') }
  };

  await sendSubscribeMessage(cloud, openid, TEMPLATE_IDS.ORDER_COMPLETED, data, page);
}

module.exports = {
  TEMPLATE_IDS,
  requestSubscribeMessage,
  requestOrderSubscribe,
  sendSubscribeMessage,
  sendOrderStatusNotification,
  sendPaymentSuccessNotification,
  sendDriverArrivedNotification,
  sendOrderCompletedNotification
};
