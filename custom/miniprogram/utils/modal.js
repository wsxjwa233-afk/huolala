// utils/modal.js - 统一模态框工具

/**
 * 统一 Modal 封装
 * 提供语义化的模态框方法，替代散落的 wx.showModal
 */

/**
 * 确认对话框
 * @param {object} options 配置项
 * @param {string} options.title 标题
 * @param {string} options.content 内容
 * @param {string} options.confirmText 确认按钮文字
 * @param {string} options.cancelText 取消按钮文字
 * @param {boolean} options.showCancel 是否显示取消按钮
 * @param {string} options.confirmColor 确认按钮颜色
 * @returns {Promise<boolean>} 用户选择
 */
function confirm(options = {}) {
  return new Promise((resolve) => {
    const {
      title = '提示',
      content = '',
      confirmText = '确定',
      cancelText = '取消',
      showCancel = true,
      confirmColor = '#3B82F6'
    } = options;

    wx.showModal({
      title,
      content,
      confirmText,
      cancelText,
      showCancel,
      confirmColor,
      success: (res) => {
        resolve(res.confirm);
      },
      fail: () => {
        resolve(false);
      }
    });
  });
}

/**
 * 警告确认框（红色确认按钮）
 * @param {object} options 配置项
 * @returns {Promise<boolean>} 用户选择
 */
function alert(options = {}) {
  return confirm({
    ...options,
    confirmColor: '#EF4444'
  });
}

/**
 * 成功提示框（绿色确认按钮）
 * @param {object} options 配置项
 * @returns {Promise<boolean>} 用户选择
 */
function success(options = {}) {
  return confirm({
    ...options,
    confirmColor: '#10B981'
  });
}

/**
 * 删除确认框（红色确认按钮）
 * @param {string} content 删除提示内容
 * @returns {Promise<boolean>} 用户选择
 */
function deleteConfirm(content = '确定要删除吗？此操作不可恢复。') {
  return confirm({
    title: '确认删除',
    content,
    confirmText: '删除',
    confirmColor: '#EF4444'
  });
}

/**
 * 取消确认框
 * @param {string} content 取消提示内容
 * @returns {Promise<boolean>} 用户选择
 */
function cancelConfirm(content = '确定要取消吗？') {
  return confirm({
    title: '确认取消',
    content,
    confirmText: '确定取消',
    confirmColor: '#EF4444'
  });
}

/**
 * 操作成功提示框
 * @param {string} message 成功消息
 * @returns {Promise<boolean>}
 */
function done(message = '操作成功') {
  return confirm({
    title: '提示',
    content: message,
    confirmText: '我知道了',
    showCancel: false,
    confirmColor: '#10B981'
  });
}

/**
 * 显示 Toast 后关闭（组合操作）
 * @param {Function} toastFn toast方法
 * @param {string} message 提示消息
 * @returns {Promise<boolean>} Toast 显示后返回 true
 */
function toastThen(toastFn, message) {
  return new Promise((resolve) => {
    toastFn(message);
    setTimeout(() => {
      resolve(true);
    }, 1500);
  });
}

module.exports = {
  confirm,
  alert,
  success,
  deleteConfirm,
  cancelConfirm,
  done,
  toastThen
};
