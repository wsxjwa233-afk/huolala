/**
 * @fileoverview 类型定义文件
 * 所有云函数和前端代码的字段必须与这里的定义一致
 */

/**
 * @typedef {Object} Address
 * @property {string} name - 地址名称
 * @property {string} detail - 详细地址
 * @property {number} lat - 纬度
 * @property {number} lng - 经度
 */

/**
 * @typedef {Object} Pricing
 * @property {number} start - 起步价
 * @property {number} mile - 里程费
 * @property {number} extra - 附加费
 * @property {number} coupon - 优惠券抵扣
 * @property {number} total - 总价
 */

/**
 * 订单状态枚举
 * @enum {string}
 */
const OrderStatus = {
  // 待处理
  PENDING: 'pending',           // 待支付
  PAID: 'paid',              // 已支付
  MATCHING: 'matching',       // 匹配中

  // 司机接单
  ACCEPTED: 'accepted',        // 已接单

  // 履约流程
  ARRIVING: 'arriving',       // 前往中
  TO_ARRIVE: 'to_arrive',    // 前往装货（司机端）
  AT_PICKUP: 'at_pickup',    // 到达装货地（司机端）
  LOADING: 'loading',         // 装货中
  START_TRANSPORT: 'start_transport', // 开始运输（司机端）
  TRANSPORTING: 'transporting',// 运输中
  AT_DROPOFF: 'at_dropoff',  // 到达卸货地（司机端）

  // 履约完成
  ARRIVED: 'arrived',         // 已到达
  COMPLETED: 'completed',     // 已完成

  // 终止
  CANCELLED: 'cancelled'     // 已取消
};

/**
 * 司机状态枚举
 * @enum {string}
 */
const DriverStatus = {
  PENDING: 'pending',      // 待认证
  APPROVED: 'approved',    // 已认证
  REJECTED: 'rejected'    // 认证被拒
};

/**
 * 司机在线状态枚举
 * @enum {string}
 */
const OnlineStatus = {
  ONLINE: 'online',        // 在线接单
  OFFLINE: 'offline',     // 离线
  RESTING: 'resting'      // 休息中
};

/**
 * 支付状态枚举
 * @enum {string}
 */
const PaymentStatus = {
  UNPAID: 'unpaid',      // 未支付
  PAID: 'paid',          // 已支付
  REFUNDED: 'refunded',  // 已退款
  FAILED: 'failed'       // 支付失败
};

/**
 * 服务类型枚举
 * @enum {string}
 */
const ServiceType = {
  HAUL: 'haul',           // 拉货
  MOVE: 'move',           // 搬家
  PORTER: 'porter'        // 搬运工
};

/**
 * @typedef {Object} Order
 * @property {string} _id - 订单 ID（数据库主键）
 * @property {string} orderNo - 订单编号
 * @property {string} openid - 用户 openid
 * @property {Address} fromAddress - 起点地址
 * @property {Address} toAddress - 终点地址
 * @property {string} serviceType - 服务类型
 * @property {string} vehicleType - 车辆类型
 * @property {string} vehicleName - 车辆名称
 * @property {Pricing} pricing - 计价信息
 * @property {string} status - 订单状态
 * @property {string} paymentStatus - 支付状态
 * @property {string} driverId - 司机 ID
 * @property {string} driverName - 司机姓名
 * @property {string} driverPhone - 司机电话
 * @property {number} driverRating - 司机评分
 * @property {string} vehiclePlate - 车牌号
 * @property {Date} createTime - 创建时间
 * @property {Date} updateTime - 更新时间
 */

/**
 * @typedef {Object} Driver
 * @property {string} _id - 司机 ID
 * @property {string} openid - 司机 openid
 * @property {string} name - 姓名
 * @property {string} phone - 手机号
 * @property {string} status - 认证状态
 * @property {string} vehicleType - 车辆类型
 * @property {string} vehiclePlate - 车牌号
 * @property {number} rating - 评分
 * @property {string} avatar - 头像
 * @property {string} onlineStatus - 在线状态
 */

/**
 * @typedef {Object} Wallet
 * @property {string} _id - 钱包 ID
 * @property {string} driverId - 司机 ID
 * @property {number} availableBalance - 可用余额
 * @property {number} frozenBalance - 冻结金额
 * @property {number} totalBalance - 总余额
 */

/**
 * @typedef {Object} Coupon
 * @property {string} _id - 优惠券 ID
 * @property {string} name - 名称
 * @property {string} type - 类型
 * @property {number} amount - 优惠金额
 * @property {number} minAmount - 最低消费
 * @property {Date} expireTime - 过期时间
 * @property {string} status - 状态
 */

/**
 * @typedef {Object} ApiResponse
 * @property {number} code - 状态码，0 表示成功
 * @property {string} message - 消息
 * @property {*} data - 数据
 * @property {number} timestamp - 时间戳
 */

/**
 * @typedef {Object} PageResponse
 * @property {Array} list - 数据列表
 * @property {number} total - 总条数
 * @property {number} page - 当前页
 * @property {number} pageSize - 每页条数
 */

module.exports = {
  OrderStatus,
  DriverStatus,
  OnlineStatus,
  ServiceType,
  PaymentStatus
};
