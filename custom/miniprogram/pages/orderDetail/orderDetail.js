// pages/orderDetail/orderDetail.js
const app = getApp();
const toast = require('../../utils/toast');
const { authCloudCall } = require('../../utils/request');

Page({
  data: {
    order: null,
    statusText: '',
    driverInfo: null,
    evaluation: null
  },

  onLoad(options) {
    const { id } = options;
    if (id) {
      this.orderId = id;
      this.loadOrder(id);
      this.refreshFromCloud(id);
    }
  },

  onShow() {
    // 刷新订单和评价状态（本地 + 云端）
    if (this.data.order?._id) {
      this.loadOrder(this.data.order._id);
      this.refreshFromCloud(this.data.order._id);
    }
  },

  // 从云端拉取最新订单状态（避免停留在详情页时状态陈旧）
  async refreshFromCloud(id) {
    try {
      const result = await authCloudCall('order', {
        action: 'getDetail',
        data: { id }
      });
      if (result && result._id) {
        this.applyOrder(result);
      }
    } catch (e) {
      console.log('刷新订单失败:', e);
    }
  },

  // 应用订单数据到页面
  applyOrder(order) {
    const statusText = app.globalData.orderStatus?.[order.status]?.text
      || order.statusText || order.status || '';
    this.setData({
      order,
      statusText,
      driverInfo: order.driver || this.buildDriverInfo(order)
    });

    // 如果订单已完成，加载评价
    if (order.status === 'completed') {
      this.loadEvaluation(order._id);
    }
  },

  loadOrder(id) {
    // 本地兜底：从全局数据或本地存储加载订单
    const order = app.globalData.currentOrder || wx.getStorageSync('currentOrder');
    if (order && order._id === id) {
      this.applyOrder(order);
    }
  },

  // 构建司机信息
  buildDriverInfo(order) {
    if (!order.driverName) return null;
    return {
      name: order.driverName,
      phone: order.driverPhone,
      avatarText: order.driverName.charAt(0),
      rating: order.driverRating || 5.0,
      carPlate: order.vehiclePlate || '',
      carType: order.vehicleType || ''
    };
  },

  // 加载评价
  async loadEvaluation(orderId) {
    try {
      const result = await authCloudCall('evaluation', {
        action: 'getOrderEvaluation',
        orderId
      });
      
      if (result) {
        this.setData({ evaluation: result });
      }
    } catch (err) {
      console.error('加载评价失败:', err);
    }
  },

  // 联系司机
  onCallDriver() {
    if (this.data.driverInfo?.phone) {
      wx.makePhoneCall({
        phoneNumber: this.data.driverInfo.phone
      });
    }
  },

  // 发送消息
  onMessageDriver() {
    const { order } = this.data;
    if (order?.driverOpenid) {
      wx.navigateTo({
        url: `/pages/chat/chat?driverOpenid=${order.driverOpenid}&orderId=${order._id}`
      });
    } else {
      toast.info('司机信息不存在');
    }
  },

  // 查看地图
  onViewMap() {
    const { order } = this.data;
    if (order?.fromAddress) {
      wx.openLocation({
        latitude: order.fromAddress.lat || 39.908823,
        longitude: order.fromAddress.lng || 116.397470,
        name: order.fromAddress.name,
        address: order.fromAddress.address
      });
    }
  },

  // 取消订单
  onCancelOrder() {
    const { order } = this.data;
    wx.showModal({
      title: '确认取消',
      content: '确定要取消此订单吗？取消后订单将无法恢复。',
      confirmColor: '#EF4444',
      success: async (res) => {
        if (res.confirm) {
          try {
            await authCloudCall('order', {
              action: 'cancel',
              data: { orderId: order._id }
            });
            toast.success('订单已取消');
            setTimeout(() => {
              wx.navigateBack();
            }, 1500);
          } catch (err) {
            toast.error('取消失败');
          }
        }
      }
    });
  },

  // 复制订单号
  onCopyOrderNo() {
    if (this.data.order?.orderNo) {
      wx.setClipboardData({
        data: this.data.order.orderNo
      });
    }
  },

  // 去评价
  onGoToEvaluate() {
    const { order, driverInfo } = this.data;
    wx.navigateTo({
      url: `/pages/evaluation/evaluation?orderId=${order._id}&driverName=${encodeURIComponent(driverInfo?.name || '司机')}`
    });
  },

  // 再次下单
  onRateOrder() {
    const { order } = this.data;
    // 将起点和终点复制到全局
    if (order.fromAddress) {
      app.globalData.lastFromAddress = order.fromAddress;
    }
    if (order.toAddress) {
      app.globalData.lastToAddress = order.toAddress;
    }
    wx.switchTab({ url: '/pages/home/home' });
  },

  // 预览评价图片
  onPreviewEvalImage(e) {
    const { url } = e.currentTarget.dataset;
    const images = this.data.evaluation?.images || [];
    wx.previewImage({
      current: url,
      urls: images
    });
  }
});
