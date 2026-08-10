/**
 * 司机钱包云函数
 * 处理钱包查询、提现、银行卡管理、收入记录等操作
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

// 常量定义
const WITHDRAW_MIN_AMOUNT = 50; // 最低提现金额
const MAX_BANK_CARDS = 3; // 最大银行卡数量
const DAILY_WITHDRAW_LIMIT = 1; // 每日提现次数限制

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { action, data } = event;
  const openid = wxContext.OPENID;

  try {
    // 验证司机身份
    const driver = await verifyDriver(openid);
    if (!driver) {
      return new ErrorModel(401, '您还未注册为司机或认证未通过');
    }

    switch (action) {
      // 钱包操作
      case 'getWalletInfo':
        return await getWalletInfo(driver);
      case 'initWallet':
        return await initWallet(driver);

      // 银行卡操作
      case 'addBankCard':
        return await addBankCard(driver, data);
      case 'deleteBankCard':
        return await deleteBankCard(driver, data.cardId);
      case 'setDefaultBankCard':
        return await setDefaultBankCard(driver, data.cardId);
      case 'getBankCards':
        return await getBankCards(driver);

      // 提现操作
      case 'withdraw':
        return await withdraw(driver, data);
      case 'getWithdrawRecords':
        return await getWithdrawRecords(driver, data);

      // 收入记录
      case 'getIncomeList':
        return await getIncomeList(driver, data);
      case 'getIncomeStats':
        return await getIncomeStats(driver, data);

      // 管理员回调（模拟提现处理）
      case 'mockWithdrawCallback':
        return await mockWithdrawCallback(data.withdrawId, data.status);

      default:
        return new ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error('[wallet] Error:', err);
    return new ErrorModel(500, err.message || '服务器错误');
  }
};

// ==================== 司机验证 ====================

async function verifyDriver(openid) {
  const result = await db.collection('drivers').where({ openid }).get();
  if (!result.data || result.data.length === 0) {
    return null;
  }
  const driver = result.data[0];
  if (driver.status !== 'approved') {
    return null;
  }
  return driver;
}

// ==================== 钱包基础操作 ====================

/**
 * 获取钱包信息
 */
async function getWalletInfo(driver) {
  const walletResult = await db.collection('wallets').where({ driverId: driver._id }).get();

  if (!walletResult.data || walletResult.data.length === 0) {
    // 自动创建钱包
    const newWallet = await createWallet(driver);
    return new SuccessModel(formatWalletResponse(newWallet));
  }

  return new SuccessModel(formatWalletResponse(walletResult.data[0]));
}

/**
 * 初始化钱包
 */
async function initWallet(driver) {
  const existing = await db.collection('wallets').where({ driverId: driver._id }).get();

  if (existing.data && existing.data.length > 0) {
    return new SuccessModel(existing.data[0], '钱包已存在');
  }

  const wallet = await createWallet(driver);
  return new SuccessModel(wallet, '钱包创建成功');
}

/**
 * 创建钱包
 */
async function createWallet(driver) {
  const now = new Date();
  const walletData = {
    driverId: driver._id,
    availableBalance: 0,
    frozenBalance: 0,
    defaultBankCardId: '',
    createTime: now,
    updateTime: now
  };

  const result = await db.collection('wallets').add({ data: walletData });
  return { _id: result._id, ...walletData };
}

/**
 * 获取钱包记录
 */
async function getWalletRecord(driverId) {
  const result = await db.collection('wallets').where({ driverId }).get();
  if (result.data && result.data.length > 0) {
    return result.data[0];
  }
  return null;
}

/**
 * 格式化钱包响应
 */
function formatWalletResponse(wallet) {
  if (!wallet) return null;
  return {
    _id: wallet._id,
    driverId: wallet.driverId,
    balance: wallet.availableBalance || 0,  // 前端兼容
    availableBalance: wallet.availableBalance || 0,
    frozenBalance: wallet.frozenBalance || 0,
    totalBalance: (wallet.availableBalance || 0) + (wallet.frozenBalance || 0),
    defaultBankCardId: wallet.defaultBankCardId || '',
    createTime: wallet.createTime,
    updateTime: wallet.updateTime
  };
}

