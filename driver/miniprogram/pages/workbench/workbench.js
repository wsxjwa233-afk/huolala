// pages/workbench/workbench.js
const app = getApp();
const { callCloudSimple } = require('../../utils/cloud');

const CITIES = [
  { id: 'beijing',    name: '北京', abbr: '京' },
  { id: 'shanghai',   name: '上海', abbr: '沪' },
  { id: 'guangzhou',  name: '广州', abbr: '粤' },
  { id: 'shenzhen',   name: '深圳', abbr: '粤' }
];

Page({
  data: {
    driverName: '司机',
    greeting: '下午好',
    onlineStatus: 'offline',
    onlineHours: '0.0',
    todayOrders: 0,
    todayIncome: '0',
    currentOrder: null,
    cities: CITIES,
    currentCity: CITIES[0],
    driverLocation: null  // { lat, lng }
  },

  onLoad() {
    this.checkLogin();
  },

  onShow() {
    this.loadDriverInfo();
    this.restoreOnlineStatus();
    this.loadStats();
    this.loadCurrentOrder();
    this.updateGreeting();
    // 登录后引导获取位置：授权成功即上报云端（用于货源距离匹配 / 用户端位置展示）
    this.requestLocation();
  },

  onHide() {
    this.stopLocationTimer();
    this.stopOrderPolling();
    this.stopStatsRefresh();
  },

  onUnload() {
    this.stopLocationTimer();
    this.stopOrderPolling();
    this.stopStatsRefresh();
  },

  /**
   * 定位模块：获取位置 → 上报云端
   * 首次触发授权弹窗；被拒后引导打开设置页
   */
  requestLocation() {
    const cached = wx.getStorageSync('driverLocation');
    if (cached && cached.lat) {
      this.setData({ driverLocation: cached });
      return;
    }

    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.handleLocationSuccess(res.latitude, res.longitude);
      },
      fail: () => {
        // 无授权记录时引导用户开启（仅提示，不强制）
        wx.getSetting({
          success: (setting) => {
            if (setting.authSetting['scope.userLocation'] === false) {
              wx.showModal({
                title: '需要位置权限',
                content: '开启位置权限后，可获取附近货源并按距离匹配订单',
                confirmText: '去开启',
                success: (r) => {
                  if (r.confirm) {
                    wx.openSetting();
                  }
                }
              });
            }
          }
        });
      }
    });
  },

  // 定位成功：缓存 + 上报云端
  handleLocationSuccess(lat, lng) {
    const coords = { lat, lng };
    this.setData({ driverLocation: coords });
    app.globalData.driverLocation = coords;
    wx.setStorageSync('driverLocation', coords);
    callCloudSimple('driver-status', { action: 'updateLocation', ...coords })
      .catch(() => {});
  },

  // 在线时定时上报位置（30s），保证货源距离与用户端位置展示实时
  startLocationTimer() {
    this.stopLocationTimer();
    this._locTimer = setInterval(() => {
      wx.getLocation({
        type: 'gcj02',
        success: (res) => this.handleLocationSuccess(res.latitude, res.longitude),
        fail: () => {}
      });
    }, 30000);
  },

  stopLocationTimer() {
    if (this._locTimer) {
      clearInterval(this._locTimer);
      this._locTimer = null;
    }
  },

  // 在线时每 20s 轮询一次当前订单（接收系统派单）
  startOrderPolling() {
    this.stopOrderPolling();
    this._orderTimer = setInterval(() => {
      this.loadCurrentOrder();
    }, 20000);
  },

  stopOrderPolling() {
    if (this._orderTimer) {
      clearInterval(this._orderTimer);
      this._orderTimer = null;
    }
  },

  // 每 60s 刷新统计（在线时长/今日收入实时更新）
  startStatsRefresh() {
    this.stopStatsRefresh();
    this._statsTimer = setInterval(() => {
      this.loadStats();
    }, 60000);
  },

  stopStatsRefresh() {
    if (this._statsTimer) {
      clearInterval(this._statsTimer);
      this._statsTimer = null;
    }
  },

  checkLogin() {
    const driverInfo = wx.getStorageSync('driverInfo');
    if (!driverInfo || !driverInfo._id) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  restoreOnlineStatus() {
    const saved = wx.getStorageSync('onlineStatus');
    if (saved) {
      this.setData({ onlineStatus: saved });
      app.globalData.onlineStatus = saved;
    }
  },

  updateGreeting() {
    const hour = new Date().getHours();
    let greeting = '下午好';
    if (hour < 12) greeting = '上午好';
    else if (hour < 14) greeting = '中午好';
    else if (hour < 18) greeting = '下午好';
    else greeting = '晚上好';
    this.setData({ greeting });
  },

  loadDriverInfo() {
    const driverInfo = wx.getStorageSync('driverInfo') || app.globalData.driverInfo;
    if (driverInfo) {
      this.setData({ driverName: driverInfo.name || '司机' });
    }
  },

  async loadStats() {
    try {
      const res = await callCloudSimple('driver-status', {
        action: 'getTodayStats'
      });
      if (res.result && res.result.code === 0) {
        const stats = res.result.data || {};
        this.setData({
          onlineHours: (stats.onlineDuration ? (stats.onlineDuration / 3600).toFixed(1) : '0.0'),
          todayOrders: stats.orderCount || 0,
          todayIncome: (stats.income || 0).toFixed(0)
        });
      }
    } catch (e) {
      console.error('加载统计失败:', e);
      this.setData({ onlineHours: '0.0', todayOrders: 0, todayIncome: '0' });
    }
  },

  async loadCurrentOrder() {
    const localOrder = app.globalData.currentOrder;
    const driverInfo = wx.getStorageSync('driverInfo');

    if (driverInfo && driverInfo._id && !localOrder) {
      try {
        const res = await callCloudSimple('driver-order', {
          action: 'getCurrentOrder'
        });
        if (res.result && res.result.code === 0 && res.result.data) {
          const order = res.result.data.order;
          if (order && !['completed', 'cancelled'].includes(order.status)) {
            app.globalData.currentOrder = order;
            this.renderOrderCard(order);
          } else {
            // 订单已完成/已取消：视为无当前订单（防御幽灵订单）
            app.globalData.currentOrder = null;
            this.setData({ currentOrder: null });
          }
          return;
        }
      } catch (e) {
        console.error('获取当前订单失败:', e);
      }
    }

    if (localOrder) {
      this.renderOrderCard(localOrder);
    } else {
      this.setData({ currentOrder: null });
    }
  },

  renderOrderCard(order) {
    const statusMap = {
      accepted: { text: '已接单', cls: 'wait' },
      arriving: { text: '前往中', cls: 'wait' },
      loading: { text: '装货中', cls: 'active' },
      transporting: { text: '运输中', cls: 'active' },
      arrived: { text: '已到达', cls: 'active' },
      completed: { text: '已完成', cls: 'active' }
    };
    const info = statusMap[order.status] || { text: '进行中', cls: 'wait' };
    const distance = order.distance || order.estimatedDistance;
    this.setData({
      currentOrder: {
        orderId: order._id,
        fromAddress: order.fromAddress?.name || '—',
        toAddress: order.toAddress?.name || '—',
        statusText: info.text,
        statusTagClass: info.cls,
        price: ((order.pricing?.total || order.estimatedIncome || 0) * 0.9).toFixed(0),
        distanceText: distance ? `${Number(distance).toFixed(1)}公里` : '—',
        canCancel: order.status === 'accepted'
      }
    });
  },

  async toggleOnline() {
    const newStatus = this.data.onlineStatus === 'online' ? 'offline' : 'online';

    try {
      // 上线时携带当前位置（用于货源距离匹配与用户端位置展示）
      const loc = this.data.driverLocation || wx.getStorageSync('driverLocation') || {};
      const payload = {};
      if (loc.lat && loc.lng) {
        payload.lat = loc.lat;
        payload.lng = loc.lng;
      }

      const res = await callCloudSimple('driver-status', {
        action: newStatus === 'online' ? 'goOnline' : 'goOffline',
        ...(newStatus === 'online' ? { data: payload } : {})
      });

      if (res.result && res.result.code === 0) {
        this.setData({ onlineStatus: newStatus });
        app.globalData.onlineStatus = newStatus;
        wx.setStorageSync('onlineStatus', newStatus);

        if (newStatus === 'online') {
          this.setData({ onlineHours: '0.0' });
          // 上线后定时上报位置
          this.startLocationTimer();
          // 轮询接收系统派单
          this.startOrderPolling();
          // 定时刷新统计（在线时长等）
          this.startStatsRefresh();
        } else {
          this.stopLocationTimer();
          this.stopOrderPolling();
          this.stopStatsRefresh();
        }

        wx.showToast({
          title: newStatus === 'online' ? '已上线，开始接单' : '已休息',
          icon: 'none'
        });
      } else {
        wx.showToast({ title: res.result?.message || '操作失败', icon: 'none' });
      }
    } catch (e) {
      console.error('切换在线状态失败:', e);
      wx.showToast({ title: '网络错误，请重试', icon: 'none' });
    }
  },

  onNav() {
    const order = app.globalData.currentOrder;
    const lat = order?.fromAddress?.lat;
    const lng = order?.fromAddress?.lng;
    if (lat && lng) {
      wx.openLocation({
        latitude: lat,
        longitude: lng,
        name: order.fromAddress.name || '装货地点',
        scale: 16
      });
    } else {
      wx.showToast({ title: '装货地点坐标缺失', icon: 'none' });
    }
  },

  onContact() {
    const order = app.globalData.currentOrder;
    const phone = order?.driverPhone || order?.userPhone || '';
    if (phone) {
      wx.makePhoneCall({ phoneNumber: phone });
    } else {
      wx.showToast({ title: '无法获取货主电话', icon: 'none' });
    }
  },

  onExecute() {
    wx.navigateTo({ url: '/pages/orderExecute/orderExecute' });
  },

  // 取消订单（仅已接单未出发装货时显示）
  onCancelOrder() {
    const order = app.globalData.currentOrder;
    if (!order || order.status !== 'accepted') {
      wx.showToast({ title: '当前状态无法取消', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '取消订单',
      content: '确定要取消此订单吗？取消后将无法恢复',
      confirmColor: '#EF4444',
      confirmText: '确认取消',
      success: async (res) => {
        if (!res.confirm) return;

        wx.showLoading({ title: '取消中...' });
        try {
          const r = await callCloudSimple('driver-order', {
            action: 'cancelOrder',
            data: { orderId: order._id || order.orderId, reason: '司机主动取消' }
          });
          wx.hideLoading();
          if (r.result && r.result.code === 0) {
            app.globalData.currentOrder = null;
            wx.showToast({ title: '已取消接单，订单重新匹配中', icon: 'none' });
            setTimeout(() => this.loadCurrentOrder(), 800);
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

  onSelectCity() {
    const items = this.data.cities.map(c => c.name);
    wx.showActionSheet({
      itemList: items,
      success: (res) => {
        const city = this.data.cities[res.tapIndex];
        this.setData({ currentCity: city });
        // 切换城市后上报位置（基于城市默认坐标）
        this.updateDriverCityLocation(city);
      }
    });
  },

  // 司机切换城市时，更新当前位置
  updateDriverCityLocation(city) {
    const cityCoords = {
      beijing:  { lat: 39.9042, lng: 116.4074 },
      shanghai: { lat: 31.2304, lng: 121.4737 },
      guangzhou:{ lat: 23.1291, lng: 113.2644 },
      shenzhen: { lat: 22.5431, lng: 114.0579 }
    };
    const coords = cityCoords[city.id] || cityCoords.beijing;
    this.setData({ driverLocation: coords });
    // 通知云端更新司机位置（用于派单匹配）
    callCloudSimple('driver-status', { action: 'updateLocation', ...coords })
      .catch(() => {}); // 非关键，静默失败
  },

  goToPool() {
    wx.switchTab({ url: '/pages/orderPool/orderPool' });
  }
});
