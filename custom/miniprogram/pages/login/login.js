// pages/login/login.js

const app = getApp();
const { cloudCall } = require('../../utils/request');

Page({
  data: {
    phone: '',
    smsCode: '',
    phoneError: '',
    smsError: '',
    phoneFocus: false,
    smsFocus: false,
    codeCountdown: 0,
    codeSent: false,
    agreed: false,
    canLogin: false
  },

  onLoad() {
    const app = getApp();
    if (app.globalData.isLoggedIn) {
      wx.switchTab({ url: '/pages/home/home' });
    }
  },

  onPhoneInput(e) {
    const phone = e.detail.value;
    this.setData({ phone });
    if (/^1\d{10}$/.test(phone)) {
      this.setData({ phoneError: '' });
    }
    this.updateCanLogin({ phone });
  },

  onPhoneFocus() {
    this.setData({ phoneFocus: true });
  },

  onPhoneBlur() {
    this.setData({ phoneFocus: false });
  },

  onSmsInput(e) {
    const smsCode = e.detail.value;
    this.setData({ smsCode });
    if (smsCode.length >= 4) {
      this.setData({ smsError: '' });
    }
    this.updateCanLogin({ smsCode });
  },

  onSmsFocus() {
    this.setData({ smsFocus: true });
  },

  onSmsBlur() {
    this.setData({ smsFocus: false });
  },

  // 协议勾选：兼容 checkbox-group change 事件与 view tap 事件两种绑定
  onAgreeChange(e) {
    const value = e?.detail?.value;
    const agreed = Array.isArray(value)
      ? value.includes('agree')
      : !this.data.agreed;
    this.setData({ agreed });
    this.updateCanLogin({ agreed });
  },

  updateCanLogin(partialData) {
    const data = { ...this.data, ...partialData };
    const canLogin = /^1\d{10}$/.test(data.phone) && data.agreed;
    this.setData({ canLogin });
  },

  onSendCode() {
    const { phone, codeCountdown } = this.data;

    if (codeCountdown > 0) return;

    if (!/^1\d{10}$/.test(phone)) {
      this.setData({ phoneError: '请输入正确的11位手机号' });
      return;
    }

    // 演示模式：直接显示发送成功（无短信服务，与司机端一致）
    this.setData({ codeSent: true, codeCountdown: 60 });
    this.updateCanLogin({ codeSent: true });

    wx.showToast({ title: '验证码已发送（演示模式）', icon: 'none' });

    const timer = setInterval(() => {
      const countdown = this.data.codeCountdown - 1;
      if (countdown <= 0) {
        clearInterval(timer);
      }
      this.setData({ codeCountdown: countdown });
    }, 1000);
  },

  onLogin() {
    const { phone, smsCode, agreed } = this.data;
    if (!agreed) {
      wx.showToast({ title: '请先同意用户协议', icon: 'none' });
      return;
    }

    if (!/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请输入11位手机号', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '登录中...' });

    cloudCall('login', {
      action: 'login',
      data: {
        phone,
        code: smsCode,
        nickname: '用户' + (phone?.slice(-4) || '8888')
      }
    }).then(result => {
      wx.hideLoading();

      app.globalData.openid = result.user.openid;
      app.globalData.userInfo = result.user;
      app.globalData.isLoggedIn = true;

      wx.setStorageSync('openid', result.user.openid);
      wx.setStorageSync('userInfo', result.user);

      wx.showToast({
        title: result.isNewUser ? '注册成功' : '登录成功',
        icon: 'success'
      });

      wx.switchTab({ url: '/pages/home/home' });
    }).catch(err => {
      wx.hideLoading();
      wx.showToast({ title: '登录失败：' + (err.message || '网络错误'), icon: 'none' });
    });
  },

  goDriverLogin() {
    wx.showToast({
      title: '司机端为独立小程序，请用开发者工具打开 driver 目录',
      icon: 'none',
      duration: 2500
    });
  }
})