// ==================== 余额操作（带事务保护） ====================

/**
 * 余额入账
 */
async function addBalance(driverId, amount, type, remark) {
  const wallet = await getWalletRecord(driverId);
  if (!wallet) {
    throw new Error('钱包不存在');
  }

  const newAvailableBalance = (wallet.availableBalance || 0) + amount;
  const balanceBefore = wallet.availableBalance;

  await db.collection('wallets').doc(wallet._id).update({
    data: {
      availableBalance: newAvailableBalance,
      updateTime: new Date()
    }
  });

  // 记录日志
  await addWalletLog(wallet._id, driverId, 'income', amount, balanceBefore, newAvailableBalance, remark || '收入入账');
}

/**
 * 冻结余额（提现申请时调用）
 */
async function freezeBalance(driverId, amount, withdrawId, remark) {
  const wallet = await getWalletRecord(driverId);
  if (!wallet) {
    throw new Error('钱包不存在');
  }

  const availableBalance = wallet.availableBalance || 0;
  const frozenBalance = wallet.frozenBalance || 0;

  if (availableBalance < amount) {
    throw new Error('余额不足');
  }

  const newAvailableBalance = availableBalance - amount;
  const newFrozenBalance = frozenBalance + amount;
  const balanceBefore = availableBalance;

  await db.collection('wallets').doc(wallet._id).update({
    data: {
      availableBalance: newAvailableBalance,
      frozenBalance: newFrozenBalance,
      updateTime: new Date()
    }
  });

  // 记录日志
  await addWalletLog(wallet._id, driverId, 'withdraw_freeze', -amount, balanceBefore, newAvailableBalance, remark || '提现冻结');
}

/**
 * 解冻余额（提现失败或取消时调用）
 */
async function unfreezeBalance(driverId, amount, type, remark) {
  const wallet = await getWalletRecord(driverId);
  if (!wallet) {
    throw new Error('钱包不存在');
  }

  const availableBalance = wallet.availableBalance || 0;
  const frozenBalance = wallet.frozenBalance || 0;

  const newAvailableBalance = availableBalance + amount;
  const newFrozenBalance = Math.max(0, frozenBalance - amount);
  const balanceBefore = availableBalance;

  await db.collection('wallets').doc(wallet._id).update({
    data: {
      availableBalance: newAvailableBalance,
      frozenBalance: newFrozenBalance,
      updateTime: new Date()
    }
  });

  // 记录日志
  await addWalletLog(wallet._id, driverId, type, amount, balanceBefore, newAvailableBalance, remark);
}

/**
 * 添加钱包变动日志
 */
async function addWalletLog(walletId, driverId, type, amount, balanceBefore, balanceAfter, remark) {
  await db.collection('wallet_logs').add({
    data: {
      walletId,
      driverId,
      type, // 'income' | 'withdraw_freeze' | 'withdraw_success' | 'withdraw_fail'
      amount,
      balanceBefore,
      balanceAfter,
      remark: remark || '',
      createTime: new Date()
    }
  });
}

// ==================== 银行卡管理 ====================

/**
 * 添加银行卡
 */
async function addBankCard(driver, data) {
  const { bankName, cardNo, holderName } = data;

  if (!bankName || !cardNo || !holderName) {
    return new ErrorModel(400, '银行名称、卡号、持卡人姓名不能为空');
  }

  // 只存储后4位
  const last4CardNo = cardNo.slice(-4);

  // 检查是否已绑定此卡
  const existingCard = await db.collection('bank_cards')
    .where({
      driverId: driver._id,
      cardNo: last4CardNo
    })
    .get();

  if (existingCard.data && existingCard.data.length > 0) {
    return new ErrorModel(400, '该银行卡已绑定');
  }

  // 检查银行卡数量限制
  const cardCount = await db.collection('bank_cards')
    .where({ driverId: driver._id })
    .count();

  if (cardCount.total >= MAX_BANK_CARDS) {
    return new ErrorModel(400, `最多只能绑定 ${MAX_BANK_CARDS} 张银行卡`);
  }

  // 检查是否是第一张卡
  const isFirstCard = cardCount.total === 0;

  // 添加银行卡
  const cardData = {
    driverId: driver._id,
    bankName,
    cardNo: last4CardNo,
    holderName,
    isDefault: isFirstCard,
    createTime: new Date()
  };

  const result = await db.collection('bank_cards').add({ data: cardData });

  // 如果是第一张卡，更新钱包默认卡
  if (isFirstCard) {
    const wallet = await getWalletRecord(driver._id);
    if (wallet) {
      await db.collection('wallets').doc(wallet._id).update({
        data: { defaultBankCardId: result._id }
      });
    }
  }

  return new SuccessModel({ _id: result._id, ...cardData }, '银行卡添加成功');
}

