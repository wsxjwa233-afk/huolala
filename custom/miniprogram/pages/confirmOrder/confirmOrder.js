// pages/confirmOrder/confirmOrder.js
const app = getApp();
const toast = require('../../utils/toast');
const price = require('../../utils/price');
const { emit, EVENTS } = require('../../utils/eventBus');
const { cloudCall, authCloudCall } = require('../../utils/request');
const { requestOrderSubscribe } = require('../../utils/subscribeMessage');
const orderStore = require('../../utils/store/orderStore');
const { normalizeAddr } = orderStore;

Page({
  data: {
    // 地址
    fromAddress: { name: '' },
    toAddress: { name: '' },

    // 服务信息
    serviceType: 'haul',
    serviceText: '',
    bookTime: '',
    vehicle: null,
    vehicleConfig: null,
    movePkg: null,
    porterCount: 1,

    // 货物信息
    goodsList: [],
    goodsRemark: '',

    // 附加服务（根据车型动态显示）
    showExtras: false,
    deliveryServices: [],   // 配送方式
    onboardServices: [],    // 随车服务
    laborServices: [],      // 搬运服务（仅部分车型）
    otherServices: [],      // 其他服务

    // 优惠券
    couponText: '暂无可用',
    selectedCoupon: null,
    couponDiscount: 0,

    // 用户协议
    agreed: true,

    // 价格
    pricing: {
      start: 0,
      mile: 0,
      extra: 0,
      shareDiscount: 0,
      coupon: 0,
      total: 0
    },

    distance: 0
  },

  onLoad(options) {
    // 优先从 orderStore 读取数据（新版）
    let orderData = orderStore.getOrderData();

    // 读取后清除旧数据，防止残留数据污染下一单
    orderStore.clearOrderData();

    // 调试日志
    console.log('[confirmOrder onLoad] orderData:', orderData);

    // 兼容旧版：从 globalData 读取（过渡期）
    if (!orderData || !orderData.serviceType) {
      orderData = app.globalData.pendingOrderData;
      console.log('[confirmOrder onLoad] 使用 globalData:', orderData);
    }

    if (!orderData) {
      toast.error('订单数据异常');
      wx.navigateBack();
      return;
    }

    // 规范化地址（兼容字符串和对象格式，防止 { name: "故宫博物院" } 这种残留）
    const fromAddr = normalizeAddr(orderData.fromAddress);
    const toAddr   = normalizeAddr(orderData.toAddress);

    // 解析数据
    const { serviceType, bookTime, vehicle, movePkg, porterCount, distance } = orderData;

    console.log('[confirmOrder onLoad] fromAddress:', fromAddr);
    console.log('[confirmOrder onLoad] toAddress:', toAddr);

    // 获取车型配置
    const vehicleConfig = price.getVehicleConfig(vehicle?.id || 'small_van');

    // 设置服务文本
    let serviceText = '';
    if (serviceType === 'haul') {
      serviceText = '拉货 · ' + (vehicle?.name || '小型面包车');
    } else if (serviceType === 'move') {
      const pkgNames = { half: '仅用车', full: '协助搬', deluxe: '全程搬' };
      serviceText = '搬家 · ' + (pkgNames[movePkg] || '全程搬');
    } else {
      serviceText = '搬运工 · ' + (porterCount || 1) + '人';
    }

    // 根据车型获取可用的附加服务
    const availableExtras = price.getAvailableExtras(vehicle?.id || 'small_van');

    // 初始化配送方式（默认选中1对1专送）
    const deliveryServices = availableExtras.delivery.map(e => ({
      ...e,
      on: e.id === 'dedicated'
    }));

    // 初始化随车服务
    const onboardServices = availableExtras.escort.map(e => ({
      ...e,
      on: false
    }));

    // 初始化搬运服务
    const laborServices = (availableExtras.labor || []).map(e => ({
      ...e,
      on: false
    }));

    // 初始化其他服务
    const otherServices = (availableExtras.other || []).map(e => ({
      ...e,
      on: false
    }));

    // 默认货物列表
    const goodsList = serviceType === 'haul'
      ? [{ name: '货物', quantity: 1 }]
      : serviceType === 'move'
        ? [{ name: '行李/家具', quantity: 1 }]
        : [{ name: '搬运服务', quantity: porterCount || 1 }];

    this.setData({
      fromAddress: fromAddr,
      toAddress: toAddr,
      serviceType,
      serviceText,
      bookTime: bookTime || '现在用车',
      vehicle,
      vehicleConfig,
      movePkg,
      porterCount: porterCount || 1,
      distance: distance || 0,
      showExtras: serviceType === 'haul',
      deliveryServices,
      onboardServices,
      laborServices,
      otherServices,
      goodsList,
      // 计价规则说明（与 system_config pricingRules 保持一致）
      includeKm: price.INCLUDE_KM,
      freeWaitMinutes: 10,
      waitFeePerMinute: 0.5
    });

    // 计算价格
    this.calcPricing();

    // 检查是否有已选优惠券（先算价再验券）
    const selectedCoupon = wx.getStorageSync('selectedCoupon');
    if (selectedCoupon) {
      this.applyCoupon(selectedCoupon);
    }
  },

  onUnload() {
    wx.removeStorageSync('selectedCoupon');
  },

  // 切换附加服务
  onToggleExtra(e) {
    const id = e.currentTarget.dataset.id;
    const { deliveryServices, onboardServices, laborServices, otherServices } = this.data;

    let listName = null;
    let list = null;
    let found = null;

    // 查找服务所在列表
    const lists = [
      { name: 'deliveryServices', data: deliveryServices },
      { name: 'onboardServices', data: onboardServices },
      { name: 'laborServices', data: laborServices },
      { name: 'otherServices', data: otherServices }
    ];

    for (const l of lists) {
      const item = l.data.find(s => s.id === id);
      if (item) {
        listName = l.name;
        list = [...l.data];
        found = item;
        break;
      }
    }

    if (found) {
      found.on = !found.on;

      // 配送方式互斥逻辑
      if (listName === 'deliveryServices') {
        list.forEach(s => {
          s.on = s.id === id;
        });
      }

      this.setData({ [listName]: list });
      this.calcPricing();
    }
  },

  // 计算价格
  calcPricing() {
    const { serviceType, vehicle, deliveryServices, onboardServices, laborServices, otherServices, couponDiscount, distance } = this.data;

    // 收集选中的附加服务
    const selectedExtras = [
      ...deliveryServices.filter(s => s.on),
      ...onboardServices.filter(s => s.on),
      ...laborServices.filter(s => s.on),
      ...otherServices.filter(s => s.on)
    ];

    // 使用 price.js 计算
    const pricingResult = price.calcPrice({
      service: serviceType,
      vehicle: vehicle,
      extras: selectedExtras,
      distance: distance
    });

    // 搬家服务：套餐一口价 + 车型差价（相对微面），与服务端 recalcPrice 保持一致
    if (serviceType === 'move' && movePkg) {
      const pkgs = app.globalData.movePackages || [];
      const pkg = pkgs.find(p => p.id === movePkg);
      if (pkg && pkg.price) {
        const vanStart = 30; // 微面起步价（与 system_config 一致）
        const vehStart = (vehicle && vehicle.startPrice) || vanStart;
        const diff = Math.max(0, vehStart - vanStart);
        pricingResult.start = pkg.price + diff;
        pricingResult.mile = 0;
        pricingResult.shareDiscount = 0;
        pricingResult.total = Math.round((pkg.price + diff + pricingResult.extra) * 100) / 100;
      }
    }

    // 优惠券抵扣
    const total = Math.max(0, pricingResult.total - couponDiscount);

    this.setData({
      pricing: {
        start: pricingResult.start,
        mile: pricingResult.mile,
        extra: pricingResult.extra,
        shareDiscount: pricingResult.shareDiscount,
        coupon: couponDiscount,
        total: total
      }
    });
  },

  // 选择优惠券
  onSelectCoupon() {
    wx.navigateTo({
      url: '/pages/coupon/coupon?mode=select'
    });
  },

  // 应用优惠券（含门槛/有效期校验）
  applyCoupon(coupon) {
    let discount = 0;
    let couponText = '暂无可用';

    if (coupon) {
      // 门槛校验（兼容 threshold / minAmount）
      const threshold = coupon.threshold || coupon.minAmount;
      const subtotal = this.data.pricing.total || 0;
      if (threshold && subtotal < threshold) {
        wx.showToast({ title: `订单满¥${threshold}可用`, icon: 'none' });
        return;
      }
      // 有效期校验（兼容 validDate / expiryTime）
      const expireAt = coupon.validDate || coupon.expiryTime;
      if (expireAt && new Date(expireAt) < new Date()) {
        wx.showToast({ title: '优惠券已过期', icon: 'none' });
        return;
      }
      if (coupon.amount) {
        discount = coupon.amount;
        couponText = `-¥${coupon.amount}`;
      } else if (coupon.discount) {
        discount = subtotal * (1 - coupon.discount);
        couponText = `${coupon.discount * 10}折`;
      }
    }

    this.setData({
      selectedCoupon: coupon,
      couponText,
      couponDiscount: discount
    });

    this.calcPricing();
  },

  // 协议勾选
  onAgreeChange(e) {
    this.setData({ agreed: e.detail.value.length > 0 });
  },

  // 协议勾选（MD3 自定义 checkbox）
  onAgreeToggle() {
    this.setData({ agreed: !this.data.agreed });
  },

  // 编辑货物信息
  onEditGoods() {
    wx.showModal({
      title: '货物信息',
      editable: true,
      placeholderText: '请输入货物描述',
      success: (res) => {
        if (res.confirm && res.content) {
          this.setData({
            goodsList: [{ name: res.content, quantity: 1 }]
          });
        }
      }
    });
  },

  // 备注输入
  onRemarkInput(e) {
    this.setData({ goodsRemark: e.detail.value });
  },

  // 支付（含防抖 guard，防止重复点击创建多单）
  async onPay() {
    // 防抖：已在支付中则忽略
    if (this.data._paying) {
      return;
    }
    this.setData({ _paying: true });

    try {
      if (!this.data.agreed) {
        toast.error('请阅读并同意用户协议');
        return;
      }

      const { fromAddress, toAddress, serviceType, vehicle, movePkg, bookTime, pricing, deliveryServices, onboardServices, laborServices, otherServices, goodsList, goodsRemark, distance } = this.data;

      // 收集选中的附加服务
      const selectedExtras = [
        ...deliveryServices.filter(s => s.on),
        ...onboardServices.filter(s => s.on),
        ...laborServices.filter(s => s.on),
        ...otherServices.filter(s => s.on)
      ];

      const confirm = await new Promise(resolve => {
        wx.showModal({
          title: '确认支付',
          content: `确认支付 ¥${pricing.total}？`,
          confirmText: '确认支付',
          success: (res) => resolve(res.confirm)
        });
      });

      if (!confirm) return;

      // 请求订阅消息权限（在支付前请求）
      requestOrderSubscribe().catch(err => {
        console.log('订阅消息请求失败:', err);
      });

      toast.loading('下单中...');

      // 调试日志
      console.log('[onPay] 准备提交的订单数据:', { fromAddress, toAddress, serviceType, vehicle, pricing });

      // 1. 调用云函数创建订单
      const createResult = await authCloudCall('order', {
        action: 'create',
        data: {
          fromAddress,
          toAddress,
          serviceType,
          vehicleType: vehicle?.id,
          vehicleName: vehicle?.name,
          movePkg,
          bookTime: bookTime === '现在用车' ? new Date() : bookTime,
          goods: goodsList,
          remark: goodsRemark,
          pricing,
          extras: selectedExtras,
          distance
        }
      });

      toast.hideLoading();
      console.log('订单创建成功:', createResult);

      // 2. 组装订单信息并保存（待支付状态，收银台支付成功后推进为 matching）
      const orderInfo = {
        _id: createResult._id,
        orderNo: createResult.orderNo,
        fromAddress,
        toAddress,
        serviceType,
        vehicle,
        movePkg,
        bookTime,
        pricing,
        extras: selectedExtras,
        goodsList,
        goodsRemark,
        status: 'pending',
        createTime: new Date()
      };
      orderStore.setCurrentOrder(orderInfo);
      emit(EVENTS.ORDER_CREATED, orderInfo);

      // 3. 跳转收银台完成支付（收银台内完成支付推进与订单跟踪跳转）
      wx.redirectTo({
        url: `/pages/payment/payment?orderId=${createResult._id}&orderNo=${createResult.orderNo}&amount=${pricing.total}`
      });
      return;

    } catch (err) {
      toast.hideLoading();
      console.error('下单失败:', err);
      // 错误提示已在 request.js 中处理
    } finally {
      // 重置防抖标志，允许下次支付
      this.setData({ _paying: false });
    }
  }
});
