// pages/profile/profile.js

const app = getApp();

Page({
  data: {
    userName: '用户',
    phone: '138****8888',
    avatarText: '用'
  },

  onLoad() {
    if (!app.globalData.isLoggedIn) {
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    
    this.loadUserInfo();
  },

  onShow() {
    this.loadUserInfo();
  },

  loadUserInfo() {
    const userInfo = app.globalData.userInfo || {};
    
    this.setData({
      userName: userInfo.nickname || '用户',
      phone: userInfo.phone ? userInfo.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') : '未登录',
      avatarText: (userInfo.nickname || '用').charAt(0)
    });
  },

  onEditProfile() {
    wx.showToast({ title: '编辑资料功能开发中', icon: 'none' });
  },

  onNavigate(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;

    // 已实现的页面真实跳转；未实现的页面优雅降级提示
    const realPages = ['/pages/orderList/orderList', '/pages/coupon/coupon', '/pages/address/address'];
    if (realPages.includes(url)) {
      if (url === '/pages/orderList/orderList') {
        wx.switchTab({ url });
      } else {
        wx.navigateTo({ url });
      }
    } else {
      wx.showToast({ title: '功能开发中', icon: 'none' });
    }
  },

  onCallService() {
    wx.makePhoneCall({
      phoneNumber: '10103636',
      fail: () => {
        wx.showToast({ title: '拨打失败', icon: 'none' });
      }
    });
  },

  onLogout() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      confirmColor: '#EF4444',
      success: (res) => {
        if (res.confirm) {
          app.logout();
          // 使用 reLaunch 清空页面栈，防止返回到上一页
          wx.reLaunch({ url: '/pages/login/login' });
        }
      }
    });
  }
});