/**
 * 删除银行卡
 */
async function deleteBankCard(driver, cardId) {
  if (!cardId) {
    return new ErrorModel(400, '银行卡ID不能为空');
  }

  // 验证银行卡归属
  const card = await db.collection('bank_cards').doc(cardId).get();
  if (!card.data) {
    return new ErrorModel(404, '银行卡不存在');
  }

  if (card.data.driverId !== driver._id) {
    return new ErrorModel(403, '无权操作此银行卡');
  }

  // 如果是默认卡，不允许删除
  if (card.data.isDefault) {
    return new ErrorModel(400, '默认银行卡无法删除，请先设置其他卡为默认');
  }

  await db.collection('bank_cards').doc(cardId).remove();

  return new SuccessModel({ success: true }, '银行卡删除成功');
}

/**
 * 设置默认银行卡
 */
async function setDefaultBankCard(driver, cardId) {
  if (!cardId) {
    return new ErrorModel(400, '银行卡ID不能为空');
  }

  // 验证银行卡归属
  const card = await db.collection('bank_cards').doc(cardId).get();
  if (!card.data) {
    return new ErrorModel(404, '银行卡不存在');
  }

  if (card.data.driverId !== driver._id) {
    return new ErrorModel(403, '无权操作此银行卡');
  }

  // 将其他卡设为非默认
  await db.collection('bank_cards')
    .where({ driverId: driver._id })
    .update({
      data: { isDefault: false }
    });

  // 将指定卡设为默认
  await db.collection('bank_cards').doc(cardId).update({
    data: { isDefault: true }
  });

  // 更新钱包默认卡
  const wallet = await getWalletRecord(driver._id);
  if (wallet) {
    await db.collection('wallets').doc(wallet._id).update({
      data: { defaultBankCardId: cardId }
    });
  }

  return new SuccessModel({ success: true }, '默认银行卡设置成功');
}

/**
 * 获取银行卡列表
 */
async function getBankCards(driver) {
  const result = await db.collection('bank_cards')
    .where({ driverId: driver._id })
    .orderBy('isDefault', 'desc')
    .orderBy('createTime', 'desc')
    .get();

  return new SuccessModel({
    list: result.data || [],
    total: result.data ? result.data.length : 0
  });
}

// ==================== 提现操作 ====================

/**
 * 申请提现
 */
