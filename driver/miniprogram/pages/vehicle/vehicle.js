// pages/vehicle/vehicle.js — 司机车辆管理
const app = getApp();
const { callCloudSimple } = require('../../utils/cloud');

Page({
  data: {
    vehicleTypes: [],
    selectedType: '',
    driverTypeName: '',
    plate: '',
    plateFocus: false,
    loading: true
  },

  onLoad() {
    this.checkLogin();
    this.loadVehicleTypes();
  },

  checkLogin() {
    const driverInfo = wx.getStorageSync('driverInfo');
    if (!driverInfo || !driverInfo._id) {
      wx.redirectTo({ url: '/pages/login/login' });
    }
  },

  loadDriverVehicle() {
    const driverInfo = wx.getStorageSync('driverInfo') || app.globalData.driverInfo || {};
    const typeId = driverInfo.vehicleType || '';
    this.setData({
      selectedType: typeId,
      plate: driverInfo.vehiclePlate || '',
      driverTypeName: this.getTypeName(typeId)
    });
  },

  getTypeName(typeId) {
    const item = this.data.vehicleTypes.find(v => v.id === typeId);
    return item ? item.name : '';
  },

  async loadVehicleTypes() {
    try {
      const res = await callCloudSimple('login-driver', { action: 'getVehicleTypes' });
      if (res.result && res.result.code === 0) {
        const types = res.result.data.vehicleTypes || [];
        this.setData({ vehicleTypes: types, loading: false });
      } else {
        this.setData({ loading: false });
        wx.showToast({ title: res.result?.message || '加载车型失败', icon: 'none' });
      }
    } catch (e) {
      console.error('加载车型失败:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '网络错误，请重试', icon: 'none' });
    }
    this.loadDriverVehicle();
  },

  onSelectVehicle(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      selectedType: id,
      driverTypeName: this.getTypeName(id)
    });
  },

  onPlateInput(e) {
    this.setData({ plate: e.detail.value.toUpperCase() });
  },

  onPlateFocus() {
    this.setData({ plateFocus: true });
  },

  onPlateBlur() {
    this.setData({ plateFocus: false });
  },

  async onSave() {
    const { selectedType, plate } = this.data;
    if (!selectedType) {
      wx.showToast({ title: '请选择车型', icon: 'none' });
      return;
    }
    if (!plate) {
      wx.showToast({ title: '请填写车牌号', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });
    try {
      const res = await callCloudSimple('login-driver', {
        action: 'updateInfo',
        data: { vehicleType: selectedType, vehiclePlate: plate }
      });

      wx.hideLoading();
      if (res.result && res.result.code === 0) {
        const driverInfo = wx.getStorageSync('driverInfo') || app.globalData.driverInfo || {};
        const updated = {
          ...driverInfo,
          vehicleType: selectedType,
          vehicleTypeName: this.data.driverTypeName,
          vehiclePlate: plate
        };
        wx.setStorageSync('driverInfo', updated);
        app.globalData.driverInfo = updated;

        wx.showToast({ title: '车辆信息已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 800);
      } else {
        wx.showToast({ title: res.result?.message || '保存失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      console.error('保存车辆信息失败:', e);
      wx.showToast({ title: '网络错误，请重试', icon: 'none' });
    }
  }
});
