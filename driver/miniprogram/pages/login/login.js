// pages/login/login.js
const app = getApp();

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
    // 检查是否已登录
    const driverInfo = wx.getStorageSync('driverInfo');
    if (driverInfo && driverInfo._id) {
      wx.switchTab({ url: '/pages/workbench/workbench' });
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

  onAgreeChange(e) {
    const agreed = e.detail.value.includes('agree');
    this.setData({ agreed });
    this.updateCanLogin({ agreed });
  },

  // 协议勾选（MD3 自定义 checkbox）
  onAgreeTap() {
    const agreed = !this.data.agreed;
    this.setData({ agreed });
    this.updateCanLogin({ agreed });
  },

  updateCanLogin(partialData) {
    const data = { ...this.data, ...partialData };
    // 只检查手机号格式和协议勾选，验证码非必须（未注册司机直接创建账号）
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

    // 演示模式：直接发送
    this.setData({ codeSent: true, codeCountdown: 60 });
    this.updateCanLogin({ codeSent: true });

    wx.showToast({
      title: '验证码已发送（演示模式）',
      icon: 'none'
    });

    // 演示模式下自动填充验证码方便测试
    setTimeout(() => {
      this.setData({ smsCode: '123456' });
    }, 500);

    // 倒计时
    this._smsTimer = setInterval(() => {
      const countdown = this.data.codeCountdown - 1;
      if (countdown <= 0) {
        clearInterval(this._smsTimer);
      }
      this.setData({ codeCountdown: countdown });
    }, 1000);
  },

  onLogin() {
    const { phone, smsCode, agreed, codeSent } = this.data;

    if (!agreed) {
      wx.showToast({ title: '请先同意司机协议', icon: 'none' });
      return;
    }

    if (!codeSent) {
      wx.showToast({ title: '请先获取验证码', icon: 'none' });
      return;
    }

    if (smsCode.length < 4) {
      wx.showToast({ title: '请输入6位验证码', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '登录中...' });

    // 尝试通过环境共享调用云函数
    this.tryCloudLogin(phone, smsCode);
  },

  async tryCloudLogin(phone, code) {
    try {
      const c1 = new wx.cloud.Cloud({
        resourceAppid: 'wxc58e12c804b8411f',
        resourceEnv: 'cloud1-d7gd75mqs954fdf5b',
      })
      await c1.init()

      const result = await c1.callFunction({
        name: 'login-driver',
        data: {
          action: 'login',
          data: { phone: phone || '13800138888', code: code || '123456' }
        }
      })

      wx.hideLoading()
      console.log('司机登录结果:', result)

      if (result.result && result.result.code === 0) {
        const driver = result.result.data.driver
        app.setDriverInfo(driver)
        wx.showToast({ title: '登录成功', icon: 'success' })
        wx.switchTab({ url: '/pages/workbench/workbench' })
      } else {
        wx.hideLoading()
        wx.showToast({ title: result.result?.message || '登录失败', icon: 'none' })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('云函数调用失败:', err)
      wx.showToast({ title: '网络错误，请重试', icon: 'none' })
    }
  },

  switchToCustom() {
    // 提示用户切换到用户端
    wx.showModal({
      title: '切换端口',
      content: '请在微信中重新扫码打开"货拉拉用户端"小程序',
      showCancel: false,
      confirmText: '知道了'
    });
  }
});
