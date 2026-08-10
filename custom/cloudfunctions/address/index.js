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

  try {
    switch (action) {
      case 'getList':
        return await getAddressList(openid);
      case 'add':
        return await addAddress(openid, data);
      case 'update':
        return await updateAddress(openid, data);
      case 'delete':
        return await deleteAddress(openid, data.id);
      case 'setDefault':
        return await setDefaultAddress(openid, data.id);
      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[address] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// 获取地址列表
async function getAddressList(openid) {
  const result = await db.collection('addresses')
    .where({ openid, deleted: _.neq(true) })
    .orderBy('isDefault', 'desc')
    .orderBy('updateTime', 'desc')
    .get();

  return new SuccessModel(result.data || []);
}

// 添加地址
async function addAddress(openid, data) {
  const { name, phone, address, tag, lat, lng } = data;

  if (!name || !phone || !address) {
    return new ErrorModel(400, '请填写完整的地址信息');
  }

  // 检查是否第一个地址
  const countResult = await db.collection('addresses')
    .where({ openid, deleted: _.neq(true) })
    .count();

  const addressData = {
    openid,
    name,
    phone,
    address,
    tag: tag || '',
    lat: lat || 0,
    lng: lng || 0,
    isDefault: countResult.total === 0,
    createTime: new Date(),
    updateTime: new Date()
  };

  const result = await db.collection('addresses').add({
    data: addressData
  });

  return new SuccessModel({
    _id: result._id,
    ...addressData
  });
}

// 更新地址
async function updateAddress(openid, data) {
  const { id, name, phone, address, tag, lat, lng } = data;

  const updateData = { updateTime: new Date() };
  if (name !== undefined) updateData.name = name;
  if (phone !== undefined) updateData.phone = phone;
  if (address !== undefined) updateData.address = address;
  if (tag !== undefined) updateData.tag = tag;
  if (lat !== undefined) updateData.lat = lat;
  if (lng !== undefined) updateData.lng = lng;

  const result = await db.collection('addresses').doc(id).update({
    data: updateData
  });

  return new SuccessModel({ updated: result.stats.updated });
}

// 删除地址（软删除）
async function deleteAddress(openid, id) {
  const result = await db.collection('addresses').doc(id).update({
    data: {
      deleted: true,
      deleteTime: new Date()
    }
  });

  return new SuccessModel({ deleted: result.stats.updated });
}

// 设置默认地址
async function setDefaultAddress(openid, id) {
  // 先取消所有默认
  await db.collection('addresses')
    .where({ openid, isDefault: true })
    .update({
      data: { isDefault: false }
    });

  // 设置新的默认
  const result = await db.collection('addresses').doc(id).update({
    data: { isDefault: true }
  });

  return new SuccessModel({ updated: result.stats.updated });
}
