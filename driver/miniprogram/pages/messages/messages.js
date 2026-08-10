// pages/messages/messages.js
const app = getApp();
const { callCloud } = require('../../utils/cloud');

Page({
  data: {
    messages: []
  },

  onShow() {
    this.checkLogin();
    this.loadMessages();
  },

  checkLogin() {
    const driverInfo = wx.getStorageSync('driverInfo');
    if (!driverInfo || !driverInfo._id) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  async loadMessages() {
    try {
      const list = await callCloud('message', {
        action: 'getMessageList',
        data: { page: 1, pageSize: 50 }
      });
      if (list && list.list) {
        const messages = list.list.map(msg => ({
          id: msg._id,
          title: msg.title || '系统通知',
          preview: msg.content || '',
          time: this.formatTime(msg.createTime),
          unread: !msg.isRead,
          badge: msg.isRead ? 0 : 1,
          avatarClass: msg.type === 'order' ? 'green' : 'blue',
          avatarText: (msg.title || '系统').charAt(0),
          link: msg.link || ''
        }));
        this.setData({ messages });
      } else {
        this.setData({ messages: [] });
      }
    } catch (err) {
      console.error('加载消息失败:', err);
      this.setData({ messages: [] });
    }
  },

  formatTime(createTime) {
    if (!createTime) return '';
    const date = new Date(createTime);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    return `${date.getMonth() + 1}-${date.getDate()}`;
  },

  async onTapMessage(e) {
    const msg = e.currentTarget.dataset.msg;
    if (!msg) return;

    if (msg.unread) {
      try {
        await callCloud('message', {
          action: 'markAsRead',
          data: { messageId: msg.id }
        });
      } catch (e) {
        console.error('标记已读失败:', e);
      }
      const messages = this.data.messages.map(m => {
        if (m.id === msg.id) return { ...m, unread: false, badge: 0 };
        return m;
      });
      this.setData({ messages });
    }

    // 订单消息 → 跳转工作台查看当前订单
    if (msg.type === 'order') {
      wx.switchTab({ url: '/pages/workbench/workbench' });
    }
  }
});