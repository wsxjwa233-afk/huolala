// pages/coupon/coupon.js
Page({
  data: {
    currentTab: 'available',
    selectMode: false,
    selectedId: '',
    tabs: [
      { key: 'available', text: '可用' },
      { key: 'used', text: '已使用' },
      { key: 'expired', text: '已过期' }
    ],
    availableCoupons: [],
    usedCoupons: [],
    expiredCoupons: []
  },

  onLoad(options) {
    this.setData({ selectMode: options.mode === 'select' });
    this.loadCoupons();
  },

  loadCoupons() {
    // 模拟数据
    const coupons = wx.getStorageSync('coupons') || [
      {
        id: 'c1',
        name: '新人专享券',
        desc: '满50减10元',
        amount: 10,
        threshold: 50,
        validDate: '2026-08-31',
        status: 'available'
      },
      {
        id: 'c2',
        name: '搬家专用券',
        desc: '满200减30元',
        amount: 30,
        threshold: 200,
        validDate: '2026-08-15',
        status: 'available'
      },
      {
        id: 'c3',
        name: '限时折扣券',
        desc: '8折优惠券',
        amount: 0,
        threshold: 100,
        discount: 0.8,
        validDate: '2026-07-15',
        status: 'expired'
      }
    ];

    const available = coupons.filter(c => c.status === 'available');
    const used = coupons.filter(c => c.status === 'used');
    const expired = coupons.filter(c => c.status === 'expired');

    this.setData({
      availableCoupons: available,
      usedCoupons: used,
      expiredCoupons: expired
    });
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.key;
    this.setData({ currentTab: tab });
  },

  onUseCoupon(e) {
    const { id } = e.currentTarget.dataset;
    const coupon = this.data.availableCoupons.find(c => c.id === id);
    if (coupon) {
      if (this.data.selectMode) {
        wx.setStorageSync('selectedCoupon', coupon);
        wx.navigateBack();
      } else {
        wx.showToast({ title: '优惠券已领取', icon: 'success' });
      }
    }
  },

  onNoCoupon() {
    if (this.data.selectMode) {
      wx.removeStorageSync('selectedCoupon');
      wx.navigateBack();
    }
  }
});
