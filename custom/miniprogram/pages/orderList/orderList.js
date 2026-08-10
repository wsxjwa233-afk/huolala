// pages/orderList/orderList.js
const app = getApp();
const toast = require('../../utils/toast');
const { on, off, EVENTS } = require('../../utils/eventBus');
const { orderListState } = require('../../utils/pageState');
const orderStore = require('../../utils/store/orderStore');

Page({
  data: {
    tabs: [
      { key: 'all', text: '全部' },
      { key: 'ongoing', text: '进行中' },
      { key: 'pending', text: '待支付' },
      { key: 'completed', text: '已完成' }
    ],
    currentTab: 'all',
    orderList: [],
    allOrders: [],
    page: 1,
    hasMore: true,
    loading: false,
    scrollTop: 0
  },

  onLoad() {
    if (!app.globalData.isLoggedIn) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }

    // 订阅订单创建事件
    this.subscriptionId = on(EVENTS.ORDER_CREATED, (order) => {
      const localOrders = wx.getStorageSync('orderList') || [];
      const newOrders = [order, ...localOrders];
      wx.setStorageSync('orderList', newOrders);
      this.loadOrders();
    });

    // 订阅订单取消事件
    this.cancelSubscriptionId = on(EVENTS.ORDER_CANCELLED, () => {
      this.loadOrders();
    });

    // 订阅订单状态变更事件（订单跟踪页状态变化时更新列表）
    this.statusSubscriptionId = on(EVENTS.ORDER_STATUS_CHANGED, (data) => {
      console.log('[OrderList] 收到订单状态变更:', data);
      // 更新本地列表中的订单状态
      this.updateOrderInList(data.orderId, data.newStatus);
    });

    // 订阅订单完成事件
    this.completedSubscriptionId = on(EVENTS.ORDER_COMPLETED, () => {
      this.loadOrders();
    });
  },

  onUnload() {
    // 保存状态
    this.saveState();

    // 取消订阅：直接调用 on() 返回的 unsubscribe 函数
    if (this.subscriptionId) this.subscriptionId();
    if (this.cancelSubscriptionId) this.cancelSubscriptionId();
    if (this.statusSubscriptionId) this.statusSubscriptionId();
    if (this.completedSubscriptionId) this.completedSubscriptionId();
  },

  onShow() {
    // 恢复状态
    this.restoreState();
    
    // 刷新数据
    this.loadOrders();
  },

  onHide() {
    // 页面隐藏时保存状态
    this.saveState();
  },

  onPullDownRefresh() {
    this.loadOrders();
    wx.stopPullDownRefresh();
  },

  onReachBottom() {
    if (this.data.hasMore) {
      this.loadMoreOrders();
    }
  },

  // 恢复保存的状态
  restoreState() {
    const state = orderListState.getState();
    
    if (state && !orderListState.isExpired()) {
      this.setData({
        currentTab: state.currentTab || 'all',
        scrollTop: state.scrollTop || 0
      });
    }
  },

  // 保存当前状态
  saveState() {
    orderListState.saveState({
      currentTab: this.data.currentTab,
      scrollTop: this.data.scrollTop
    });
  },

  // 滚动位置变化
  onScroll(e) {
    const scrollTop = e.detail.scrollTop;
    this._scrollTimer && clearTimeout(this._scrollTimer);
    this._scrollTimer = setTimeout(() => {
      orderListState.saveScrollTop(scrollTop);
    }, 300);
  },

  loadOrders() {
    // 优先从云函数加载
    this.loadOrdersFromCloud();
  },

  // 从云函数加载订单
  async loadOrdersFromCloud(reset = true) {
    try {
      const page = reset ? 1 : (this.data.page || 1) + 1;
      const result = await wx.cloud.callFunction({
        name: 'order',
        data: {
          action: 'getList',
          data: {
            page,
            pageSize: 20
          }
        }
      });

      if (result.result && result.result.code === 0 && result.result.data.list) {
        let cloudOrders = result.result.data.list;

        if (reset) {
          // 合并本地存储的订单（去重）
          const localOrders = wx.getStorageSync('orderList') || [];
          const orderIds = new Set(cloudOrders.map(o => o._id));
          for (const order of localOrders) {
            if (order._id && !orderIds.has(order._id)) {
              cloudOrders.push(order);
            }
          }
          wx.setStorageSync('orderList', cloudOrders);
        } else {
          // 翻页：追加到已有列表（去重）
          const merged = [...this.data.allOrders, ...cloudOrders];
          const seen = new Set();
          const deduped = merged.filter(o => {
            if (seen.has(o._id)) return false;
            seen.add(o._id);
            return true;
          });
          cloudOrders = deduped;
        }

        // 预处理显示字段（WXML 不支持方法调用）
        cloudOrders = this.decorateOrders(cloudOrders);

        this.setData({
          allOrders: cloudOrders,
          orderList: this.filterOrders(cloudOrders, this.data.currentTab),
          page,
          hasMore: result.result.data.list.length >= 20
        });
        return;
      } else {
        this.setData({ hasMore: false });
      }
    } catch (err) {
      console.log('从云函数加载订单失败:', err);
      if (reset) {
        this.loadOrdersFromLocal();
      } else {
        this.setData({ hasMore: false });
      }
    }
  },

  // 预处理订单显示字段（driverInitial 等）
  decorateOrders(orders) {
    return orders.map(o => ({
      ...o,
      driverInitial: o.driverName ? o.driverName.charAt(0) : '',
      statusText: o.statusText || o.status || ''
    }));
  },

  // 从本地存储加载订单（兜底方案）
  loadOrdersFromLocal() {
    const globalOrder = app.globalData.currentOrder;
    const storeOrder = orderStore.getCurrentOrder();
    const localOrders = wx.getStorageSync('orderList') || [];

    // 合并订单（去重）
    let allOrders = [];
    const orderIds = new Set();

    // 优先使用 orderStore 的订单（新版）
    if (storeOrder && storeOrder._id) {
      allOrders.push(storeOrder);
      orderIds.add(storeOrder._id);
    }

    // 添加 globalData 订单（兼容旧版）
    if (globalOrder && globalOrder._id && !orderIds.has(globalOrder._id)) {
      allOrders.push(globalOrder);
      orderIds.add(globalOrder._id);
    }

    // 添加本地存储订单
    for (const order of localOrders) {
      if (order._id && !orderIds.has(order._id)) {
        allOrders.push(order);
        orderIds.add(order._id);
      }
    }

    allOrders = this.decorateOrders(allOrders);

    const filtered = this.filterOrders(allOrders, this.data.currentTab);
    this.setData({ orderList: filtered });
  },

  /**
   * 更新列表中指定订单的状态
   */
  updateOrderInList(orderId, newStatus) {
    const updateList = list => list.map(order => {
      if (order._id === orderId) {
        return { ...order, status: newStatus };
      }
      return order;
    });

    this.setData({
      orderList: updateList(this.data.orderList),
      allOrders: updateList(this.data.allOrders)
    });

    // 同时更新本地存储
    const localOrders = wx.getStorageSync('orderList') || [];
    const updatedLocal = localOrders.map(order => {
      if (order._id === orderId) {
        return { ...order, status: newStatus };
      }
      return order;
    });
    wx.setStorageSync('orderList', updatedLocal);
  },

  loadMoreOrders() {
    // 翻页加载（云函数 getList 分页）
    this.loadOrdersFromCloud(false);
  },

  filterOrders(orders, tab) {
    if (tab === 'all') return orders;
    
    const statusMap = {
      ongoing: ['matching', 'accepted', 'arriving', 'loading', 'transporting', 'arrived'],
      pending: ['pending'],
      completed: ['completed']
    };
    
    const statuses = statusMap[tab];
    if (!statuses) return orders;
    
    return orders.filter(o => statuses.includes(o.status));
  },

  onTabChange(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ 
      currentTab: key, 
      orderList: [],
      scrollTop: 0  // Tab切换时重置滚动位置
    });
    
    // 保存Tab状态
    orderListState.saveCurrentTab(key);
    
    this.loadOrders();
  },

  goToHome() {
    wx.switchTab({ url: '/pages/home/home' });
  },

  goToDetail(e) {
    const order = e.currentTarget.dataset.order;
    app.globalData.currentOrder = order;
    wx.navigateTo({ url: `/pages/orderDetail/orderDetail?id=${order._id || order.id}` });
  },

  goToTracking(e) {
    const order = e.currentTarget.dataset.order;
    app.globalData.currentOrder = order;
    wx.navigateTo({ url: `/pages/orderTracking/orderTracking?id=${order._id || order.id}` });
  },

  // 待支付订单 → 收银台继续支付
  goToPay(e) {
    const order = e.currentTarget.dataset.order;
    const amount = order.pricing?.total || 0;
    wx.navigateTo({
      url: `/pages/payment/payment?orderId=${order._id || order.id}&orderNo=${order.orderNo}&amount=${amount}`
    });
  },

  onContact(e) {
    const phone = e.currentTarget.dataset.phone || '13800138000';
    wx.makePhoneCall({
      phoneNumber: phone,
      fail: () => {
        wx.showToast({ title: '拨打失败', icon: 'none' });
      }
    });
  },

  onRateOrder(e) {
    const order = e.currentTarget.dataset.order;
    wx.navigateTo({
      url: `/pages/evaluation/evaluation?orderId=${order._id || order.id}&driverName=${encodeURIComponent(order.driverName || '司机')}`
    });
  },

  onCancelOrder(e) {
    const order = e.currentTarget.dataset.order;

    wx.showModal({
      title: '确认取消',
      content: '确定要取消此订单吗？',
      confirmColor: '#EF4444',
      success: (res) => {
        if (res.confirm) {
          // 调用云函数取消（data 包裹参数）
          wx.cloud.callFunction({
            name: 'order',
            data: {
              action: 'cancel',
              data: { orderId: order._id || order.id }
            },
            success: (res) => {
              if (res.result && res.result.code === 0) {
                // 更新内存中的订单列表
                const cancelList = list => list.map(o => {
                  if ((o._id || o.id) === (order._id || order.id)) {
                    return { ...o, status: 'cancelled', statusText: '已取消' };
                  }
                  return o;
                });
                this.setData({
                  orderList: cancelList(this.data.orderList),
                  allOrders: cancelList(this.data.allOrders)
                });

                // 更新本地存储
                const localOrders = wx.getStorageSync('orderList') || [];
                const updatedLocal = localOrders.map(o => {
                  if ((o._id || o.id) === (order._id || order.id)) {
                    return { ...o, status: 'cancelled', statusText: '已取消' };
                  }
                  return o;
                });
                wx.setStorageSync('orderList', updatedLocal);

                // 发送取消事件
                const { emit, EVENTS } = require('../../utils/eventBus');
                emit(EVENTS.ORDER_CANCELLED, {
                  orderId: order._id || order.id,
                  orderNo: order.orderNo
                });

                toast.success('订单已取消');
              } else {
                toast.error(res.result?.message || '取消失败');
              }
            },
            fail: (err) => {
              console.error('取消订单失败:', err);
              toast.error('取消失败');
            }
          });
        }
      }
    });
  },

  // 删除历史订单（仅已完成/已取消）
  onDeleteOrder(e) {
    const order = e.currentTarget.dataset.order;
    if (!order) return;

    wx.showModal({
      title: '删除订单',
      content: '删除后订单将从列表中移除，确定删除吗？',
      confirmColor: '#EF4444',
      success: (res) => {
        if (!res.confirm) return;

        wx.cloud.callFunction({
          name: 'order',
          data: {
            action: 'delete',
            data: { orderId: order._id || order.id }
          },
          success: (res) => {
            if (res.result && res.result.code === 0) {
              toast.success('订单已删除');

              // 本地列表移除（含分页缓存）
              const id = order._id || order.id;
              const filterList = list => list.filter(o => (o._id || o.id) !== id);
              this.setData({
                orderList: filterList(this.data.orderList),
                allOrders: filterList(this.data.allOrders)
              });

              // 同步本地存储
              const localOrders = wx.getStorageSync('orderList') || [];
              const updatedLocal = localOrders.filter(o => (o._id || o.id) !== (order._id || order.id));
              wx.setStorageSync('orderList', updatedLocal);
            } else {
              toast.error(res.result?.message || '删除失败');
            }
          },
          fail: (err) => {
            console.error('删除订单失败:', err);
            toast.error('删除失败，请重试');
          }
        });
      }
    });
  }
});
