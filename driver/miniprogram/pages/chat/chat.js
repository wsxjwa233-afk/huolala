// pages/chat/chat.js
const app = getApp();
const { callCloud } = require('../../utils/cloud');

Page({
  data: {
    orderId: '',
    orderNo: '',
    userName: '货主',
    userOpenid: '',
    messageList: [],
    inputText: '',
    loading: false
  },

  onLoad(options) {
    const { orderId, orderNo, userName, userOpenid } = options;
    this.setData({
      orderId: orderId || '',
      orderNo: orderNo || '',
      userName: decodeURIComponent(userName || '货主'),
      userOpenid: userOpenid || ''
    });
    wx.setNavigationBarTitle({ title: '与货主沟通' });

    if (orderId) {
      this.loadChatHistory();
    }
  },

  async loadChatHistory() {
    if (!this.data.orderId) return;
    this.setData({ loading: true });
    try {
      const result = await callCloud('message', {
        action: 'getChatHistory',
        data: { orderId: this.data.orderId }
      });
      if (result && result.list) {
        const messages = result.list.map(msg => ({
          id: msg._id || msg.id,
          type: msg.fromOpenid === app.globalData.driverInfo?.openid ? 'driver' : 'user',
          content: msg.content,
          time: this.formatTime(msg.createTime)
        }));
        this.setData({ messageList: messages, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (err) {
      console.error('加载聊天记录失败:', err);
      this.setData({ loading: false });
    }
  },

  formatTime(createTime) {
    if (!createTime) return '';
    const date = new Date(createTime);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  async onSend() {
    const { inputText, messageList, orderId, userOpenid } = this.data;
    if (!inputText.trim()) return;

    const newMessage = {
      id: Date.now().toString(),
      type: 'driver',
      content: inputText.trim(),
      time: this.formatTime(new Date())
    };

    this.setData({
      messageList: [...messageList, newMessage],
      inputText: ''
    });

    if (orderId && userOpenid) {
      try {
        await callCloud('message', {
          action: 'sendChatMessage',
          data: {
            orderId,
            toOpenid: userOpenid,
            content: newMessage.content
          }
        });
      } catch (err) {
        console.error('发送消息失败:', err);
        wx.showToast({ title: '消息发送失败', icon: 'none' });
      }
    }
  },

  onCallUser() {
    const order = app.globalData.currentOrder || {};
    const phone = order.userPhoneRaw || order.userPhone || '';
    if (phone) {
      wx.makePhoneCall({ phoneNumber: phone });
    } else {
      wx.showToast({ title: '无法获取货主电话', icon: 'none' });
    }
  }
});