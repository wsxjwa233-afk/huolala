/**
 * 货拉拉司机端小程序
 */
App({
  globalData: {
    // 云环境 ID
    env: 'cloud1-d7gd75mqs954fdf5b',

    // 司机信息
    driverInfo: null,

    // 当前订单
    currentOrder: null,

    // 在线状态
    onlineStatus: 'offline'
  },

  onLaunch: function () {
    // 检查登录状态
    this.checkLogin();

    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true
      });
    }
  },

  /**
   * 检查登录状态
   */
  checkLogin: function () {
    const driverInfo = wx.getStorageSync('driverInfo');
    if (driverInfo && driverInfo._id) {
      this.globalData.driverInfo = driverInfo;
      return true;
    }
    return false;
  },

  /**
   * 设置司机信息
   */
  setDriverInfo: function (driverInfo) {
    this.globalData.driverInfo = driverInfo;
    wx.setStorageSync('driverInfo', driverInfo);
  },

  /**
   * 清除司机信息（退出登录）
   */
  clearDriverInfo: function () {
    this.globalData.driverInfo = null;
    this.globalData.currentOrder = null;
    this.globalData.onlineStatus = 'offline';
    wx.removeStorageSync('driverInfo');
  },

  /**
   * 云函数调用封装（通过环境共享跨账号调用）
   */
  callCloudFunction: function (name, data) {
    const c1 = new wx.cloud.Cloud({
      resourceAppid: 'wxc58e12c804b8411f',
      resourceEnv: 'cloud1-d7gd75mqs954fdf5b',
    })
    return c1.init().then(() => {
      return c1.callFunction({ name, data })
    })
  },

  /**
   * 显示加载中
   */
  showLoading: function (title = '加载中...') {
    wx.showLoading({
      title: title,
      mask: true
    });
  },

  /**
   * 隐藏加载
   */
  hideLoading: function () {
    wx.hideLoading();
  },

  /**
   * 显示成功提示
   */
  showSuccess: function (title = '成功', duration = 1500) {
    wx.showToast({
      title: title,
      icon: 'success',
      duration: duration
    });
  },

  /**
   * 显示失败提示
   */
  showError: function (title = '失败', duration = 1500) {
    wx.showToast({
      title: title,
      icon: 'error',
      duration: duration
    });
  }
});
