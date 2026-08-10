// pages/chat/chat.js
const app = getApp();
const toast = require('../../utils/toast');
const { cloudCall, authCloudCall } = require('../../utils/request');

Page({
  data: {
    driverName: '司机',
    orderId: '',
    orderNo: '',
    driverOpenid: '',
    messageList: [],
    inputText: '',
    keyboardHeight: 0,
    loading: false
  },

  onLoad(options) {
    const { orderId, orderNo, driverName, driverOpenid } = options;
    
    this.setData({
      orderId: orderId || '',
      orderNo: orderNo || '',
      driverName: decodeURIComponent(driverName || '司机'),
      driverOpenid: driverOpenid || ''
    });
    
    // 更新导航栏标题
    wx.setNavigationBarTitle({
      title: '与 ' + this.data.driverName + ' 聊天'
    });
    
    // 加载聊天记录
    if (orderId) {
      this.loadChatHistory();
    } else {
      this.loadLocalChatHistory();
    }
  },

  onShow() {
    // 每次显示时刷新聊天记录
    if (this.data.orderId) {
      this.loadChatHistory();
    }
  },

  // 从云端加载聊天历史
  async loadChatHistory() {
    if (!this.data.orderId) return;

    try {
      this.setData({ loading: true });
      
      const result = await authCloudCall('message', {
        action: 'getChatHistory',
        orderId: this.data.orderId
      }, { showLoading: false, showError: false });

      if (result && result.list) {
        const messages = result.list.map(msg => this.formatMessage(msg));
        this.setData({
          messageList: messages,
          loading: false
        });
      } else {
        this.loadLocalChatHistory();
      }
    } catch (err) {
      console.error('加载聊天记录失败:', err);
      this.loadLocalChatHistory();
    }
  },

  // 加载本地聊天记录
  loadLocalChatHistory() {
    const { orderNo, driverName } = this.data;
    const key = `chat_${orderNo || 'local'}`;
    const history = wx.getStorageSync(key) || [];
    
    // 如果本地没有，添加一条欢迎消息
    if (history.length === 0) {
      history.push({
        id: 'welcome',
        type: 'driver',
        content: `您好，我是${driverName}，很高兴为您服务！`,
        time: this.formatTime(new Date())
      });
    }
    
    this.setData({ messageList: history, loading: false });
  },

  // 格式化消息
  formatMessage(msg) {
    const createTime = msg.createTime ? new Date(msg.createTime) : new Date();
    
    return {
      id: msg._id || msg.id,
      type: msg.fromOpenid === app.globalData.openid ? 'user' : 'driver',
      content: msg.content,
      time: this.formatTime(createTime)
    };
  },

  // 格式化时间
  formatTime(date) {
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    if (isToday) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) + ' ' +
             date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
  },

  // 保存聊天记录到本地
  saveChatHistory() {
    const key = `chat_${this.data.orderNo || 'local'}`;
    wx.setStorageSync(key, this.data.messageList);
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  onSend() {
    const { inputText, messageList } = this.data;
    if (!inputText.trim()) return;

    const newMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: inputText.trim(),
      time: this.formatTime(new Date())
    };

    this.setData({
      messageList: [...messageList, newMessage],
      inputText: ''
    });

    this.saveChatHistory();

    if (this.data.orderId && this.data.driverOpenid) {
      this.sendMessageToCloud(newMessage);
    }
  },

  // 发送消息到云端
  async sendMessageToCloud(message) {
    try {
      await authCloudCall('message', {
        action: 'sendChatMessage',
        orderId: this.data.orderId,
        toOpenid: this.data.driverOpenid,
        content: message.content
      }, { showLoading: false, showError: false });
    } catch (err) {
      console.error('发送消息失败:', err);
    }
  },

  onCallDriver() {
    const { driverOpenid } = this.data;
    
    // 从当前订单获取司机电话
    const currentOrder = app.globalData.currentOrder;
    const phone = currentOrder?.driverPhone || '';
    
    if (phone) {
      wx.makePhoneCall({
        phoneNumber: phone,
        fail: () => {
          toast.error('拨打失败');
        }
      });
    } else if (driverOpenid) {
      toast.info('无法获取司机电话');
    }
  }
});
