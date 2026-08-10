// utils/toast.js - 统一轻提示工具

/**
 * 统一 Toast 封装
 * 提供语义化的提示方法，替代散落的 wx.showToast
 */

// 当前 loading 计数器（支持多层 loading）
let loadingCount = 0;

/**
 * 成功提示（绿色勾）
 * @param {string} message 提示文本
 * @param {number} duration 显示时长（毫秒）
 */
function success(message, duration = 2000) {
  wx.showToast({
    title: message,
    icon: 'success',
    duration
  });
}

/**
 * 失败提示（红色叉）
 * @param {string} message 提示文本
 * @param {number} duration 显示时长（毫秒）
 */
function error(message, duration = 3000) {
  wx.showToast({
    title: message,
    icon: 'none',
    duration
  });
}

/**
 * 信息提示（灰色信息图标）
 * @param {string} message 提示文本
 * @param {number} duration 显示时长（毫秒）
 */
function info(message, duration = 2000) {
  wx.showToast({
    title: message,
    icon: 'none',
    duration
  });
}

/**
 * 警告提示（使用 none 图标，标题加感叹号）
 * @param {string} message 提示文本
 * @param {number} duration 显示时长（毫秒）
 */
function warning(message, duration = 2500) {
  wx.showToast({
    title: '⚠️ ' + message,
    icon: 'none',
    duration
  });
}

/**
 * 加载中提示（带遮罩）
 * @param {string} message 提示文本
 */
function loading(message = '加载中...') {
  loadingCount++;
  if (loadingCount === 1) {
    wx.showLoading({ title: message, mask: true });
  }
}

/**
 * 关闭加载提示
 * @param {boolean} force 强制关闭（忽略计数）
 */
function hideLoading(force = false) {
  if (force) {
    loadingCount = 0;
    wx.hideLoading();
    return;
  }

  loadingCount = Math.max(0, loadingCount - 1);
  if (loadingCount === 0) {
    wx.hideLoading();
  }
}

/**
 * 短提示（用于按钮点击反馈等）
 * @param {string} message 提示文本
 */
function short(message) {
  wx.showToast({
    title: message,
    icon: 'none',
    duration: 1500
  });
}

/**
 * 显示自定义图标成功（用于操作完成）
 * @param {string} message 提示文本
 */
function done(message = '操作完成') {
  wx.showToast({
    title: message,
    image: '/miniprogram/assets/icons/check.png',
    duration: 1500
  });
}

module.exports = {
  success,
  error,
  info,
  warning,
  loading,
  hideLoading,
  short,
  done
};
