// app.js

App({
  globalData: {
    // 云环境 ID（需要配置）
    env: 'cloud1-d7gd75mqs954fdf5b',

    // 用户信息
    userInfo: null,
    openid: null,
    isLoggedIn: false,

    // 订单状态（用于页面间传递）
    currentOrder: null,
    pendingOrderData: null,

    // 车辆类型配置（与云端 system_config 保持一致：7 种车型）
    vehicleTypes: [
      { id: 'two_wheels', name: '两轮车', desc: '文件、小件、加急配送', startPrice: 15, perKm: 2, icon: 'bicycle' },
      { id: 'small_van', name: '小型面包车', desc: '家电、日用品', startPrice: 30, perKm: 3, icon: 'small-van' },
      { id: 'medium_van', name: '中型面包车', desc: '少量行李', startPrice: 56, perKm: 4, icon: 'van' },
      { id: 'small_truck', name: '小型厢货', desc: '整屋搬家', startPrice: 65, perKm: 5, icon: 'truck' },
      { id: 'medium_truck', name: '中型厢货', desc: '公司搬迁', startPrice: 128, perKm: 6, icon: 'mid-truck' },
      { id: 'flat_truck', name: '平板货车', desc: '设备机械', startPrice: 168, perKm: 7, icon: 'flat-truck' },
      { id: 'large_truck', name: '大货车(6.8米)', desc: '大批量货物', startPrice: 268, perKm: 8, icon: 'large-truck' }
    ],

    // 服务类型配置
    serviceTypes: [
      { id: 'haul', name: '拉货', icon: 'cargo', desc: '纯货物运输，用户自行搬运' },
      { id: 'move', name: '搬家', icon: 'move', desc: '包含搬运服务的大件运输' },
      { id: 'porter', name: '搬运工', icon: 'porter', desc: '仅需人工搬运服务' }
    ],

    // 搬家套餐
    movePackages: [
      { id: 'half', name: '半车套餐', price: 168, desc: '适用于单间公寓、小量行李' },
      { id: 'full', name: '整车套餐', price: 268, desc: '适用于一室一厅、日常搬家' },
      { id: 'deluxe', name: '豪华套餐', price: 388, desc: '适用于两室一厅、全屋搬迁' }
    ],

    // 搬运任务
    porterTasks: [
      { id: 'install', name: '家具安装', price: 100, desc: '床、柜、桌等安装', emoji: '🔧' },
      { id: 'move_bed', name: '床垫搬运', price: 80, desc: '搬运+摆放到位', emoji: '🛏️' },
      { id: 'fridge', name: '冰箱挪动', price: 60, desc: '冰箱位置调整', emoji: '🧊' },
      { id: 'wardrobe', name: '衣柜拆装', price: 150, desc: '衣柜拆卸组装', emoji: '👕' },
      { id: 'sofa', name: '沙发搬运', price: 80, desc: '沙发搬运摆放', emoji: '🛋️' },
      { id: 'unpack', name: '开箱整理', price: 50, desc: '包裹拆箱整理', emoji: '📦' },
      { id: 'packing', name: '打包服务', price: 80, desc: '物品分类打包', emoji: '📋' },
      { id: 'clean', name: '带走垃圾', price: 30, desc: '清理搬运现场', emoji: '🧹' }
    ],

    // 附加服务
    extraServices: [
      // 配送方式
      { id: 'dedicated', name: '1对1专送', fee: 0, sub: '专属车辆直送', group: 'delivery' },
      { id: 'share', name: '拼车', fee: 0, sub: '可与其他货物共乘', group: 'delivery' },
      { id: 'express', name: '加急', fee: 20, sub: '优先配送', group: 'delivery' },
      // 随车服务
      { id: 'escort', name: '随车', fee: 0, sub: '客户可跟车到达', group: 'escort' },
      // 搬运服务
      { id: 'labor_half', name: '半车搬运', fee: 20, sub: '小件物品搬运', group: 'labor' },
      { id: 'labor_full', name: '整车搬运', fee: 30, sub: '大件物品搬运上楼', group: 'labor' },
      // 楼层服务
      { id: 'floor_yes', name: '有电梯楼层', fee: 1, sub: '元/层', group: 'floor' },
      { id: 'floor_no', name: '无电梯楼层', fee: 2, sub: '元/层', group: 'floor' },
      // 其他服务
      { id: 'cart', name: '小推车', fee: 5, sub: '辅助搬运工具', group: 'other' },
      { id: 'receipt', name: '纸质回单', fee: 10, sub: '收货签字回单', group: 'other' },
      { id: 'return', name: '返程服务', fee: 0, sub: '里程费×40%', group: 'other' },
      { id: 'large_item', name: '大件搬运', fee: 50, sub: '冰箱/洗衣机/衣柜等', group: 'other' }
    ],

    // 订单状态配置（统一管理）
    orderStatus: require('./utils/orderStatusConfig').ORDER_STATUS_CONFIG
  },

  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库');
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true
      });
    }

    // 初始化 Store（状态管理和持久化）
    this.initStores();

    // 检查登录状态
    this.checkLogin();
  },

  /**
   * 初始化 Store 模块
   */
  initStores() {
    // 导入 Store（使用 require 避免模块加载顺序问题）
    const orderStore = require('./utils/store/orderStore');
    const userStore = require('./utils/store/userStore');
    const eventBus = require('./utils/eventBus');

    this.orderStore = orderStore;
    this.userStore = userStore;
    this.eventBus = eventBus;

    // 监听 Store 变更，同步到 globalData（兼容性）
    orderStore.store.addListener((event) => {
      if (event.key === 'currentOrder') {
        this.globalData.currentOrder = event.newValue;
      }
    });

    userStore.store.addListener((event) => {
      if (event.key === 'userInfo') {
        this.globalData.userInfo = event.newValue;
      }
    });
  },

  checkLogin() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      this.globalData.openid = openid;
      this.globalData.isLoggedIn = true;
    }
  },

  login(userInfo) {
    this.globalData.userInfo = userInfo;
    this.globalData.isLoggedIn = true;
    wx.setStorageSync('userInfo', userInfo);
  },

  logout() {
    this.globalData.userInfo = null;
    this.globalData.openid = null;
    this.globalData.isLoggedIn = false;
    this.globalData.currentOrder = null;
    wx.clearStorageSync();
  }
});
