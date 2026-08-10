/**
 * 位置共享云函数
 * 处理司机位置上报、用户位置查询等功能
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
      // 司机操作
      case 'updateLocation':
        return await updateDriverLocation(openid, data);
      case 'startSharing':
        return await startLocationSharing(openid, data);
      case 'stopSharing':
        return await stopLocationSharing(openid);

      // 用户操作
      case 'getDriverLocation':
        return await getDriverLocation(openid, data.orderId);
      case 'subscribeLocation':
        return await subscribeLocation(openid, data.orderId);

      // 管理操作
      case 'getNearbyDrivers':
        return await getNearbyDrivers(openid, data);

      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[location] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// 更新司机位置
async function updateDriverLocation(openid, data) {
  const { orderId, lat, lng, heading, speed, accuracy } = data;

  if (!lat || !lng) {
    return new ErrorModel(400, '位置信息不完整');
  }

  const locationData = {
    openid,
    orderId: orderId || null,
    lat,
    lng,
    heading: heading || 0,
    speed: speed || 0,
    accuracy: accuracy || 0,
    timestamp: new Date()
  };

  // 更新到位置集合
  await db.collection('driver_locations').doc(openid).set({
    data: locationData
  });

  // 如果有订单，更新到订单中
  if (orderId) {
    await db.collection('orders').doc(orderId).update({
      data: {
        driverLocation: {
          lat,
          lng,
          heading,
          updateTime: new Date()
        }
      }
    });
  }

  return new SuccessModel({
    success: true,
    timestamp: locationData.timestamp
  });
}

// 开始位置共享
async function startLocationSharing(openid, data) {
  const { orderId } = data;

  if (!orderId) {
    return new ErrorModel(400, '订单ID不能为空');
  }

  // 创建位置共享会话
  const sessionData = {
    driverOpenid: openid,
    orderId,
    status: 'sharing',
    startTime: new Date(),
    endTime: null,
    subscribers: [],
    createTime: new Date()
  };

  const result = await db.collection('location_sessions').add({
    data: sessionData
  });

  return new SuccessModel({
    sessionId: result._id,
    message: '位置共享已开启'
  });
}

// 停止位置共享
async function stopLocationSharing(openid) {
  // 查找当前共享会话
  const sessionResult = await db.collection('location_sessions')
    .where({
      driverOpenid: openid,
      status: 'sharing'
    })
    .get();

  if (sessionResult.data && sessionResult.data.length > 0) {
    const session = sessionResult.data[0];
    
    // 结束会话
    await db.collection('location_sessions').doc(session._id).update({
      data: {
        status: 'stopped',
        endTime: new Date()
      }
    });

    return new SuccessModel({
      success: true,
      message: '位置共享已关闭'
    });
  }

  return new SuccessModel({
    success: true,
    message: '没有进行中的位置共享'
  });
}

// 获取司机位置
async function getDriverLocation(openid, orderId) {
  let driverId = openid;
  let fromLat = null, fromLng = null;

  if (orderId) {
    // 通过订单获取司机位置
    const orderResult = await db.collection('orders').doc(orderId).get();
    if (!orderResult.data) {
      return new ErrorModel(404, '订单不存在');
    }

    const order = orderResult.data;
    // 位置以 driverId 为主键（与 driver-status.updateLocation 一致）
    driverId = order.driverId || order.driverOpenid;

    // 记录起点坐标，用于生成模拟位置
    if (order.fromAddress && order.fromAddress.lat && order.fromAddress.lng) {
      fromLat = order.fromAddress.lat;
      fromLng = order.fromAddress.lng;
    }
  }

  if (!driverId) {
    // 订单尚未被司机接单，返回不可用
    return new SuccessModel({
      available: false,
      message: '订单尚未分配司机'
    });
  }

  // 获取位置（主键为 driverId；使用 where 查询避免 doc 不存在时抛异常）
  const locationResult = await db.collection('driver_locations')
    .where({ driverId })
    .limit(1)
    .get();

  if (!locationResult.data || locationResult.data.length === 0) {
    return new SuccessModel({
      available: false,
      message: '司机暂未上报位置'
    });
  }

  const location = locationResult.data[0];

  return new SuccessModel({
    available: true,
    lat: location.lat,
    lng: location.lng,
    heading: location.heading,
    speed: location.speed,
    timestamp: location.timestamp,
    isStale: (Date.now() - new Date(location.timestamp).getTime()) > 60000 // 超过1分钟视为过期
  });
}

// 订阅位置更新
async function subscribeLocation(openid, orderId) {
  if (!orderId) {
    return new ErrorModel(400, '订单ID不能为空');
  }

  // 获取订单信息
  const orderResult = await db.collection('orders').doc(orderId).get();
  if (!orderResult.data) {
    return new ErrorModel(404, '订单不存在');
  }

  const order = orderResult.data;

  // 添加订阅者
  await db.collection('location_sessions')
    .where({ orderId, status: 'sharing' })
    .update({
      data: {
        subscribers: _.addToSet(openid)
      }
    });

  // 创建订阅记录
  await db.collection('location_subscriptions').add({
    data: {
      openid,
      orderId,
      driverOpenid: order.driverOpenid,
      createTime: new Date()
    }
  });

  return new SuccessModel({
    success: true,
    message: '已订阅位置更新'
  });
}

// 获取附近司机
async function getNearbyDrivers(openid, data) {
  const { lat, lng, radius = 5000 } = data || {};

  if (!lat || !lng) {
    return new ErrorModel(400, '位置信息不完整');
  }

  // 查询附近活跃司机
  const oneMinuteAgo = new Date(Date.now() - 60000);
  
  const driversResult = await db.collection('driver_locations')
    .where({
      timestamp: _.gte(oneMinuteAgo)
    })
    .limit(20)
    .get();

  // 计算距离并过滤
  const drivers = driversResult.data
    .map(driver => {
      const distance = calculateDistance(lat, lng, driver.lat, driver.lng);
      return {
        openid: driver.openid,
        lat: driver.lat,
        lng: driver.lng,
        distance,
        timestamp: driver.timestamp
      };
    })
    .filter(driver => driver.distance <= radius)
    .sort((a, b) => a.distance - b.distance);

  return new SuccessModel({
    list: drivers,
    count: drivers.length
  });
}

// 计算距离（米）
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
