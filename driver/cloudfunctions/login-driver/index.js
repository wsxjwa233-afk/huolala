/**
 * 司机登录云函数
 * 专门处理司机的登录、注册、认证状态查询
 */
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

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

// Mock 验证码（生产环境应接入真实短信服务）
const MOCK_VALID_CODES = ['666888', '123456'];

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  console.log('[login-driver] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'login':
        return await handleLogin(openid, data);
      case 'getStatus':
        return await getDriverStatus(openid);
      case 'updateInfo':
        return await updateDriverInfo(openid, data);
      case 'getVehicleTypes':
        return await getVehicleTypes();
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[login-driver] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 司机登录/注册
 */
async function handleLogin(openid, data) {
  const { phone, code } = data;

  if (!phone) return ErrorModel(400, '手机号不能为空');
  if (!/^1\d{10}$/.test(phone)) return ErrorModel(400, '手机号格式不正确');
  if (!code) return ErrorModel(400, '验证码不能为空');
  if (!MOCK_VALID_CODES.includes(code)) return ErrorModel(400, '验证码错误');

  const driverResult = await db.collection('drivers').where({ openid }).get();

  if (driverResult.data && driverResult.data.length > 0) {
    const driver = driverResult.data[0];
    await db.collection('drivers').doc(driver._id).update({
      data: { phone, lastLoginTime: new Date(), updateTime: new Date() }
    });

    return SuccessModel({
      driver: {
        _id: driver._id,
        openid: driver.openid,
        name: driver.name,
        phone,
        phoneMask: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
        status: driver.status,
        avatar: driver.avatar || '',
        vehiclePlate: driver.vehiclePlate || '',
        vehicleType: driver.vehicleType || '',
        rating: driver.rating || 5.0,
        onlineStatus: driver.onlineStatus || 'offline',
        isNewDriver: false
      }
    }, '登录成功');
  } else {
    const driverData = {
      openid,
      phone,
      name: '司机' + phone.slice(-4),
      avatar: '',
      idCardNo: '',
      vehiclePlate: '',
      vehicleType: '',
      status: 'approved',  // Mock 环境直接认证通过
      rating: 5.0,
      behaviorScore: 1000,
      onlineStatus: 'offline',
      currentOrderId: null,
      todayStats: { onlineDuration: 0, orderCount: 0, income: 0 },
      lastLoginTime: new Date(),
      createTime: new Date(),
      updateTime: new Date()
    };

    const addResult = await db.collection('drivers').add({ data: driverData });

    return SuccessModel({
      driver: {
        _id: addResult._id,
        openid,
        name: driverData.name,
        phone,
        phoneMask: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
        status: driverData.status,
        isNewDriver: true
      }
    }, '注册成功');
  }
}

/**
 * 获取司机状态
 */
async function getDriverStatus(openid) {
  const result = await db.collection('drivers').where({ openid }).get();
  if (!result.data || result.data.length === 0) {
    return ErrorModel(404, '司机不存在');
  }
  const driver = result.data[0];
  return SuccessModel({
    status: driver.status,
    onlineStatus: driver.onlineStatus,
    rating: driver.rating,
    todayStats: driver.todayStats || { onlineDuration: 0, orderCount: 0, income: 0 }
  });
}

/**
 * 更新司机信息
 */
async function updateDriverInfo(openid, data) {
  const { name, avatar, vehiclePlate, vehicleType } = data;
  const updateData = { updateTime: new Date() };
  if (name !== undefined) updateData.name = name;
  if (avatar !== undefined) updateData.avatar = avatar;
  if (vehiclePlate !== undefined) updateData.vehiclePlate = vehiclePlate;
  if (vehicleType !== undefined) updateData.vehicleType = vehicleType;

  const result = await db.collection('drivers').where({ openid }).update({ data: updateData });
  if (result.stats.updated === 0) return ErrorModel(404, '司机不存在');

  return SuccessModel({ updated: true });
}

/**
 * 获取系统车型配置（车辆管理页用）
 */
async function getVehicleTypes() {
  const configResult = await db.collection('system_config')
    .where({ key: 'vehicleTypes' })
    .get();

  let vehicleTypes = [];
  if (configResult.data && configResult.data.length > 0) {
    vehicleTypes = configResult.data[0].value || [];
  }

  // 兜底：配置缺失时返回内置车型（与 system_config 保持一致）
  if (vehicleTypes.length === 0) {
    vehicleTypes = [
      { id: 'two_wheels', name: '两轮车', load: '50kg', volume: '0.1m³', startPrice: 15, perKm: 2 },
      { id: 'small_van', name: '小型面包车', load: '500kg', volume: '2m³', startPrice: 30, perKm: 3 },
      { id: 'medium_van', name: '中型面包车', load: '1吨', volume: '4.5m³', startPrice: 56, perKm: 4 },
      { id: 'small_truck', name: '小型厢货', load: '1.5吨', volume: '8m³', startPrice: 65, perKm: 5 },
      { id: 'medium_truck', name: '中型厢货', load: '3吨', volume: '14m³', startPrice: 128, perKm: 6 },
      { id: 'flat_truck', name: '平板货车', load: '5吨', volume: '20m³', startPrice: 168, perKm: 7 },
      { id: 'large_truck', name: '大货车(6.8米)', load: '8吨', volume: '35m³', startPrice: 268, perKm: 8 }
    ];
  }

  return SuccessModel({ vehicleTypes });
}
