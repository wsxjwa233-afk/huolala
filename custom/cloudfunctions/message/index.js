/**
 * 消息通知云函数
 * 处理用户和司机的消息发送、接收、已读等功能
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
      // 消息操作
      case 'sendMessage':
        return await sendMessage(openid, data);
      case 'getMessageList':
        return await getMessageList(openid, data);
      case 'getUnreadCount':
        return await getUnreadCount(openid);
      case 'markAsRead':
        return await markAsRead(openid, data.messageId);
      case 'markAllAsRead':
        return await markAllAsRead(openid);
      case 'deleteMessage':
        return await deleteMessage(openid, data.messageId);

      // 聊天消息
      case 'sendChatMessage':
        return await sendChatMessage(openid, data);
      case 'getChatHistory':
        return await getChatHistory(openid, data);

      // 订单消息推送
      case 'pushOrderMessage':
        return await pushOrderMessage(data);

      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[message] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// 发送系统消息
async function sendMessage(openid, data) {
  const { type, title, content, link, relatedId } = data;

  if (!content) {
    return new ErrorModel(400, '消息内容不能为空');
  }

  const messageData = {
    openid,
    type: type || 'sys',  // sys, order, driver
    title: title || '',
    content,
    link: link || '',
    relatedId: relatedId || '',
    isRead: false,
    createTime: new Date()
  };

  const result = await db.collection('messages').add({
    data: messageData
  });

  return new SuccessModel({
    _id: result._id,
    message: '消息发送成功'
  });
}

// 获取消息列表
async function getMessageList(openid, data) {
  const { type, page = 1, pageSize = 20 } = data || {};
  const skip = (page - 1) * pageSize;

  const query = { openid };
  if (type) {
    query.type = type;
  }

  const [listResult, countResult] = await Promise.all([
    db.collection('messages')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('messages').where({ ...query, isRead: false }).count()
  ]);

  return new SuccessModel({
    list: listResult.data,
    total: listResult.data.length,
    unreadCount: countResult.total,
    page,
    pageSize
  });
}

// 获取未读消息数量
async function getUnreadCount(openid) {
  const result = await db.collection('messages')
    .where({ openid, isRead: false })
    .count();

  return new SuccessModel({
    unreadCount: result.total
  });
}

// 标记消息为已读
async function markAsRead(openid, messageId) {
  if (!messageId) {
    return new ErrorModel(400, '消息ID不能为空');
  }

  await db.collection('messages')
    .doc(messageId)
    .update({
      data: {
        isRead: true,
        readTime: new Date()
      }
    });

  return new SuccessModel({ success: true });
}

// 标记所有消息为已读
async function markAllAsRead(openid) {
  await db.collection('messages')
    .where({ openid, isRead: false })
    .update({
      data: {
        isRead: true,
        readTime: new Date()
      }
    });

  return new SuccessModel({ success: true });
}

// 删除消息
async function deleteMessage(openid, messageId) {
  if (!messageId) {
    return new ErrorModel(400, '消息ID不能为空');
  }

  const result = await db.collection('messages')
    .doc(messageId)
    .remove();

  return new SuccessModel({ success: true });
}

// 发送聊天消息
async function sendChatMessage(openid, data) {
  const { orderId, toOpenid, content, type = 'text' } = data;

  if (!orderId || !content) {
    return new ErrorModel(400, '订单ID和内容不能为空');
  }

  const chatData = {
    orderId,
    fromOpenid: openid,
    toOpenid,
    type,
    content,
    isRead: false,
    createTime: new Date()
  };

  const result = await db.collection('chat_messages').add({
    data: chatData
  });

  // 同时存储到消息列表
  const receiverOpenid = toOpenid;
  await db.collection('messages').add({
    data: {
      openid: receiverOpenid,
      type: 'driver',
      title: '新消息',
      content: content.substring(0, 50),
      relatedId: orderId,
      link: `/pages/chat/chat?orderId=${orderId}`,
      isRead: false,
      createTime: new Date()
    }
  });

  return new SuccessModel({
    _id: result._id,
    message: '消息发送成功'
  });
}

// 获取聊天历史
async function getChatHistory(openid, data) {
  const { orderId, page = 1, pageSize = 20 } = data || {};
  const skip = (page - 1) * pageSize;

  if (!orderId) {
    return new ErrorModel(400, '订单ID不能为空');
  }

  const query = {
    orderId,
    $or: [
      { fromOpenid: openid },
      { toOpenid: openid }
    ]
  };

  const [listResult, totalResult] = await Promise.all([
    db.collection('chat_messages')
      .where(query)
      .orderBy('createTime', 'asc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('chat_messages').where(query).count()
  ]);

  // 标记为已读
  await db.collection('chat_messages')
    .where({
      orderId,
      toOpenid: openid,
      isRead: false
    })
    .update({
      data: {
        isRead: true,
        readTime: new Date()
      }
    });

  return new SuccessModel({
    list: listResult.data,
    total: totalResult.total,
    page,
    pageSize
  });
}

// 推送订单消息（由系统调用）
async function pushOrderMessage(data) {
  const { openid, orderId, orderNo, type, title, content, status } = data;

  if (!openid) {
    return new ErrorModel(400, '用户openid不能为空');
  }

  // 根据类型设置跳转链接
  let link = '';
  switch (type) {
    case 'driver_assigned':
      link = `/pages/orderTracking/orderTracking?orderId=${orderId}`;
      break;
    case 'driver_arrived':
      link = `/pages/orderTracking/orderTracking?orderId=${orderId}`;
      break;
    case 'order_completed':
      link = `/pages/orderDetail/orderDetail?orderId=${orderId}`;
      break;
    case 'driver_cancelled':
      link = `/pages/orderDetail/orderDetail?orderId=${orderId}`;
      break;
    case 'payment_success':
      link = `/pages/orderTracking/orderTracking?orderId=${orderId}`;
      break;
    default:
      link = `/pages/orderDetail/orderDetail?orderId=${orderId}`;
  }

  const messageData = {
    openid,
    type: 'order',
    title: title || '订单通知',
    content: content || '您有新的订单消息',
    relatedId: orderId,
    orderNo: orderNo || '',
    status: status || '',
    link,
    isRead: false,
    createTime: new Date()
  };

  const result = await db.collection('messages').add({
    data: messageData
  });

  // 发送订阅消息
  try {
    await cloud.openapi.subscribeMessage.send({
      touser: openid,
      template_id: 'TM00001',  // 订单状态通知
      page: link,
      data: {
        phrase1: { value: status || '待处理' },
        time2: { value: new Date().toLocaleString('zh-CN') },
        character_string3: { value: orderNo || '' }
      }
    });
  } catch (err) {
    console.error('[pushOrderMessage] subscribeMessage error:', err);
    // 订阅消息失败不影响主流程
  }

  return new SuccessModel({
    _id: result._id,
    message: '消息推送成功'
  });
}
