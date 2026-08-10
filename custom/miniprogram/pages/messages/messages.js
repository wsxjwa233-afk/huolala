// pages/messages/messages.js
const app = getApp();
const toast = require('../../utils/toast');
const { cloudCall, authCloudCall } = require('../../utils/request');
const { messagesState } = require('../../utils/pageState');

Page({
  data: {
    tabs: [
      { key: 'all', text: '全部' },
      { key: 'order', text: '订单消息' },
      { key: 'system', text: '系统通知' }
    ],
    currentTab: 'all',
    messageList: [],
    unreadCount: 0,
    loading: false,
    refreshing: false,
    scrollTop: 0
  },

  onLoad() {
    if (!app.globalData.isLoggedIn) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
  },

  onShow() {
    this.restoreState();
    this.loadMessages();
  },

  onHide() {
    this.saveState();
  },

  // 恢复状态
  restoreState() {
    const state = messagesState.getState();
    if (state) {
      this.setData({
        currentTab: state.currentTab || 'all',
        scrollTop: state.scrollTop || 0
      });
    }
  },

  // 保存状态
  saveState() {
    messagesState.saveState({
      currentTab: this.data.currentTab,
      scrollTop: this.data.scrollTop
    });
  },

  // 滚动事件
  onScroll(e) {
    const scrollTop = e.detail.scrollTop;
    this._scrollTimer && clearTimeout(this._scrollTimer);
    this._scrollTimer = setTimeout(() => {
      messagesState.saveScrollTop(scrollTop);
    }, 300);
  },

  onPullDownRefresh() {
    this.loadMessages(true);
  },

  onTabChange(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ currentTab: key, scrollTop: 0 });
    messagesState.saveCurrentTab(key);
    this.loadMessages();
  },

  // 加载消息列表
  async loadMessages(refresh = false) {
    if (this.data.loading) return;

    this.setData({ loading: true, refreshing: refresh });

    try {
      const { currentTab } = this.data;
      
      // 转换类型筛选
      let type = null;
      if (currentTab === 'order') {
        type = 'order';
      } else if (currentTab === 'system') {
        type = 'sys';
      }

      const result = await authCloudCall('message', {
        action: 'getMessageList',
        type
      }, { showLoading: false, showError: false });

      if (result && result.list) {
        // 格式化消息数据
        const messages = result.list.map(msg => this.formatMessage(msg));
        
        this.setData({
          messageList: messages,
          unreadCount: result.unreadCount || 0,
          loading: false,
          refreshing: false
        });
      } else {
        this.setData({ messageList: [], loading: false, refreshing: false });
      }
    } catch (err) {
      console.error('加载消息失败:', err);
      this.setData({ messageList: [], loading: false, refreshing: false });
    }

    wx.stopPullDownRefresh();
  },

  // 格式化消息数据
  formatMessage(msg) {
    // 转换时间格式
    let timeText = '';
    const createTime = msg.createTime ? new Date(msg.createTime) : new Date();
    const now = new Date();
    const diffMs = now - createTime;
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) {
      timeText = '刚刚';
    } else if (diffMin < 60) {
      timeText = `${diffMin}分钟前`;
    } else if (diffMin < 1440) {
      timeText = `${Math.floor(diffMin / 60)}小时前`;
    } else if (diffMin < 10080) {
      timeText = `${Math.floor(diffMin / 1440)}天前`;
    } else {
      timeText = `${createTime.getMonth() + 1}/${createTime.getDate()}`;
    }

    // 获取名字首字
    let avatarText = '系';
    let name = '系统通知';
    if (msg.type === 'driver' || msg.type === 'order') {
      name = msg.driverInfo?.name || '司机';
      avatarText = name.charAt(0);
    } else if (msg.title) {
      name = msg.title;
      avatarText = name.charAt(0);
    }

    return {
      id: msg._id,
      type: msg.type,
      avatarText,
      name,
      preview: msg.content || msg.title || '',
      time: timeText,
      unread: !msg.isRead,
      orderNo: msg.orderNo || '',
      orderId: msg.relatedId || '',
      link: msg.link || ''
    };
  },

  onMessageTap(e) {
    const msg = e.currentTarget.dataset.msg;

    // 标记消息为已读
    if (msg.unread) {
      this.markAsRead(msg.id);
    }

    if (msg.type === 'driver' || msg.type === 'order') {
      // 优先跳转订单跟踪/详情链接（消息推送时已生成），否则进入聊天
      if (msg.link) {
        wx.navigateTo({ url: msg.link });
      } else if (msg.orderId) {
        wx.navigateTo({
          url: `/pages/chat/chat?orderId=${msg.orderId}&driverName=${encodeURIComponent(msg.name)}`
        });
      }
    } else {
      // 系统消息显示详情
      wx.showModal({
        title: msg.name,
        content: msg.preview,
        showCancel: false,
        confirmText: '我知道了'
      });
    }
  },

  // 标记已读
  async markAsRead(messageId) {
    try {
      await authCloudCall('message', {
        action: 'markAsRead',
        messageId
      }, { showLoading: false, showError: false });

      // 更新本地状态
      const messages = this.data.messageList.map(m => {
        if (m.id === messageId) {
          return { ...m, unread: false };
        }
        return m;
      });
      this.setData({ messageList: messages });
    } catch (err) {
      console.error('标记已读失败:', err);
    }
  }
});
