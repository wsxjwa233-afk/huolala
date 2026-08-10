// pages/login/index.js
const app = getApp();
const { callCloud } = require('../../utils/cloud');

Page({
  data: {
    phone: '',
    code: '',
    countdown: 0,
    timer: null
  },

  onLoad() {
    // 检查是否已登录
    if (app.checkLogin()) {
      this.goToWorkbench();
    }
  },

  onPhoneInput(e) {
    this.setData({ phone: e.detail.value });
  },

  onCodeInput(e) {
    this.setData({ code: e.detail.value });
  },

  // 发送验证码
  sendCode() {
    const { phone, countdown } = this.data;
    if (countdown > 0) return;

    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }

    // 模拟发送验证码（实际应调用云函数发送短信）
    wx.showToast({ title: '验证码已发送', icon: 'success' });

    // 开始倒计时
    this.setData({ countdown: 60 });
    const timer = setInterval(() => {
      const newCount = this.data.countdown - 1;
      if (newCount <= 0) {
        clearInterval(timer);
        this.setData({ countdown: 0, timer: null });
      } else {
        this.setData({ countdown: newCount });
      }
    }, 1000);
    this.data.timer = timer;
  },

  // 执行登录
  async doLogin() {
    const { phone, code } = this.data;

    if (!phone || phone.length !== 11) {
      wx.showToast({ title: '请输入手机号', icon: 'none' });
      return;
    }

    if (!code || code.length !== 6) {
      wx.showToast({ title: '请输入6位验证码', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '登录中...' });

    try {
      const res = await callCloud('login-driver', {
        action: 'login',
        data: { phone, code }
      });

      // 保存司机信息
      app.setDriverInfo(res.driver);

      wx.hideLoading();
      wx.showToast({
        title: res.driver.isNewDriver ? '注册成功' : '登录成功',
        icon: 'success'
      });

      // 跳转到工作台
      setTimeout(() => {
        this.goToWorkbench();
      }, 1500);

    } catch (err) {
      wx.hideLoading();
      console.error('登录失败:', err);
    }
  },

  goToWorkbench() {
    wx.switchTab({ url: '/pages/workbench/workbench' });
  },

  showAgreement() {
    wx.showModal({
      title: '司机服务协议',
      content: '这里是司机服务协议的内容...',
      showCancel: false
    });
  },

  showPrivacy() {
    wx.showModal({
      title: '隐私政策',
      content: '这里是隐私政策的内容...',
      showCancel: false
    });
  },

  onUnload() {
    // 清除定时器
    if (this.data.timer) {
      clearInterval(this.data.timer);
    }
  }
});
