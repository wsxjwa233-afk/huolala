// pages/profile/profile.js
const app = getApp();
const { callCloudSimple } = require('../../utils/cloud');

Page({
  data: {
    driverName: '司机',
    driverId: 'DRV00000',
    driverInitial: '张',
    rating: '4.9',
    orderCount: 0,
    monthIncome: '0',
    withdrawable: '0',
    todayIncome: '0',
    learnCount: 0,
    vehicleInfo: ''
  },

  onShow() {
    this.checkLogin();
    this.loadDriverInfo();
    this.loadStats();
  },

  checkLogin() {
    const driverInfo = wx.getStorageSync('driverInfo');
    if (!driverInfo || !driverInfo._id) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  loadDriverInfo() {
    const info = app.globalData.driverInfo || wx.getStorageSync('driverInfo') || {};
    const name = info.name || '司机';
    const initial = name.charAt(0);
    const vehicleInfo = info.vehicleTypeName || info.vehicleType || '';
    this.setData({
      driverName: name,
      driverInitial: initial,
      driverId: info._id ? 'DRV' + info._id.slice(-5).toUpperCase() : 'DRV00000',
      rating: (info.rating || 5.0).toFixed(1),
      orderCount: info.totalOrders || 0,
      vehicleInfo: vehicleInfo ? (info.vehiclePlate ? `${info.vehiclePlate} · ${vehicleInfo}` : vehicleInfo) : ''
    });
  },

  loadStats() {
    this.loadStatsFromCloud();
  },

  // 从云函数加载收入统计（真实数据，替代之前的 storage 假数据）
  async loadStatsFromCloud() {
    try {
      const [monthRes, todayRes] = await Promise.all([
        callCloudSimple('driver-income', { action: 'getStats', data: { period: 'month' } }),
        callCloudSimple('driver-income', { action: 'getStats', data: { period: 'today' } })
      ]);
      const monthStats = monthRes.result?.data || {};
      const todayStats = todayRes.result?.data || {};
      this.setData({
        monthIncome: Number(monthStats.income || 0).toFixed(0),
        withdrawable: Number(monthStats.withdrawable || 0).toFixed(0),
        todayIncome: Number(todayStats.income || 0).toFixed(0),
        learnCount: 0
      });
    } catch (e) {
      console.error('加载收入统计失败:', e);
      this.setData({ monthIncome: '0', withdrawable: '0', todayIncome: '0', learnCount: 0 });
    }
  },

  goToIncome() {
    wx.navigateTo({ url: '/pages/income/index' });
  },

  goToWallet() {
    wx.showToast({ title: '钱包功能开发中', icon: 'none' });
  },

  goToVehicle() {
    wx.navigateTo({ url: '/pages/vehicle/vehicle' });
  },

  goToSettings() {
    wx.showToast({ title: '设置功能开发中', icon: 'none' });
  },

  goToLearn() {
    wx.showToast({ title: '学习中心开发中', icon: 'none' });
  },

  goToHelp() {
    wx.showToast({ title: '帮助与客服开发中', icon: 'none' });
  },

  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确认退出登录？',
      confirmColor: '#DC2626',
      success: (res) => {
        if (res.confirm) {
          app.globalData.driverInfo = null;
          app.globalData.currentOrder = null;
          app.globalData.onlineStatus = 'offline';
          wx.clearStorageSync();
          wx.redirectTo({ url: '/pages/login/login' });
        }
      }
    });
  }
});
