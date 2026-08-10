/**
 * 订单状态配置
 * 统一管理所有订单状态的定义，包括显示文本、颜色等
 * 供用户端和司机端共同使用
 */

/**
 * 订单状态枚举与显示配置
 * key: 状态值
 * value: { text: 显示文本, color: 颜色代码 }
 */
const ORDER_STATUS_CONFIG = {
  // 用户端状态
  pending: { text: '待支付', color: '#F59E0B' },
  paid: { text: '已支付', color: '#3B82F6' },
  matching: { text: '匹配中', color: '#8B5CF6' },
  accepted: { text: '已接单', color: '#3B82F6' },
  arriving: { text: '前往中', color: '#3B82F6' },
  loading: { text: '装货中', color: '#3B82F6' },
  transporting: { text: '运输中', color: '#3B82F6' },
  arrived: { text: '已到达', color: '#10B981' },
  completed: { text: '已完成', color: '#10B981' },
  cancelled: { text: '已取消', color: '#9CA3AF' },

  // 司机端专用状态
  to_arrive: { text: '前往装货', color: '#3B82F6' },
  at_pickup: { text: '到达装货地', color: '#3B82F6' },
  start_transport: { text: '开始运输', color: '#3B82F6' },
  at_dropoff: { text: '到达卸货地', color: '#10B981' }
};

/**
 * 获取状态显示信息
 * @param {string} status 状态值
 * @returns {object} { text, color }
 */
function getStatusConfig(status) {
  return ORDER_STATUS_CONFIG[status] || { text: '未知状态', color: '#9CA3AF' };
}

/**
 * 获取状态文本
 * @param {string} status 状态值
 * @returns {string}
 */
function getStatusText(status) {
  return getStatusConfig(status).text;
}

/**
 * 获取状态颜色
 * @param {string} status 状态值
 * @returns {string}
 */
function getStatusColor(status) {
  return getStatusConfig(status).color;
}

/**
 * 订单状态枚举
 */
const OrderStatus = {
  // 待处理
  PENDING: 'pending',           // 待支付
  PAID: 'paid',               // 已支付
  MATCHING: 'matching',        // 匹配中

  // 司机接单
  ACCEPTED: 'accepted',        // 已接单

  // 履约流程（司机端）
  ARRIVING: 'arriving',        // 前往中
  TO_ARRIVE: 'to_arrive',     // 前往装货
  AT_PICKUP: 'at_pickup',     // 到达装货地
  LOADING: 'loading',          // 装货中
  START_TRANSPORT: 'start_transport', // 开始运输
  TRANSPORTING: 'transporting', // 运输中
  AT_DROPOFF: 'at_dropoff',   // 到达卸货地

  // 履约完成
  ARRIVED: 'arrived',          // 已到达
  COMPLETED: 'completed',     // 已完成

  // 终止
  CANCELLED: 'cancelled'      // 已取消
};

/**
 * 司机状态枚举
 */
const DriverStatus = {
  PENDING: 'pending',          // 待认证
  APPROVED: 'approved',        // 已认证
  REJECTED: 'rejected'        // 认证被拒
};

/**
 * 司机在线状态枚举
 */
const OnlineStatus = {
  ONLINE: 'online',            // 在线接单
  OFFLINE: 'offline',         // 离线
  RESTING: 'resting'          // 休息中
};

/**
 * 服务类型枚举
 */
const ServiceType = {
  HAUL: 'haul',               // 拉货
  MOVE: 'move',               // 搬家
  PORTER: 'porter'            // 搬运工
};

/**
 * 支付状态枚举
 */
const PaymentStatus = {
  UNPAID: 'unpaid',           // 未支付
  PAID: 'paid',              // 已支付
  REFUNDED: 'refunded',      // 已退款
  FAILED: 'failed'           // 支付失败
};

module.exports = {
  // 状态配置
  ORDER_STATUS_CONFIG,
  getStatusConfig,
  getStatusText,
  getStatusColor,

  // 枚举
  OrderStatus,
  DriverStatus,
  OnlineStatus,
  ServiceType,
  PaymentStatus
};
