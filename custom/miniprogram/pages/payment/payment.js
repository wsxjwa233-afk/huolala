// pages/payment/payment.js
// MD3 收银台：承接 confirmOrder 跳转，完成支付推进与订单跟踪跳转
const app = getApp();
const toast = require('../../utils/toast');
const { emit, EVENTS } = require('../../utils/eventBus');
const { authCloudCall } = require('../../utils/request');
const orderStore = require('../../utils/store/orderStore');

Page({
  data: {
    orderId: '',
    orderNo: '',
    amount: 0,
    balance: 0, // 钱包余额（演示环境 mock 为 0）
    paymentMethod: 'wechat',
    paymentMethods: [
      { id: 'wechat', name: '微信支付', icon: 'wechat', desc: '推荐' },
      { id: 'balance', name: '钱包余额', icon: 'wallet', desc: '¥0.00' }
    ]
  },

  onLoad(options) {
    const { orderId, orderNo, amount } = options;
    this.setData({
      orderId: orderId || '',
      orderNo: orderNo || '',
      amount: Number(amount) || 0
    });

    // 演示环境：查询钱包余额（无钱包则视为 0，展示"余额不足"引导）
    this.loadBalance();
  },

  // 查询钱包余额（Mock：无钱包数据时余额为 0）
  loadBalance() {
    authCloudCall('wallet', {
      action: 'getWalletInfo',
      data: {}
    }, { showError: false, showLoading: false }).then((res) => {
      const balance = res?.balance || 0;
      this.setData({
        balance,
        paymentMethods: this.data.paymentMethods.map(m =>
          m.id === 'balance' ? { ...m, desc: `¥${Number(balance).toFixed(2)}` } : m
        )
      });
    }).catch(() => {
      // 无钱包时保持 ¥0.00
    });
  },

  // 选择支付方式
  onSelectPayment(e) {
    const { id } = e.currentTarget.dataset;
    this.setData({ paymentMethod: id });
  },

  // 确认支付
  async onConfirmPay() {
    const { orderId, orderNo, amount, paymentMethod, balance } = this.data;

    if (!orderId) {
      toast.error('订单参数缺失');
      return;
    }

    // 余额不足校验：选择钱包但余额不足时拦截
    if (paymentMethod === 'balance' && balance < amount) {
      toast.warning('余额不足，请选择微信支付');
      return;
    }

    wx.showLoading({ title: '支付中...' });

    try {
      // 1. 创建支付（Mock 模式直接返回支付参数；金额由服务端从订单读取，防篡改）
      await authCloudCall('payment', {
        action: 'createPayment',
        data: { orderId }
      }, { showLoading: false });

      // 2. 支付成功，调用 order.pay 推进订单状态 → matching
      await authCloudCall('order', {
        action: 'pay',
        data: { orderId }
      }, { showLoading: false });

      // 3. 更新本地当前订单状态并广播
      const current = orderStore.getCurrentOrder();
      if (current && current._id === orderId) {
        const updated = { ...current, status: 'matching' };
        orderStore.setCurrentOrder(updated);
        emit(EVENTS.ORDER_STATUS_CHANGED, { orderNo, newStatus: 'matching' });
      }

      wx.hideLoading();
      toast.success('支付成功');

      setTimeout(() => {
        wx.redirectTo({ url: '/pages/orderTracking/orderTracking' });
      }, 600);
    } catch (err) {
      wx.hideLoading();
      console.error('[payment] 支付失败:', err);
      toast.error('支付失败，请重试');
    }
  }
});
