// pages/orderExecute/orderExecute.js
const app = getApp();
const { callCloudSimple } = require('../../utils/cloud');

const EXEC_STEPS = ['前往装货', '到达装货', '开始运输', '到达卸货'];

const STEP_POSITIONS = [
  { left: 15, top: 58 },
  { left: 30, top: 45 },
  { left: 55, top: 32 },
  { left: 80, top: 28 }
];

const STEP_ACTIONS = ['arrivedOrigin', 'loadedCargo', 'arrivedDest', 'completeOrder'];

// 状态 → 执行步骤索引（云函数未返回 execStep 时兜底推导）
const STATUS_EXEC_STEP = {
  accepted: 0,
  loading: 1,
  transporting: 2,
  arrived: 3,
  completed: 4
};

Page({
  data: {
    execStep: -1,
    execTitle: '准备执行',
    driverPinLeft: 15,
    driverPinTop: 58,
    order: null,
    steps: EXEC_STEPS.map((label, i) => ({ label, state: 'pending' })),
    checkNavDone: false,
    checkArriveDone: false,
    checkStartDone: false,
    checkFinishDone: false,
    orderId: '',
    fromLat: '',
    fromLng: '',
    toLat: '',
    toLng: '',
    customerPhone: '',
    shipperName: '',
    shipperPhone: '',
    shipperInitial: '货'
  },

  // 打卡公共方法：调用云函数并校验返回码
  // confirmText 传入时先弹二次确认（关键节点防误触，如开始运输/到达卸货/完成订单）
  async callExecAction(action, confirmText) {
    if (confirmText) {
      const ok = await new Promise(resolve => {
        wx.showModal({
          title: '操作确认',
          content: confirmText,
          confirmColor: '#DC2626',
          success: (r) => resolve(r.confirm)
        });
      });
      if (!ok) return false;
    }

    wx.showLoading({ title: '确认中...' })
    try {
      const res = await callCloudSimple('driver-order', {
        action: action,
        data: { orderId: this.data.orderId }
      })
      wx.hideLoading()
      if (res.result && res.result.code === 0) {
        return true
      }
      wx.showToast({ title: res.result?.message || '操作失败', icon: 'none' })
      return false
    } catch (e) {
      wx.hideLoading()
      console.error(`[${action}] 失败:`, e)
      wx.showToast({ title: '网络错误，请重试', icon: 'none' })
      return false
    }
  },

  onLoad() {
    this.loadOrder();
  },

  onShow() {
    if (!app.globalData.driverInfo) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
    // 每次显示刷新订单（获取最新状态与货主真实号码）
    this.refreshOrder();
  },

  async refreshOrder() {
    try {
      const res = await callCloudSimple('driver-order', { action: 'getCurrentOrder' })
      if (res.result && res.result.code === 0 && res.result.data && res.result.data.order) {
        app.globalData.currentOrder = res.result.data.order
        this.loadOrder()
      }
    } catch (e) {
      console.error('刷新订单失败:', e)
    }
  },

  loadOrder() {
    const order = app.globalData.currentOrder;
    if (!order) return;

    const execStep = order.execStep !== undefined
      ? order.execStep
      : (STATUS_EXEC_STEP[order.status] !== undefined ? STATUS_EXEC_STEP[order.status] : 0);
    const pos = STEP_POSITIONS[execStep] || STEP_POSITIONS[0];
    const steps = EXEC_STEPS.map((label, i) => {
      let state = 'pending';
      if (i < execStep) state = 'done';
      else if (i === execStep) state = 'now';
      return { label, state };
    });

    // 货主信息（取真实号码）
    const shipperName = order.customerName || order.userName || '货主';
    const shipperPhone = order.userPhoneRaw || order.userPhone || order.customerPhone || '';

    this.setData({
      order,
      execStep,
      shipperName,
      shipperPhone,
      shipperInitial: shipperName.charAt(0),
      orderId: order._id || order.id || '',
      fromLat: order.fromAddress?.lat || order.fromLat || '',
      fromLng: order.fromAddress?.lng || order.fromLng || '',
      toLat: order.toAddress?.lat || order.toLat || '',
      toLng: order.toAddress?.lng || order.toLng || '',
      customerPhone: shipperPhone,
      execTitle: EXEC_STEPS[execStep] || '进行中',
      driverPinLeft: pos.left,
      driverPinTop: pos.top,
      steps,
      checkNavDone: execStep > 0,
      checkArriveDone: execStep > 1,
      checkStartDone: execStep > 2,
      checkFinishDone: execStep > 3
    });
  },

  moveDriver(step) {
    const pos = STEP_POSITIONS[step] || STEP_POSITIONS[0];
    this.setData({ driverPinLeft: pos.left, driverPinTop: pos.top });
  },

  updateSteps(step) {
    const steps = EXEC_STEPS.map((label, i) => {
      let state = 'pending';
      if (i < step) state = 'done';
      else if (i === step) state = 'now';
      return { label, state };
    });
    this.setData({ steps, execStep: step, execTitle: EXEC_STEPS[step] || '进行中' });
  },

  async onNav() {
    const { fromLat, fromLng, fromAddress } = this.data;
    this.setData({ checkNavDone: true });

    if (fromLat && fromLng) {
      wx.openLocation({
        latitude: parseFloat(fromLat),
        longitude: parseFloat(fromLng),
        name: fromAddress?.name || '装货地点',
        scale: 16
      });
    } else {
      wx.showToast({ title: '装货地点坐标缺失', icon: 'none' });
    }
  },

  async onArrive() {
    if (this.data.execStep < 0) {
      wx.showToast({ title: '请先导航前往', icon: 'none' });
      return;
    }
    if (this.data.execStep !== 0) return;

    const ok = await this.callExecAction('arrivedOrigin', '确认已到达装货地点，开始装货？')
    if (!ok) return
    this.moveDriver(1)
    this.updateSteps(1)
    this.setData({ checkArriveDone: true })
    app.globalData.currentOrder = { ...this.data.order, execStep: 1 }
    wx.showToast({ title: '已确认到达装货地点', icon: 'success' })
  },

  async onStartTransport() {
    if (this.data.execStep !== 1) return

    const ok = await this.callExecAction('loadedCargo', '确认货物已装车完毕，开始运输？')
    if (!ok) return
    this.moveDriver(2)
    this.updateSteps(2)
    app.globalData.currentOrder = { ...this.data.order, execStep: 2 }
    wx.showToast({ title: '已开始运输，请安全驾驶', icon: 'success' })
  },

  async onArrivedDest() {
    const ok = await this.callExecAction('arrivedDest', '确认已到达卸货地点？')
    if (!ok) return
    this.moveDriver(3)
    this.updateSteps(3)
    this.setData({ checkFinishDone: true })
    app.globalData.currentOrder = { ...this.data.order, execStep: 3 }
    wx.showToast({ title: '已到达目的地', icon: 'success' })
  },

  async onComplete() {
    if (this.data.execStep !== 2 && this.data.execStep !== 3) return

    if (this.data.execStep === 2) {
      await this.onArrivedDest()
      return
    }

    const ok = await this.callExecAction('completeOrder', '确认货物已卸完，完成订单？完成后将结算收入')
    if (!ok) return
    this.setData({ checkFinishDone: true })

    const income = this.data.order.pricing?.total || this.data.order.estimatedIncome || 0
    app.globalData.currentOrder = { ...this.data.order, execStep: 4, status: 'completed' }

    wx.showToast({ title: `订单已完成，收入 ¥${income}`, icon: 'success' })

    setTimeout(() => {
      app.globalData.currentOrder = null
      wx.switchTab({ url: '/pages/workbench/workbench' })
    }, 1500)
  },

  onCall() {
    const phone = this.data.shipperPhone || this.data.customerPhone || '';
    if (phone) {
      wx.makePhoneCall({ phoneNumber: phone });
    } else {
      wx.showToast({ title: '无法获取货主电话', icon: 'none' });
    }
  },

  onChat() {
    const order = this.data.order || {};
    wx.navigateTo({
      url: `/pages/chat/chat?orderId=${this.data.orderId}&orderNo=${order.orderNo || ''}&userName=${encodeURIComponent(order.userName || '货主')}&userOpenid=${order.userOpenid || order.openid || ''}`
    });
  },

  // 司机取消订单（仅已接单未出发时可取消）
  onCancelOrder() {
    if (this.data.execStep >= 1) {
      wx.showToast({ title: '已出发装货，无法取消', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '取消订单',
      content: '确定要取消此订单吗？取消后将无法恢复',
      confirmColor: '#EF4444',
      success: async (res) => {
        if (!res.confirm) return;

        wx.showLoading({ title: '取消中...' });
        try {
          const r = await callCloudSimple('driver-order', {
            action: 'cancelOrder',
            data: { orderId: this.data.orderId, reason: '司机主动取消' }
          });
          wx.hideLoading();
          if (r.result && r.result.code === 0) {
            wx.showToast({ title: '已取消接单，订单重新匹配中', icon: 'none' });
            app.globalData.currentOrder = null;
            setTimeout(() => {
              wx.switchTab({ url: '/pages/workbench/workbench' });
            }, 1000);
          } else {
            wx.showToast({ title: r.result?.message || '取消失败', icon: 'none' });
          }
        } catch (e) {
          wx.hideLoading();
          console.error('取消订单失败:', e);
          wx.showToast({ title: '网络错误，请重试', icon: 'none' });
        }
      }
    });
  },

  goToPool() {
    wx.switchTab({ url: '/pages/orderPool/orderPool' });
  }
});