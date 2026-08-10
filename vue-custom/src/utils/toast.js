/**
 * 统一提示工具（uni-app 版，替代散落的 uni.showToast）
 */
export function showToast(title, icon = 'none', duration = 2000) {
  uni.showToast({ title, icon, duration })
}

export const toast = {
  success(title) { showToast(title, 'success') },
  error(title) { showToast(title, 'none') },
  info(title) { showToast(title, 'none') },
  warning(title) { showToast(title, 'none') },
  short(title) { showToast(title, 'none', 1200) },
  loading(title = '加载中...') {
    uni.showLoading({ title, mask: true })
  },
  hideLoading() {
    uni.hideLoading()
  }
}

export default toast
