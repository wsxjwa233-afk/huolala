/**
 * 用户登录云函数
 * 专门处理货主的登录、注册、用户信息管理
 */
const cloud = require('wx-server-sdk');
const { SuccessModel, ErrorModel } = require('./utils');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  console.log('[login] 收到请求:', JSON.stringify({ action, data, openid }));

  try {
    switch (action) {
      case 'login':
        return await handleLogin(openid, data);
      case 'getUserInfo':
        return await getUserInfo(openid);
      case 'updateUserInfo':
        return await updateUserInfo(openid, data);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[login] Error:', err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

/**
 * 处理用户登录
 * @param {string} openid 微信 openid
 * @param {object} data { nickname, avatar, phone }
 */
async function handleLogin(openid, data) {
  // 查询用户是否已存在
  const userResult = await db.collection('users').where({ openid }).get();

  if (userResult.data && userResult.data.length > 0) {
    // 用户已存在，更新登录时间
    await db.collection('users').doc(userResult.data[0]._id).update({
      data: {
        lastLoginTime: new Date(),
        updateTime: new Date()
      }
    });

    const user = userResult.data[0];
    return SuccessModel({
      user: {
        _id: user._id,
        openid: user.openid,
        nickname: user.nickname,
        avatar: user.avatar,
        phone: user.phone,
        phoneMask: user.phone ? user.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') : '',
        role: user.role,
        balance: user.balance,
        couponCount: user.couponCount,
        createTime: user.createTime
      },
      isNewUser: false
    }, '登录成功');
  } else {
    // 新用户，创建用户记录
    const userData = {
      openid,
      nickname: data?.nickname || '用户',
      avatar: data?.avatar || '',
      phone: data?.phone || '',
      role: 'shipper',
      balance: 0,
      couponCount: 0,
      createTime: new Date(),
      lastLoginTime: new Date(),
      updateTime: new Date()
    };

    const addResult = await db.collection('users').add({
      data: userData
    });

    return SuccessModel({
      user: {
        _id: addResult._id,
        ...userData,
        phoneMask: ''
      },
      isNewUser: true
    }, '注册成功');
  }
}

/**
 * 获取用户信息
 */
async function getUserInfo(openid) {
  const result = await db.collection('users').where({ openid }).get();

  if (!result.data || result.data.length === 0) {
    return ErrorModel(404, '用户不存在');
  }

  const user = result.data[0];

  // 脱敏手机号
  if (user.phone) {
    user.phoneMask = user.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
  } else {
    user.phoneMask = '';
  }

  return SuccessModel({
    _id: user._id,
    openid: user.openid,
    nickname: user.nickname,
    avatar: user.avatar,
    phone: user.phone,
    phoneMask: user.phoneMask,
    role: user.role,
    balance: user.balance,
    couponCount: user.couponCount
  });
}

/**
 * 更新用户信息
 */
async function updateUserInfo(openid, data) {
  const { nickname, avatar, phone } = data;
  const updateData = { updateTime: new Date() };

  if (nickname !== undefined) updateData.nickname = nickname;
  if (avatar !== undefined) updateData.avatar = avatar;
  if (phone !== undefined) updateData.phone = phone;

  const result = await db.collection('users').where({ openid }).update({
    data: updateData
  });

  if (result.stats.updated === 0) {
    return ErrorModel(404, '用户不存在');
  }

  return SuccessModel({ updated: true });
}