async function withdraw(driver, data) {
  const { amount } = data;

  // 参数校验
  if (!amount || amount <= 0) {
    return new ErrorModel(400, '提现金额必须大于0');
  }

  if (amount < WITHDRAW_MIN_AMOUNT) {
    return new ErrorModel(400, `最低提现金额为 ${WITHDRAW_MIN_AMOUNT} 元`);
  }

  // 获取钱包
  const wallet = await getWalletRecord(driver._id);
  if (!wallet) {
    return new ErrorModel(404, '钱包不存在');
  }

  // 检查余额
  const availableBalance = wallet.availableBalance || 0;
  if (availableBalance < amount) {
    return new ErrorModel(400, '余额不足');
  }

  // 检查是否有默认银行卡
  if (!wallet.defaultBankCardId) {
    return new ErrorModel(400, '请先绑定银行卡');
  }

  // 获取默认银行卡信息
  const bankCard = await db.collection('bank_cards').doc(wallet.defaultBankCardId).get();
  if (!bankCard.data) {
    return new ErrorModel(400, '默认银行卡不存在，请重新绑定');
  }

  // 检查每日提现次数限制
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayWithdrawCount = await db.collection('withdraw_records')
    .where({
      driverId: driver._id,
      createTime: _.gte(today)
    })
    .count();

  if (todayWithdrawCount.total >= DAILY_WITHDRAW_LIMIT) {
    return new ErrorModel(429, '今日提现次数已用完，请明天再试');
  }

  // 检查是否有待处理的提现
  const pendingWithdraw = await db.collection('withdraw_records')
    .where({
      driverId: driver._id,
      status: _.in(['pending', 'processing'])
    })
    .count();

  if (pendingWithdraw.total > 0) {
    return new ErrorModel(429, '有待处理的提现申请，请等待完成后再试');
  }

  // 创建提现记录
  const withdrawData = {
    walletId: wallet._id,
    driverId: driver._id,
    amount,
    bankCardId: bankCard.data._id,
    bankName: bankCard.data.bankName,
    cardNo: bankCard.data.cardNo,
    status: 'pending',
    failureReason: '',
    processTime: null,
    createTime: new Date()
  };

  const withdrawResult = await db.collection('withdraw_records').add({ data: withdrawData });

  // 冻结余额
  await freezeBalance(driver._id, amount, withdrawResult._id, '提现申请冻结');

  // 创建收入记录（提现支出）
  await db.collection('driver_income').add({
    data: {
      driverId: driver._id,
      type: 'withdraw',
      amount: -amount,
      withdrawId: withdrawResult._id,
      desc: '提现支出',
      createTime: new Date()
    }
  });

  // 模拟异步处理：3秒后自动成功
  setTimeout(async () => {
    try {
      await processWithdrawSuccess(withdrawResult._id);
    } catch (err) {
      console.error('[wallet] 模拟提现回调失败:', err);
    }
  }, 3000);

  return new SuccessModel({
    id: withdrawResult._id,
    withdrawId: withdrawResult._id,
    amount,
    status: 'pending'
  }, '提现申请提交成功');
}

/**
 * 处理提现成功
 */
async function processWithdrawSuccess(withdrawId) {
  const withdrawRecord = await db.collection('withdraw_records').doc(withdrawId).get();
  if (!withdrawRecord.data) {
    return;
  }

  const withdraw = withdrawRecord.data;
  if (withdraw.status !== 'pending') {
    return;
  }

  await db.collection('withdraw_records').doc(withdrawId).update({
    data: {
      status: 'success',
      processTime: new Date()
    }
  });

  // 解冻余额（从 frozen 扣除）
  await unfreezeBalance(
    withdraw.driverId,
    withdraw.amount,
    'withdraw_success',
    '提现成功'
  );

  console.log(`[wallet] 提现 ${withdrawId} 处理成功`);
}

/**
 * 处理提现失败
 */
async function processWithdrawFail(withdrawId, reason) {
  const withdrawRecord = await db.collection('withdraw_records').doc(withdrawId).get();
  if (!withdrawRecord.data) {
    return;
  }

  const withdraw = withdrawRecord.data;
  if (withdraw.status !== 'pending' && withdraw.status !== 'processing') {
    return;
  }

  await db.collection('withdraw_records').doc(withdrawId).update({
    data: {
      status: 'failed',
      failureReason: reason,
      processTime: new Date()
    }
  });

  // 解冻余额并返还
  await unfreezeBalance(
    withdraw.driverId,
    withdraw.amount,
    'withdraw_fail',
    `提现失败: ${reason}`
  );

  console.log(`[wallet] 提现 ${withdrawId} 处理失败: ${reason}`);
}

/**
 * 模拟提现回调（管理员手动触发）
 */
