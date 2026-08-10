// pages/address/edit.js
const app = getApp();

Page({
  data: {
    id: '',
    type: 'add',
    name: '',
    phone: '',
    address: '',
    tag: '',
    lat: '',
    lng: '',
    isDefault: false
  },

  onLoad(options) {
    const { type, id, lat, lng, name, address } = options;
    
    this.setData({ type: type || 'add' });
    
    if (type === 'edit' && id) {
      this.setData({ id });
      this.loadAddress(id);
    }
    
    if (lat && lng) {
      this.setData({
        lat,
        lng,
        address: decodeURIComponent(address || ''),
        name: decodeURIComponent(name || '')
      });
    }

    if (type === 'add') {
      wx.setNavigationBarTitle({ title: '新增地址' });
    }
  },

  loadAddress(id) {
    const addresses = wx.getStorageSync('addresses') || [];
    const address = addresses.find(item => item.id === id);
    if (address) {
      this.setData({ ...address });
      wx.setNavigationBarTitle({ title: '编辑地址' });
    }
  },

  // 名称输入
  onNameInput(e) {
    this.setData({ name: e.detail.value });
  },

  // 电话输入
  onPhoneInput(e) {
    this.setData({ phone: e.detail.value });
  },

  // 地址输入
  onAddressInput(e) {
    this.setData({ address: e.detail.value });
  },

  // 选择标签
  onSelectTag(e) {
    const tag = e.currentTarget.dataset.tag;
    this.setData({ tag: this.data.tag === tag ? '' : tag });
  },

  // 切换默认地址
  onToggleDefault() {
    this.setData({ isDefault: !this.data.isDefault });
  },

  // 选择地图位置
  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          lat: res.latitude,
          lng: res.longitude,
          address: res.address || res.name
        });
      }
    });
  },

  // 保存
  onSave() {
    const { name, phone, address, tag, lat, lng } = this.data;
    
    if (!name.trim()) {
      wx.showToast({ title: '请输入联系人姓名', icon: 'none' });
      return;
    }
    
    if (!phone.trim() || !/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }
    
    if (!address.trim()) {
      wx.showToast({ title: '请输入详细地址', icon: 'none' });
      return;
    }

    const addresses = wx.getStorageSync('addresses') || [];
    
    if (this.data.id) {
      // 更新
      const index = addresses.findIndex(item => item.id === this.data.id);
      if (index !== -1) {
        addresses[index] = { id: this.data.id, name, phone, address, tag, lat, lng };
      }
    } else {
      // 新增
      const id = 'addr_' + Date.now();
      const newAddress = { id, name, phone, address, tag, lat, lng };
      
      // 如果设置为默认，先取消其他默认
      if (this.data.isDefault) {
        addresses.forEach(item => item.isDefault = false);
      }
      newAddress.isDefault = addresses.length === 0;
      
      addresses.push(newAddress);
    }

    wx.setStorageSync('addresses', addresses);
    wx.showToast({ title: '保存成功', icon: 'success' });
    
    setTimeout(() => {
      wx.navigateBack();
    }, 1000);
  }
});
