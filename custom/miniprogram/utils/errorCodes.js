// utils/errorCodes.js - 统一错误码定义

/**
 * 错误码定义
 * 格式: { code: 'XXX', message: '描述' }
 *
 * 错误码规则:
 * - 1xxx: 通用错误
 * - 2xxx: 认证/权限错误
 * - 3xxx: 订单相关错误
 * - 4xxx: 支付相关错误
 * - 5xxx: 司机相关错误
 * - 9xxx: 系统错误
 */

const ERROR_CODES = {
  // ========== 通用错误 (1xxx) ==========
  SUCCESS: { code: 0, message: '操作成功' },
  PARAM_ERROR: { code: 1001, message: '参数错误' },
  PARAM_MISSING: { code: 1002, message: '缺少必要参数' },
  DATA_NOT_FOUND: { code: 1003, message: '数据不存在' },
  DATA_EXIST: { code: 1004, message: '数据已存在' },
  OPERATION_FAILED: { code: 1005, message: '操作失败' },
  NETWORK_ERROR: { code: 1006, message: '网络请求失败' },
  SERVER_ERROR: { code: 1007, message: '服务器错误' },
  REQUEST_TIMEOUT: { code: 1008, message: '请求超时' },
  FREQUENT_REQUEST: { code: 1009, message: '请求过于频繁，请稍后重试' },
  FEATURE_NOT_SUPPORT: { code: 1010, message: '该功能暂不支持' },

  // ========== 认证/权限错误 (2xxx) ==========
  NOT_LOGGED_IN: { code: 2001, message: '请先登录' },
  TOKEN_EXPIRED: { code: 2002, message: '登录已过期，请重新登录' },
  TOKEN_INVALID: { code: 2003, message: '登录信息无效' },
  PERMISSION_DENIED: { code: 2004, message: '无权限操作' },
  USER_DISABLED: { code: 2005, message: '账号已被禁用' },

  // ========== 订单相关错误 (3xxx) ==========
  ORDER_NOT_FOUND: { code: 3001, message: '订单不存在' },
  ORDER_CANNOT_CANCEL: { code: 3002, message: '当前状态无法取消订单' },
  ORDER_ALREADY_PAID: { code: 3003, message: '订单已支付' },
  ORDER_ALREADY_CANCELLED: { code: 3004, message: '订单已取消' },
  ORDER_ALREADY_COMPLETED: { code: 3005, message: '订单已完成' },
  ORDER_STATUS_ERROR: { code: 3006, message: '订单状态异常' },
  ORDER_PRICE_CHANGED: { code: 3007, message: '价格已变动，请重新下单' },
  ADDRESS_INVALID: { code: 3008, message: '地址信息不完整' },
  GOODS_INFO_INVALID: { code: 3009, message: '货物信息不完整' },
  VEHICLE_TYPE_INVALID: { code: 3010, message: '车型信息无效' },
  BOOK_TIME_INVALID: { code: 3011, message: '预约时间无效' },

  // ========== 支付相关错误 (4xxx) ==========
  PAYMENT_FAILED: { code: 4001, message: '支付失败' },
  PAYMENT_CANCELLED: { code: 4002, message: '支付已取消' },
  PAYMENT_TIMEOUT: { code: 4003, message: '支付超时' },
  BALANCE_INSUFFICIENT: { code: 4004, message: '余额不足' },
  COUPON_NOT_AVAILABLE: { code: 4005, message: '优惠券不可用' },
  COUPON_EXPIRED: { code: 4006, message: '优惠券已过期' },
  COUPON_USED: { code: 4007, message: '优惠券已使用' },

  // ========== 司机相关错误 (5xxx) ==========
  DRIVER_NOT_FOUND: { code: 5001, message: '司机不存在' },
  DRIVER_OFFLINE: { code: 5002, message: '司机已下线' },
  DRIVER_BUSY: { code: 5003, message: '司机正在服务中' },
  DRIVER_CERTIFICATION_PENDING: { code: 5004, message: '司机认证审核中' },
  DRIVER_CERTIFICATION_FAILED: { code: 5005, message: '司机认证未通过' },
  NO_DRIVER_AVAILABLE: { code: 5006, message: '暂无可用司机' },
  GRAB_FAILED: { code: 5007, message: '抢单失败' },
  ORDER_ALREADY_GRABBED: { code: 5008, message: '订单已被抢' },

  // ========== 钱包相关错误 (6xxx) ==========
  WALLET_NOT_FOUND: { code: 6001, message: '钱包不存在' },
  WITHDRAW_MIN_AMOUNT: { code: 6002, message: '最低提现50元' },
  WITHDRAW_BALANCE_INSUFFICIENT: { code: 6003, message: '余额不足' },
  WITHDRAW_FREQUENCY_LIMIT: { code: 6004, message: '今日提现次数已用完' },
  BANK_CARD_MAX_LIMIT: { code: 6005, message: '最多只能绑定3张银行卡' },
  BANK_CARD_CANNOT_DELETE_DEFAULT: { code: 6006, message: '默认银行卡无法删除' },
  BANK_CARD_NOT_FOUND: { code: 6007, message: '银行卡不存在' },

  // ========== 系统错误 (9xxx) ==========
  SYSTEM_ERROR: { code: 9001, message: '系统错误' },
  SYSTEM_MAINTAINING: { code: 9002, message: '系统维护中' },
  DATA_ABNORMAL: { code: 9003, message: '数据异常' },
  UNKNOWN_ERROR: { code: 9999, message: '未知错误' }
};

/**
 * 根据错误码获取错误信息
 * @param {number|string} code 错误码
 * @param {string} defaultMessage 默认消息
 * @returns {string} 错误信息
 */
function getErrorMessage(code, defaultMessage = '操作失败') {
  for (const key of Object.keys(ERROR_CODES)) {
    if (ERROR_CODES[key].code === code) {
      return ERROR_CODES[key].message;
    }
  }
  return defaultMessage;
}

/**
 * 根据错误码获取错误定义
 * @param {number|string} code 错误码
 * @returns {object} 错误定义 { code, message }
 */
function getError(code) {
  for (const key of Object.keys(ERROR_CODES)) {
    if (ERROR_CODES[key].code === code) {
      return ERROR_CODES[key];
    }
  }
  return { code, message: '未知错误' };
}

/**
 * 判断是否为成功
 * @param {number} code 错误码
 * @returns {boolean}
 */
function isSuccess(code) {
  return code === 0 || code === ERROR_CODES.SUCCESS.code;
}

/**
 * 判断是否需要登录
 * @param {number} code 错误码
 * @returns {boolean}
 */
function isNeedLogin(code) {
  return code === ERROR_CODES.NOT_LOGGED_IN.code ||
         code === ERROR_CODES.TOKEN_EXPIRED.code ||
         code === ERROR_CODES.TOKEN_INVALID.code;
}

module.exports = {
  ERROR_CODES,
  getErrorMessage,
  getError,
  isSuccess,
  isNeedLogin
};