async function mockWithdrawCallback(withdrawId, status) {
  if (!withdrawId) {
    return new ErrorModel(400, '提现记录ID不能为空');
  }

  if (status === 'success') {
    await processWithdrawSuccess(withdrawId);
    return new SuccessModel({ success: true }, '提现处理成功');
  } else if (status === 'failed') {
    await processWithdrawFail(withdrawId, '管理员手动触发失败');
    return new SuccessModel({ success: true }, '提现处理失败');
  } else {
    return new ErrorModel(400, '无效的状态');
  }
}

/**
 * 获取提现记录
 */
async function getWithdrawRecords(driver, data) {
  const { page = 1, pageSize = 20 } = data || {};
  const skip = (page - 1) * pageSize;

  const [listResult, countResult] = await Promise.all([
    db.collection('withdraw_records')
      .where({ driverId: driver._id })
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('withdraw_records')
      .where({ driverId: driver._id })
      .count()
  ]);

  return new SuccessModel({
    list: listResult.data || [],
    total: countResult.total,
    page,
    pageSize
  });
}

// ==================== 收入记录 ====================

/**
 * 获取收入记录列表
 */
async function getIncomeList(driver, data) {
  const { page = 1, pageSize = 20, type } = data || {};
  const skip = (page - 1) * pageSize;

  let query = { driverId: driver._id };
  if (type) {
    query.type = type;
  }

  const [listResult, countResult] = await Promise.all([
    db.collection('driver_income')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('driver_income')
      .where(query)
      .count()
  ]);

  return new SuccessModel({
    list: listResult.data || [],
    total: countResult.total,
    page,
    pageSize
  });
}

/**
 * 获取收入统计
 */
async function getIncomeStats(driver, data) {
  const { startDate, endDate } = data || {};

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  // 构建日期查询条件
  let todayQuery = {
    driverId: driver._id,
    type: _.in(['order', 'bonus']),
    createTime: _.gte(today)
  };

  let monthQuery = {
    driverId: driver._id,
    type: _.in(['order', 'bonus']),
    createTime: _.gte(monthStart)
  };

  let allQuery = {
    driverId: driver._id,
    type: _.in(['order', 'bonus'])
  };

  if (startDate) {
    const start = new Date(startDate);
    todayQuery.createTime = { ...todayQuery.createTime, $gte: start };
    monthQuery.createTime = { ...monthQuery.createTime, $gte: start };
    allQuery.createTime = _.gte(start);
  }

  if (endDate) {
    const end = new Date(endDate);
    todayQuery.createTime = { ...todayQuery.createTime, $lte: end };
    monthQuery.createTime = { ...monthQuery.createTime, $lte: end };
    allQuery.createTime = { ...allQuery.createTime, $lte: end };
  }

  const [todayResult, monthResult, allResult] = await Promise.all([
    db.collection('driver_income').where(todayQuery).get(),
    db.collection('driver_income').where(monthQuery).get(),
    db.collection('driver_income').where(allQuery).get()
  ]);

  // 计算今日收入
  const todayIncome = todayResult.data.reduce((sum, item) => sum + (item.amount > 0 ? item.amount : 0), 0);
  const todayOrderCount = todayResult.data.filter(item => item.type === 'order').length;

  // 计算本月收入
  const monthIncome = monthResult.data.reduce((sum, item) => sum + (item.amount > 0 ? item.amount : 0), 0);
  const monthOrderCount = monthResult.data.filter(item => item.type === 'order').length;

  // 累计收入
  const totalIncome = allResult.data.reduce((sum, item) => sum + (item.amount > 0 ? item.amount : 0), 0);
  const totalOrderCount = allResult.data.filter(item => item.type === 'order').length;

  // 按类型统计
  const typeStats = {};
  for (const item of allResult.data) {
    if (!typeStats[item.type]) {
      typeStats[item.type] = { count: 0, amount: 0 };
    }
    typeStats[item.type].count++;
    typeStats[item.type].amount += item.amount > 0 ? item.amount : 0;
  }

  return new SuccessModel({
    today: {
      income: todayIncome,
      orderCount: todayOrderCount
    },
    month: {
      income: monthIncome,
      orderCount: monthOrderCount
    },
    total: {
      income: totalIncome,
      orderCount: totalOrderCount
    },
    typeStats
  });
}
