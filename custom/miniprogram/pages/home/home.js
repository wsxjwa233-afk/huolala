// pages/home/home.js

const app = getApp();
const toast = require('../../utils/toast');
const orderStore = require('../../utils/store/orderStore');
const eventBus = require('../../utils/eventBus');
const orderService = require('../../services/orderService');
const map = require('../../utils/map');
const price = require('../../utils/price');
const { authCloudCall } = require('../../utils/request');

Page({
  data: {
    city: '北京',
    hasUnread: true,

    // 服务类型
    currentService: 'haul',

    // 地址
    fromAddress: '',
    fromLocation: null,
    toAddress: '',
    toLocation: null,

    // 用车时间
    bookTime: '现在用车',

    // 车型
    vehicleTypes: [],
    selectedVehicle: null,

    // 搬家套餐（默认全程搬）
    movePkg: 'deluxe',
    
    // 搬运工任务
    porterTasks: [],
    selectedPorterTask: null,
    porterTaskPage: 0,
    
    // 预估价格
    estimatePrice: 30,
    
    // 按钮文字
    callBtnText: '立即叫车',
    
    // 弹窗
    showVehicleSheet: false,

    // 地址提示文本
    fromSubText: '装货地 · 点击搜索地址',
    toSubText: '卸货地 · 点击搜索地址',
    pinAddress: '',
    latitude: 39.908823,
    longitude: 116.397470,
    mapScale: 15,
    heroMarkers: []
  },

  onLoad() {
    // 检查登录状态
    if (!app.globalData.isLoggedIn) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }

    // 订阅订单状态变更事件
    this._orderStatusSubscription = orderStore.subscribeStatus((newStatus, oldStatus) => {
      console.log('[Home] 订单状态变更:', oldStatus, '->', newStatus);
    });

    // 初始化车辆类型
    const vehicleTypes = app.globalData.vehicleTypes;

    // 使用 orderService 获取搬运任务
    const porterTasks = orderService.getPorterTasks();
    const taskPages = [];
    const pageSize = 2;
    for (let i = 0; i < Math.ceil(porterTasks.length / pageSize); i++) {
      taskPages.push({ page: i });
    }

    this.setData({
      vehicleTypes,
      selectedVehicle: vehicleTypes[0],
      selectedPorterTask: porterTasks[0],
      porterTasks,
      taskPages,
      taskCurrentPage: 0,
      taskCurrentIndex: 0,
      taskScrollTarget: 0,
      taskScrollLocked: false
    });

    // 更新地址提示文本
    this.updateAddressHints();

    // 更新价格
    this.updatePrice();
  },

  onShow() {
    // 从 Store 恢复订单数据（页面返回时）
    this.restoreOrderData();
    this.loadUnreadCount();
    // 获取真实定位并显示在顶部地图 Hero 气泡上
    this.loadCurrentLocation();
  },

  // 顶部地图 Hero：获取真实位置 → 更新地图中心、当前位置标记与气泡文案
  async loadCurrentLocation() {
    try {
      const location = await map.getCurrentLocationWithAddress();
      const addressText = location?.formatted_addresses?.recommend || location?.address || '';
      this.setData({
        pinAddress: addressText,
        latitude: location.lat,
        longitude: location.lng,
        heroMarkers: [{
          id: 1,
          latitude: location.lat,
          longitude: location.lng,
          width: 30,
          height: 36,
          iconPath: '/assets/icons/location-marker.png',
          callout: {
            content: addressText || '当前位置',
            display: 'BYCLICK',
            padding: 8,
            borderRadius: 8,
            fontSize: 11
          }
        }]
      });
    } catch (e) {
      console.log('首页定位失败，保留占位:', e);
    }
  },

  // 点击地图：重新定位并居中（无操作，供地图交互占位）
  onMapTap() {
    this.loadCurrentLocation();
  },

  // 加载未读消息数（tabBar 角标 + 铃铛红点）
  async loadUnreadCount() {
    try {
      const result = await authCloudCall('message', {
        action: 'getUnreadCount'
      }, { showLoading: false, showError: false });
      const count = result?.unreadCount || 0;
      this.setData({ hasUnread: count > 0 });
      if (count > 0) {
        wx.setTabBarBadge({ index: 2, text: count > 99 ? '99+' : String(count) });
      } else {
        wx.removeTabBarBadge({ index: 2 });
      }
    } catch (e) {
      console.log('加载未读数失败:', e);
    }
  },

  /**
   * 从 Store 恢复订单数据
   * 关键规则：不覆盖页面当前已选中的地址（防止 mapPicker 回传后又被旧 store 数据覆盖）
   */
  restoreOrderData() {
    const orderData = orderStore.getOrderData();
    if (orderData) {
      // 仅当页面当前没有起点地址时才恢复
      if (!this.data.fromAddress && orderData.fromAddress) {
        this.setData({
          fromAddress: orderData.fromAddress.name || '',
          fromLocation: { lat: orderData.fromAddress.lat, lng: orderData.fromAddress.lng }
        });
      }
      // 仅当页面当前没有终点地址时才恢复
      if (!this.data.toAddress && orderData.toAddress) {
        this.setData({
          toAddress: orderData.toAddress.name || '',
          toLocation: { lat: orderData.toAddress.lat, lng: orderData.toAddress.lng }
        });
      }
      if (orderData.selectedVehicle) {
        this.setData({ selectedVehicle: orderData.selectedVehicle });
      }
      if (orderData.bookTime) {
        this.setData({ bookTime: orderData.bookTime });
      }
    }
  },

  onUnload() {
    // 取消订阅，防止内存泄漏
    if (this._orderStatusSubscription) {
      orderStore.store.unsubscribe(this._orderStatusSubscription);
    }
  },

  // 更新地址提示文本
  updateAddressHints() {
    const { currentService } = this.data;
    const hints = orderService.getAddressHints(currentService);
    this.setData({
      fromSubText: hints.from,
      toSubText: hints.to
    });
  },

  // 城市选择
  onSelectCity() {
    wx.showActionSheet({
      itemList: ['北京', '上海', '广州', '深圳'],
      success: (res) => {
        const cityList = ['北京', '上海', '广州', '深圳'];
        this.setData({ city: cityList[res.tapIndex] });
      }
    });
  },

  // 服务选择
  onSelectService(e) {
    const service = e.currentTarget.dataset.service;
    
    this.setData({ 
      currentService: service,
      callBtnText: orderService.getServiceButtonText(service)
    });
    
    // 调整时间显示
    this.setData({ bookTime: orderService.getDefaultTimeText(service) });
    
    // 更新地址提示
    this.updateAddressHints();
    
    // 更新价格
    this.updatePrice();
  },

  // 搬家套餐选择（data-pkg 直接使用云端套餐 id：deluxe 全程搬 / full 协助搬 / half 仅用车）
  onSelectPkg(e) {
    const pkg = e.currentTarget.dataset.pkg;
    this.setData({ movePkg: pkg });
    this.updatePrice();
  },

  // 选择搬运工任务
  onSelectPorterTask(e) {
    const taskId = e.currentTarget.dataset.task;
    const task = this.data.porterTasks.find(t => t.id === taskId);
    const index = this.data.porterTasks.findIndex(t => t.id === taskId);
    const pageSize = 2;
    const page = Math.floor(index / pageSize);
    if (task) {
      this.setData({ 
        selectedPorterTask: task,
        taskCurrentIndex: index,
        taskCurrentPage: page,
        taskScrollTarget: index
      });
      this.updatePrice();
    }
  },

  // 搬运任务滑动处理
  onTaskScroll(e) {
    if (this.data.taskScrollLocked) return;
    
    const scrollLeft = e.detail.scrollLeft;
    const itemWidth = 356;
    const pageSize = 2;
    const index = Math.round(scrollLeft / itemWidth);
    const page = Math.floor(index / pageSize);
    if (page !== this.data.taskCurrentPage) {
      this.setData({ 
        taskCurrentPage: page,
        taskCurrentIndex: page * pageSize
      });
    }
  },

  // 搬运任务导航
  onTaskNav(e) {
    const dir = e.currentTarget.dataset.dir;
    const { taskCurrentPage, taskPages } = this.data;
    const maxPage = taskPages.length - 1;
    let newPage;
    if (dir === 'left') {
      newPage = Math.max(0, taskCurrentPage - 1);
    } else {
      newPage = Math.min(maxPage, taskCurrentPage + 1);
    }
    if (newPage !== taskCurrentPage) {
      this.setData({
        taskScrollLocked: true,
        taskCurrentPage: newPage,
        taskScrollTarget: newPage * 2
      });
      setTimeout(() => {
        this.setData({ taskScrollLocked: false });
      }, 500);
    }
  },

  // 点击dot快速翻页
  onTaskDotTap(e) {
    const page = e.currentTarget.dataset.page;
    if (page !== this.data.taskCurrentPage) {
      this.setData({
        taskScrollLocked: true,
        taskCurrentPage: page,
        taskScrollTarget: page * 2
      });
      setTimeout(() => {
        this.setData({ taskScrollLocked: false });
      }, 500);
    }
  },

  // 选择搬运工翻页
  onSelectPorterPage(e) {
    const page = e.currentTarget.dataset.page;
    this.setData({ porterTaskPage: page });
  },

  // 选择出发地址
  onSelectFromAddress() {
    const { fromLocation } = this.data;
    const url = fromLocation
      ? `/pages/mapPicker/mapPicker?type=from&lat=${fromLocation.lat}&lng=${fromLocation.lng}`
      : '/pages/mapPicker/mapPicker?type=from';
    wx.navigateTo({ url });
  },

  // 选择目的地址
  onSelectToAddress() {
    const { toLocation } = this.data;
    const url = toLocation
      ? `/pages/mapPicker/mapPicker?type=to&lat=${toLocation.lat}&lng=${toLocation.lng}`
      : '/pages/mapPicker/mapPicker?type=to';
    wx.navigateTo({ url });
  },

  // 地图选点回调（由 mapPicker 页面调用）
  // type 直接从回调参数传入，不再依赖 this.data._selectingType（避免 setData 异步问题）
  selectLocation(result) {
    const { lat, lng, address, name, type } = result;
    const displayAddr = name || address;

    if (type === 'from') {
      this.setData({
        fromAddress: displayAddr,
        fromLocation: { lat, lng },
        fromSubText: address
      });
    } else {
      this.setData({
        toAddress: displayAddr,
        toLocation: { lat, lng },
        toSubText: address
      });
    }

    // 同步更新 Store，防止 onShow 中 restoreOrderData 覆盖新选地址
    const fromAddr = type === 'from' ? { name: displayAddr, lat, lng } : this.data.fromAddress ? { name: this.data.fromAddress, lat: this.data.fromLocation?.lat, lng: this.data.fromLocation?.lng } : null;
    const toAddr = type === 'to' ? { name: displayAddr, lat, lng } : this.data.toAddress ? { name: this.data.toAddress, lat: this.data.toLocation?.lat, lng: this.data.toLocation?.lng } : null;
    orderStore.setOrderData({ fromAddress: fromAddr, toAddress: toAddr });
  },

  // 交换地址
  onSwapAddress() {
    const { fromAddress, fromLocation, toAddress, toLocation } = this.data;
    this.setData({
      fromAddress: toAddress,
      fromLocation: toLocation,
      toAddress: fromAddress,
      toLocation: fromLocation
    });
    // 同步 store，防止 onShow 恢复旧数据
    orderStore.setOrderData({
      fromAddress: toAddress ? { name: toAddress, ...(toLocation || {}) } : null,
      toAddress: fromAddress ? { name: fromAddress, ...(fromLocation || {}) } : null
    });
    toast.info('已交换地址');
  },

  // 选择时间
  onSelectTime() {
    const timeOptions = this.data.currentService === 'porter' 
      ? ['现在上门', '今日 18:00', '明日 09:00', '后天 10:00']
      : ['现在用车', '今日 18:00', '明日 09:00', '后天 10:00'];
    
    wx.showActionSheet({
      itemList: timeOptions,
      success: (res) => {
        this.setData({ bookTime: timeOptions[res.tapIndex] });
      }
    });
  },

  // 选择车型
  onSelectVehicle() {
    this.setData({ showVehicleSheet: true });
  },

  onCloseVehicleSheet() {
    this.setData({ showVehicleSheet: false });
  },

  // 阻止弹窗内容点击穿透
  noopSheetTap() {},

  onSelectVehicleItem(e) {
    const id = e.currentTarget.dataset.id;
    const vehicle = this.data.vehicleTypes.find(v => v.id === id);
    if (vehicle) {
      this.setData({
        selectedVehicle: vehicle,
        showVehicleSheet: false
      });
      this.updatePrice();
      toast.success('已选择 ' + vehicle.name);
    }
  },

  // 跳转到消息页
  goToMessages() {
    wx.switchTab({ url: '/pages/messages/messages' });
  },

  // 计算价格（使用统一价格计算工具）
  updatePrice() {
    const { currentService, selectedVehicle, movePkg, selectedPorterTask } = this.data;
    
    const price = orderService.calculateEstimatePrice({
      serviceType: currentService,
      vehicle: selectedVehicle,
      movePkg,
      porterTask: selectedPorterTask
    });
    
    this.setData({ estimatePrice: price });
  },

  // 立即叫车
  async onCallCar() {
    const { currentService, fromAddress, toAddress, fromLocation, toLocation } = this.data;
    
    if (!fromAddress) {
      toast.error('请填写服务地点');
      return;
    }
    
    if (currentService !== 'porter' && !toAddress) {
      toast.error('请填写目的地点');
      return;
    }
    
    wx.showLoading({ title: '计算距离中...' });
    const orderData = this.getOrderData();

    // 计算真实距离
    if (fromLocation?.lat && toLocation?.lat) {
      try {
        const route = await map.calculateRoute(fromLocation, toLocation);
        orderData.distance = Math.round(route.distance / 1000 * 10) / 10;
      } catch (e) {
        const d = map.calculateDistance(fromLocation.lat, fromLocation.lng, toLocation.lat, toLocation.lng);
        orderData.distance = Math.round(d / 1000 * 10) / 10;
      }
    }

    // 重新计算价格
    if (orderData.distance > 0 && orderData.vehicle) {
      const priceResult = price.calcPrice({
        service: orderData.serviceType,
        vehicle: orderData.vehicle,
        extras: orderData.extras || [],
        distance: orderData.distance
      });
      orderData.pricing = priceResult;
    }

    wx.hideLoading();
    console.log('[onCallCar] 订单数据:', orderData);
    orderStore.setOrderData(orderData);
    wx.navigateTo({ url: '/pages/confirmOrder/confirmOrder' });
  },

  // 获取订单数据（与 setOrderData 格式一致）
  getOrderData() {
    const { currentService, fromAddress, fromLocation, toAddress, toLocation, bookTime, selectedVehicle, movePkg, selectedPorterTask } = this.data;

    return {
      serviceType: currentService,
      fromAddress: {
        name: fromAddress,
        lat: fromLocation?.lat,
        lng: fromLocation?.lng
      },
      toAddress: currentService !== 'porter' ? {
        name: toAddress,
        lat: toLocation?.lat,
        lng: toLocation?.lng
      } : null,
      bookTime,
      vehicle: selectedVehicle,
      movePkg,
      porterTask: selectedPorterTask,
      extras: [],
      distance: 0,
      pricing: {
        start: 0,
        mile: 0,
        extra: 0,
        coupon: 0,
        total: 0
      }
    };
  }
});
