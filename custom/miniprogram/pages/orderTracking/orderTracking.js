// pages/orderTracking/orderTracking.js
const app = getApp();
const map = require('../../utils/map');
const toast = require('../../utils/toast');
const { emit, on, off, EVENTS } = require('../../utils/eventBus');
const { cloudCall } = require('../../utils/request');
const { LocationListener } = require('../../utils/location');
const orderStore = require('../../utils/store/orderStore');

Page({
  data: {
    // 订单状态
    isMatching: true,

    // 订单信息
    orderNo: '',
    orderId: '',
    fromAddress: '',
    toAddress: '',
    fromLocation: null,
    toLocation: null,
    serviceType: '',
    totalAmount: 0,
    eta: 0,
    distance: 0,
    distanceText: '0m',

    // 状态
    status: 'matching',
    statusText: '正在等待司机接单...',
    stepIndex: -1,
    showCancel: false,
    feeLabel: '待支付',

    // 地图
    mapHeight: '40vh',
    scale: 14,
    latitude: 39.908823,
    longitude: 116.397470,
    markers: [],
    polyline: [],

    // 司机信息
    driver: null,
    driverLocation: null
  },

    // 轮询定时器
  _pollTimer: null,
  _pollInterval: 5000, // 5秒轮询一次

  onLoad(options) {
    // 优先从 orderStore 读取（新版）
    let order = orderStore.getCurrentOrder();

    // 兼容旧版：从 globalData 读取（过渡期）
    if (!order || !order._id) {
      order = app.globalData.currentOrder;
    }

    if (order && order._id) {
      this.initOrder(order);
      return;
    }

    // 无本地订单时，尝试从 URL 参数加载（消息/通知跳转场景）
    if (options && options.orderId) {
      this.loadOrderFromCloud(options.orderId);
      return;
    }

    toast.error('订单数据异常');
    setTimeout(() => {
      wx.switchTab({ url: '/pages/home/home' });
    }, 1500);
  },

  // 从云端加载订单（消息链接跳转场景）
  async loadOrderFromCloud(orderId) {
    try {
      const result = await cloudCall('order', {
        action: 'getDetail',
        data: { id: orderId }
      }, { showLoading: true, showError: false });

      if (result && result._id) {
        this.initOrder(result);
      } else {
        toast.error('订单数据异常');
        setTimeout(() => {
          wx.switchTab({ url: '/pages/home/home' });
        }, 1500);
      }
    } catch (err) {
      console.log('云端加载订单失败:', err);
      toast.error('订单数据异常');
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
    }
  },

  // 初始化订单数据
  initOrder(order) {
    // 解析订单数据
    this.setData({
      orderId: order._id || order.id,
      orderNo: order.orderNo,
      fromAddress: order.fromAddress?.name || order.fromAddress || '',
      toAddress: order.toAddress?.name || order.toAddress || '',
      fromLocation: order.fromAddress?.lat ? {
        lat: order.fromAddress.lat,
        lng: order.fromAddress.lng
      } : null,
      toLocation: order.toAddress?.lat ? {
        lat: order.toAddress.lat,
        lng: order.toAddress.lng
      } : null,
      serviceType: order.serviceType === 'haul' ? '拉货' : 
                   (order.serviceType === 'move' ? '搬家' : '搬运工'),
      totalAmount: order.pricing?.total || 0,
      status: order.status || 'matching'
    });
    
    // 初始化地图
    this.initMap();
    
    // 从云端刷新订单状态
    this.refreshOrderStatus();
    
    // 订阅订单状态变更事件
    this.subscribeOrderEvents();
  },

  onUnload() {
    // 停止位置监听
    this.stopLocationListening();

    // 停止轮询
    this.stopPolling();

    // 取消订阅
    if (this.statusListenerId) {
      off(EVENTS.ORDER_STATUS_CHANGED, this.statusListenerId);
    }
    if (this.driverAssignedListenerId) {
      off(EVENTS.DRIVER_ASSIGNED, this.driverAssignedListenerId);
    }
  },

  // 开始轮询（等待司机接单时）
  startPolling() {
    if (this._pollTimer) return;

    console.log('[OrderTracking] 开始轮询，等待司机接单...');
    this._pollTimer = setInterval(() => {
      this.refreshOrderStatus();
    }, this._pollInterval);
  },

  // 停止轮询
  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
      console.log('[OrderTracking] 停止轮询');
    }
  },

  // 订阅订单事件
  subscribeOrderEvents() {
    // 监听订单状态变更
    this.statusListenerId = on(EVENTS.ORDER_STATUS_CHANGED, (data) => {
      console.log('收到订单状态变更:', data);
      if (data.orderId === this.data.orderId || data.orderNo === this.data.orderNo) {
        this.handleStatusChange(data);
      }
    });

    // 监听司机接单
    this.driverAssignedListenerId = on(EVENTS.DRIVER_ASSIGNED, (data) => {
      console.log('收到司机接单:', data);
      if (data.orderId === this.data.orderId) {
        this.handleDriverAssigned(data);
      }
    });
  },

  // 开始监听司机位置
  startLocationListening() {
    if (this.locationListener) return;
    if (!this.data.orderId) return;
    
    this.locationListener = new LocationListener({
      orderId: this.data.orderId,
      interval: 5000, // 5秒获取一次
      onLocationUpdate: (location) => {
        console.log('收到司机位置更新:', location);
        this.updateDriverMarker(location);
      }
    });

    this.locationListener.start();
    console.log('开始监听司机位置');
  },

  // 停止监听司机位置
  stopLocationListening() {
    if (this.locationListener) {
      this.locationListener.stop();
      this.locationListener = null;
      console.log('停止监听司机位置');
    }
  },

  // 更新司机位置标记
  updateDriverMarker(location) {
    if (!location || !location.lat || !location.lng) return;

    const { markers } = this.data;
    
    // 查找或添加司机标记
    const driverMarkerIndex = markers.findIndex(m => m.id === 3);
    
    if (driverMarkerIndex >= 0) {
      // 更新现有司机标记
      markers[driverMarkerIndex] = {
        ...markers[driverMarkerIndex],
        latitude: location.lat,
        longitude: location.lng,
        rotate: location.heading || 0
      };
    } else {
      // 添加司机标记
      markers.push({
        id: 3,
        latitude: location.lat,
        longitude: location.lng,
        width: 36,
        height: 36,
        rotate: location.heading || 0,
        iconPath: '/miniprogram/assets/icons/car-marker.png'
      });
    }

    this.setData({ 
      markers,
      driverLocation: {
        lat: location.lat,
        lng: location.lng
      }
    });
  },

  // 处理状态变更
  handleStatusChange(data) {
    const { newStatus, driverInfo } = data;
    
    this.setData({
      status: newStatus,
      stepIndex: this.getStepIndex(newStatus),
      statusText: this.getStatusText(newStatus)
    });

    // 根据状态显示提示
    const statusMessages = {
      'accepted': '司机已接单',
      'arriving': '司机正在前往装货点',
      'loading': '司机已到达，开始装货',
      'transporting': '货物正在运输中',
      'arrived': '司机已到达目的地',
      'completed': '订单已完成，感谢使用'
    };

    if (statusMessages[newStatus]) {
      toast.info(statusMessages[newStatus]);
    }
  },

  // 处理司机接单
  handleDriverAssigned(data) {
    const { driver, driverLocation } = data;
    
    this.setData({
      isMatching: false,
      driver,
      driverLocation,
      status: 'accepted',
      statusText: '司机已接单，正在前往装货地点',
      stepIndex: 1
    });
    
    this.updateMarkers();
    this.updateMapRoute();
    
    // 开始监听司机位置
    this.startLocationListening();
    
    toast.success(`${driver.name || '司机'}已接单`);
  },

  // 从云端刷新订单状态
  async refreshOrderStatus() {
    const { orderId, orderNo } = this.data;

    try {
      const result = await cloudCall('order', {
        action: 'getDetail',
        data: { id: orderId }
      }, { showLoading: false, showError: false });

      if (result) {
        this.updateFromCloudData(result);
      }
    } catch (err) {
      console.log('刷新订单状态失败:', err);
      // 网络失败时保持当前状态，不自动模拟匹配
    }
  },

  // 从云端数据更新页面
  updateFromCloudData(order) {
    // 更新状态
    const status = order.status || 'matching';
    const stepIndex = this.getStepIndex(status);

    // 更新司机信息
    let driver = null;
    let driverLocation = null;

    if (order.driverInfo || order.driverName) {
      driver = {
        name: order.driverName || '司机',
        phone: order.driverPhone || '',
        openid: order.driverOpenid || '',
        carPlate: order.vehiclePlate || '',
        carType: order.vehicleType || '',
        rating: order.driverRating || 5.0,
        avatarText: (order.driverName || '司').charAt(0)
      };
    }

    // 如果有司机位置
    if (order.driverLocation) {
      driverLocation = {
        lat: order.driverLocation.lat,
        lng: order.driverLocation.lng
      };
    }

    this.setData({
      status,
      stepIndex,
      statusText: this.getStatusText(status),
      isMatching: status === 'matching' || status === 'pending',
      // 仅待支付/匹配中可取消
      showCancel: status === 'pending' || status === 'matching',
      // 费用标签随支付状态变化
      feeLabel: order.paymentStatus === 'paid' ? '已支付' : '待支付',
      driver,
      driverLocation
    });

    // 更新 orderStore 中的订单状态（通知其他页面）
    orderStore.updateStatus(order._id, status);

    // 发布订单状态变更事件
    emit(EVENTS.ORDER_STATUS_CHANGED, {
      orderId: order._id,
      oldStatus: this.data.status,
      newStatus: status,
      order
    });

    // 更新地图标记
    if (driver) {
      this.updateMarkers();
      this.updateMapRoute();
      // 有司机时开始监听位置
      this.startLocationListening();
      // 停止轮询
      this.stopPolling();
    } else if (status === 'matching' || status === 'pending') {
      // 没有司机且还在等待接单，开始轮询
      this.startPolling();
    }
  },

  // 获取状态文本
  getStatusText(status) {
    const textMap = {
      'pending': '等待支付...',
      'paid': '支付成功，等待司机接单...',
      'matching': '正在等待司机接单...',
      'accepted': '司机已接单',
      'arriving': '司机正在前往',
      'loading': '正在装货',
      'transporting': '货物运输中',
      'arrived': '已到达目的地',
      'completed': '订单已完成',
      'cancelled': '订单已取消'
    };
    return textMap[status] || '处理中...';
  },

  onShow() {
    // 每次显示时刷新订单状态
    if (this.data.orderId) {
      this.refreshOrderStatus();
    }
  },

  // 初始化地图
  initMap() {
    const { fromLocation, toLocation } = this.data;
    
    // 设置地图中心点
    if (fromLocation) {
      this.setData({
        latitude: fromLocation.lat,
        longitude: fromLocation.lng
      });
    }
    
    // 添加标记
    this.updateMarkers();
  },

  // 更新标记
  updateMarkers() {
    const { fromLocation, toLocation, driverLocation } = this.data;
    const markers = [];
    
    // 起点
    if (fromLocation) {
      markers.push({
        id: 1,
        latitude: fromLocation.lat,
        longitude: fromLocation.lng,
        width: 32,
        height: 40,
        iconPath: '/miniprogram/assets/icons/origin-marker.png',
        callout: {
          content: '装货点',
          display: 'ALWAYS',
          bgColor: '#10B981',
          color: '#fff',
          fontSize: 12,
          padding: 6,
          borderRadius: 8
        }
      });
    }
    
    // 终点
    if (toLocation) {
      markers.push({
        id: 2,
        latitude: toLocation.lat,
        longitude: toLocation.lng,
        width: 32,
        height: 40,
        iconPath: '/miniprogram/assets/icons/dest-marker.png',
        callout: {
          content: '卸货点',
          display: 'ALWAYS',
          bgColor: '#F59E0B',
          color: '#fff',
          fontSize: 12,
          padding: 6,
          borderRadius: 8
        }
      });
    }
    
    // 司机位置
    if (driverLocation) {
      markers.push({
        id: 3,
        latitude: driverLocation.lat,
        longitude: driverLocation.lng,
        width: 36,
        height: 36,
        iconPath: '/miniprogram/assets/icons/car-marker.png'
      });
    }
    
    this.setData({ markers });
  },

  // 更新路线
  async updateMapRoute() {
    const { fromLocation, toLocation } = this.data;
    
    if (!fromLocation || !toLocation) return;
    
    try {
      const route = await map.calculateRoute(fromLocation, toLocation);
      
      const distanceKm = route.distance >= 1000 ? (route.distance / 1000).toFixed(1) + 'km' : route.distance + 'm';
      
      this.setData({
        distance: route.distance,
        distanceText: distanceKm,
        eta: Math.ceil(route.duration / 60)
      });
      
      // 绘制路线
      const polyline = [{
        points: route.polyline.map(p => ({ latitude: p.lat, longitude: p.lng })),
        color: '#3B82F6',
        width: 6,
        dottedLine: false
      }];
      
      this.setData({ polyline });
    } catch (err) {
      console.error('路线规划失败:', err);
    }
  },

  // 获取步骤索引（4 步：已支付/已接单/运输中/已完成）
  getStepIndex(status) {
    const statusMap = {
      'pending': -1,
      'paid': 0,
      'matching': 0,
      'accepted': 1,
      'arriving': 1,
      'loading': 2,
      'transporting': 2,
      'arrived': 2,
      'completed': 3,
      'cancelled': -1
    };
    return statusMap[status] ?? 0;
  },

  // 拨打电话
  onCallDriver() {
    const { driver } = this.data;
    if (driver && driver.phone) {
      wx.makePhoneCall({
        phoneNumber: driver.phone,
        fail: () => {
          toast.error('拨打失败');
        }
      });
    }
  },

  // 在线消息
  onMessageDriver() {
    const { driver, orderNo, orderId } = this.data;
    wx.navigateTo({
      url: `/pages/chat/chat?driverName=${encodeURIComponent(driver?.name || '司机')}&orderNo=${orderNo}&orderId=${orderId}&driverOpenid=${driver?.openid || ''}`
    });
  },

  // 匹配中遮罩返回（导航栏被遮罩盖住时的退出通道）
  onBackFromMatching() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/home/home' });
      }
    });
  },

  // 取消订单
  async onCancelOrder() {
    const confirm = await new Promise(resolve => {
      wx.showModal({
        title: '确认取消',
        content: '确定要取消此订单吗？取消后订单将无法恢复。',
        confirmColor: '#EF4444',
        success: resolve
      });
    });

    if (!confirm.confirm) return;

    toast.loading('取消中...');

    try {
      await cloudCall('order', {
        action: 'cancel',
        id: this.data.orderId
      }, { showLoading: false, showError: true });

      toast.hideLoading();
      
      // 发送取消事件
      emit(EVENTS.ORDER_CANCELLED, { 
        orderId: this.data.orderId, 
        orderNo: this.data.orderNo 
      });
      
      app.globalData.currentOrder = null;
      
      toast.success('订单已取消');
      
      setTimeout(() => {
        wx.switchTab({ url: '/pages/home/home' });
      }, 1500);
    } catch (err) {
      toast.hideLoading();
      console.error('取消订单失败:', err);
    }
  },

  // 查看全屏地图
  onViewFullMap() {
    const { fromLocation, fromAddress } = this.data;
    
    if (fromLocation) {
      wx.openLocation({
        latitude: fromLocation.lat,
        longitude: fromLocation.lng,
        name: fromAddress,
        address: fromAddress,
        scale: 14
      });
    }
  },

  // 地图移动
  onMapMove(e) {
    // 可以获取移动后的中心点坐标
  },

  // 地图区域变化
  onMapRegionChange(e) {
    // 处理地图区域变化
  }
});
