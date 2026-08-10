// pages/income/index.js
const app = getApp();
const { callCloudSimple } = require('../../utils/cloud');

Page({
  data: {
    monthIncome: '0',
    todayIncome: '0',
    todayExpense: '0',
    records: [],
    loading: true
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    if (!app.globalData.driverInfo) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  async loadData() {
    this.setData({ loading: true });
    try {
      const [monthRes, todayRes, detailRes] = await Promise.all([
        callCloudSimple('driver-income', { action: 'getStats', data: { period: 'month' } }),
        callCloudSimple('driver-income', { action: 'getStats', data: { period: 'today' } }),
        callCloudSimple('driver-income', { action: 'getDetail', data: { page: 1, pageSize: 30 } })
      ]);

      const monthStats = monthRes.result?.data || {};
      const todayStats = todayRes.result?.data || {};
      const detail = detailRes.result?.data || {};

      const records = (detail.list || []).map((r, i) => ({
        id: r._id || i,
        title: `订单 ${r.orderNo}`,
        sub: `${r.date} · ${r.fromAddress} → ${r.toAddress}`,
        type: 'plus',
        amountText: `+¥${Number(r.income || 0).toFixed(2)}`,
        amount: r.income || 0
      }));

      this.setData({
        monthIncome: Number(monthStats.income || 0).toFixed(2),
        todayIncome: Number(todayStats.income || 0).toFixed(2),
        todayExpense: '0',
        records,
        loading: false
      });
    } catch (e) {
      console.error('加载收入数据失败:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '收入数据加载失败', icon: 'none' });
    }
  },

  goBack() {
    wx.navigateBack();
  }
});
