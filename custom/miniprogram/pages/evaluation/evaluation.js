// pages/evaluation/evaluation.js
const app = getApp();
const toast = require('../../utils/toast');
const { authCloudCall } = require('../../utils/request');

Page({
  data: {
    orderId: '',
    driverName: '',
    driverAvatar: '',
    
    // 评分维度定义
    ratingDimensions: [
      { key: 'serviceAttitude', label: '服务态度' },
      { key: 'transportSpeed', label: '运输速度' },
      { key: 'goodsProtection', label: '货物安全' }
    ],
    
    // 评分
    ratings: {
      serviceAttitude: 5,
      transportSpeed: 5,
      goodsProtection: 5
    },
    
    // 评分描述
    ratingLabels: {
      1: '很差',
      2: '较差',
      3: '一般',
      4: '满意',
      5: '非常满意'
    },
    
    // 评价内容
    content: '',
    maxContentLength: 200,
    
    // 标签
    tags: [],
    availableTags: [
      { id: '准时', label: '准时到达', emoji: '⏰' },
      { id: '态度好', label: '态度友好', emoji: '😊' },
      { id: '货物安全', label: '货物完好', emoji: '📦' },
      { id: '驾驶平稳', label: '驾驶平稳', emoji: '🚗' },
      { id: '沟通顺畅', label: '沟通顺畅', emoji: '💬' },
      { id: '专业', label: '非常专业', emoji: '👍' },
      { id: '价格合理', label: '价格合理', emoji: '💰' },
      { id: '热心', label: '热心帮忙', emoji: '❤️' }
    ],
    
    // 图片上传
    images: [],
    maxImages: 9,
    
    // 匿名
    isAnonymous: false,
    
    // 状态
    submitting: false,
    canEvaluate: false
  },

  onLoad(options) {
    const { orderId, driverName, driverAvatar } = options || {};
    
    this.setData({
      orderId: orderId || '',
      driverName: decodeURIComponent(driverName || '司机'),
      driverAvatar: driverAvatar || ''
    });
    
    // 检查是否可以评价
    this.checkCanEvaluate();
    
    // 获取订单信息
    if (orderId) {
      this.getOrderInfo();
    }
  },

  // 检查是否可以评价
  async checkCanEvaluate() {
    try {
      const result = await authCloudCall('evaluation', {
        action: 'canEvaluate',
        orderId: this.data.orderId
      });
      
      if (!result.canEvaluate) {
        toast.info(result.reason || '暂不可评价');
        this.setData({ canEvaluate: false });
      } else {
        this.setData({ canEvaluate: true });
      }
    } catch (err) {
      console.error('检查评价状态失败:', err);
      this.setData({ canEvaluate: true }); // 默认可评价
    }
  },

  // 获取订单信息
  async getOrderInfo() {
    try {
      const result = await authCloudCall('order', {
        action: 'getDetail',
        data: { orderId: this.data.orderId }
      });
      
      if (result) {
        this.setData({
          driverName: result.driverName || this.data.driverName,
          driverAvatar: result.driverAvatar || ''
        });
      }
    } catch (err) {
      console.error('获取订单信息失败:', err);
    }
  },

  // 设置评分
  onSetRating(e) {
    const { dimension, rating } = e.currentTarget.dataset;
    const { ratings } = this.data;
    ratings[dimension] = rating;
    this.setData({ ratings });
  },

  // 切换标签
  onToggleTag(e) {
    const { tag } = e.currentTarget.dataset;
    const { tags } = this.data;
    
    const index = tags.indexOf(tag);
    if (index > -1) {
      tags.splice(index, 1);
    } else {
      if (tags.length >= 5) {
        toast.info('最多选择5个标签');
        return;
      }
      tags.push(tag);
    }
    
    this.setData({ tags });
  },

  // 输入评价内容
  onContentInput(e) {
    const content = e.detail.value;
    const { maxContentLength } = this.data;
    
    if (content.length > maxContentLength) {
      toast.info(`评价内容最多${maxContentLength}字`);
      return;
    }
    
    this.setData({ content });
  },

  // 选择图片
  onChooseImage() {
    const { images, maxImages } = this.data;
    const remaining = maxImages - images.length;
    
    if (remaining <= 0) {
      toast.info(`最多上传${maxImages}张图片`);
      return;
    }
    
    wx.chooseImage({
      count: remaining,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePaths = res.tempFilePaths;
        this.setData({
          images: [...images, ...tempFilePaths]
        });
      }
    });
  },

  // 预览图片
  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset;
    wx.previewImage({
      current: url,
      urls: this.data.images
    });
  },

  // 删除图片
  onRemoveImage(e) {
    const { index } = e.currentTarget.dataset;
    const { images } = this.data;
    images.splice(index, 1);
    this.setData({ images });
  },

  // 匿名评价切换
  onAnonymousChange(e) {
    this.setData({ isAnonymous: e.detail.value.length > 0 });
  },

  // 提交评价
  async onSubmit() {
    const { submitting, canEvaluate, orderId, ratings, content, tags, images, isAnonymous } = this.data;
    
    if (submitting) return;
    
    if (!canEvaluate) {
      toast.info('暂不可评价此订单');
      return;
    }
    
    // 校验评分
    const scoreValues = Object.values(ratings);
    if (scoreValues.some(s => s < 1 || s > 5)) {
      toast.error('请完成所有评分');
      return;
    }
    
    this.setData({ submitting: true });
    
    try {
      wx.showLoading({ title: '提交中...' });
      
      // 上传图片（如有）
      let uploadedImages = [];
      if (images.length > 0) {
        uploadedImages = await this.uploadImages(images);
      }
      
      // 提交评价
      const result = await authCloudCall('evaluation', {
        action: 'create',
        orderId,
        ratings,
        content: content.trim(),
        tags,
        images: uploadedImages,
        isAnonymous
      });
      
      wx.hideLoading();
      
      if (result && result._id) {
        toast.success('评价成功');
        
        // 触发事件通知订单列表刷新
        const { emit } = require('../../utils/eventBus');
        emit('evaluationCreated', { orderId, evaluationId: result._id });
        
        // 返回上一页
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        throw new Error('评价提交失败');
      }
    } catch (err) {
      wx.hideLoading();
      console.error('提交评价失败:', err);
      toast.error(err.message || '提交失败，请重试');
      this.setData({ submitting: false });
    }
  },

  // 上传图片到云存储
  async uploadImages(tempPaths) {
    const uploadedUrls = [];
    
    for (const path of tempPaths) {
      try {
        const ext = path.split('.').pop();
        const cloudPath = `evaluations/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        
        const uploadResult = await wx.cloud.uploadFile({
          cloudPath,
          filePath: path
        });
        
        uploadedUrls.push(uploadResult.fileID);
      } catch (err) {
        console.error('上传图片失败:', err);
      }
    }
    
    return uploadedUrls;
  },

  // 计算平均分
  getAverageRating() {
    const { ratings } = this.data;
    const values = Object.values(ratings);
    const sum = values.reduce((a, b) => a + b, 0);
    return (sum / values.length).toFixed(1);
  }
});
