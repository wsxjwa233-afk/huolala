// pages/address/address.js
const app = getApp();

Page({
  data: {
    addressList: [],
    loading: false
  },

  onLoad() {
    this.loadAddresses();
  },

  onShow() {
    this.loadAddresses();
  },

  loadAddresses() {
    // 从本地存储加载地址
    const addresses = wx.getStorageSync('addresses') || [];
    this.setData({ addressList: addresses });
  },

  saveAddresses() {
    wx.setStorageSync('addresses', this.data.addressList);
  },

  // 添加地址
  onAddAddress() {
    wx.navigateTo({
      url: '/pages/address/edit?type=add'
    });
  },

  // 编辑地址
  onEditAddress(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/address/edit?id=${id}`
    });
  },

  // 选择地址（用于下单页调用）
  onSelectAddress(e) {
    const { id } = e.currentTarget.dataset;
    const address = this.data.addressList.find(item => item.id === id);
    
    if (this.data.selectMode) {
      const pages = getCurrentPages();
      const prevPage = pages[pages.length - 2];
      if (prevPage && prevPage.selectAddress) {
        prevPage.selectAddress(address);
      }
      wx.navigateBack();
    }
  },

  // 删除地址
  onDeleteAddress(e) {
    const { id } = e.currentTarget.dataset;
    
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这个地址吗？',
      confirmColor: '#EF4444',
      success: (res) => {
        if (res.confirm) {
          const list = this.data.addressList.filter(item => item.id !== id);
          this.setData({ addressList: list });
          this.saveAddresses();
          wx.showToast({ title: '已删除', icon: 'success' });
        }
      }
    });
  },

  // 设置默认地址
  onSetDefault(e) {
    const { id } = e.currentTarget.dataset;
    const list = this.data.addressList.map(item => ({
      ...item,
      isDefault: item.id === id
    }));
    this.setData({ addressList: list });
    this.saveAddresses();
    wx.showToast({ title: '已设为默认', icon: 'success' });
  },

  // 选择地图位置
  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        console.log('选择了位置:', res);
        // 跳转到编辑页面，传入选择的坐标
        wx.navigateTo({
          url: `/pages/address/edit?type=add&lat=${res.latitude}&lng=${res.longitude}&name=${encodeURIComponent(res.name || res.address)}&address=${encodeURIComponent(res.address)}`
        });
      },
      fail: (err) => {
        if (err.errMsg !== 'chooseLocation:fail cancel') {
          wx.showToast({ title: '请允许位置权限', icon: 'none' });
        }
      }
    });
  }
});
