<template>
  <!-- pages/evaluation/evaluation.vue — MD3 服务评价 -->
  <view class="evaluation-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="服务评价" show-back mode="solid"></custom-navbar>

    <scroll-view scroll-y class="eval-scroll" style="height: 100vh;">
      <!-- 司机信息 -->
      <view class="driver-section">
        <view class="driver-avatar">
          <image v-if="driverAvatar" :src="driverAvatar" mode="aspectFill"></image>
          <text v-else>{{ driverName.charAt(0) }}</text>
        </view>
        <view class="driver-name">感谢您对 {{ driverName }} 的评价</view>
        <view class="driver-sub">您的反馈将帮助我们做得更好</view>
      </view>

      <!-- 评分区域 -->
      <view class="rating-card">
        <view class="section-label">请对本次服务评分</view>

        <!-- 分项评分 -->
        <view class="rating-items">
          <view v-for="item in ratingDimensions" :key="item.key" class="rating-item">
            <view class="rating-item-label">{{ item.label }}</view>
            <view class="stars-row">
              <view
                v-for="star in 5"
                :key="star"
                class="star-btn"
                :class="{ 'is-active': star < ratings[item.key] }"
                @tap="onSetRating(item.key, star + 1)"
              >
                <image :src="`/static/icons/star${star < ratings[item.key] ? '-active' : ''}.png`" mode="aspectFit"></image>
              </view>
            </view>
            <view class="rating-desc" :class="{ 'is-good': ratings[item.key] >= 4 }">{{ ratingLabels[ratings[item.key]] }}</view>
          </view>
        </view>
      </view>

      <!-- 标签选择 -->
      <view class="section tags-section">
        <view class="section-label">选择标签（可选）</view>
        <view class="tags-wrap">
          <view
            v-for="item in availableTags"
            :key="item.id"
            class="md-chip md-chip--filter"
            :class="{ 'is-on': tags.includes(item.id) }"
            @tap="onToggleTag(item.id)"
          >
            <text class="tag-emoji">{{ item.emoji }}</text>
            <text class="tag-label">{{ item.label }}</text>
            <view v-if="tags.includes(item.id)" class="chip-check"><text>✓</text></view>
          </view>
        </view>
      </view>

      <!-- 评价内容 -->
      <view class="section">
        <view class="section-label">写下您的评价（可选）</view>
        <view class="textarea-wrap">
          <textarea
            class="content-input"
            placeholder="分享您的使用体验，帮助我们做得更好..."
            placeholder-class="content-placeholder"
            :value="content"
            @input="onContentInput"
            :maxlength="maxContentLength"
          />
          <view class="word-count">{{ content.length }}/{{ maxContentLength }}</view>
        </view>
      </view>

      <!-- 图片上传 -->
      <view class="section">
        <view class="section-label">上传图片（可选）</view>
        <view class="images-wrap">
          <view v-for="(img, index) in images" :key="index" class="image-item">
            <image :src="img" mode="aspectFill" @tap="onPreviewImage(img)"></image>
            <view class="remove-btn" @tap.stop="onRemoveImage(index)">
              <image src="/static/icons/close.png" mode="aspectFit"></image>
            </view>
          </view>
          <view v-if="images.length < maxImages" class="add-image" @tap="onChooseImage">
            <view class="add-ico">
              <image src="/static/icons/camera.png" mode="aspectFit"></image>
            </view>
            <text>{{ images.length }}/{{ maxImages }}</text>
          </view>
        </view>
      </view>

      <!-- 匿名评价 -->
      <view class="anonymous-section">
        <checkbox-group @change="onAnonymousChange">
          <label class="anonymous-label">
            <checkbox value="anonymous" :checked="isAnonymous" color="#1A5ECB" />
            <text>匿名评价</text>
          </label>
        </checkbox-group>
        <text class="anonymous-tip">匿名评价不会显示您的头像和昵称</text>
      </view>

      <view class="eval-safe-bottom"></view>
    </scroll-view>

    <!-- 提交按钮 -->
    <view class="submit-bar">
      <button
        class="submit-btn"
        :class="{ 'md-btn--disabled': !canEvaluate }"
        :disabled="submitting || !canEvaluate"
        @tap="onSubmit"
      >
        {{ submitting ? '提交中...' : (canEvaluate ? '提交评价' : '暂不可评价') }}
      </button>
    </view>
  </view>
</template>

<script>
import toast from '../../utils/toast'
import { authCloudCall } from '../../utils/request'
import { emit } from '../../utils/eventBus'

export default {
  data() {
    return {
      orderId: '',
      driverName: '',
      driverAvatar: '',

      // 评分维度定义
      ratingDimensions: [
        { key: 'serviceAttitude', label: '服务态度' },
        { key: 'transportSpeed', label: '运输速度' },
        { key: 'goodsProtection', label: '货物安全' }
      ],

      // 评分（1-5）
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
    }
  },

  onLoad(options) {
    const { orderId, driverName, driverAvatar } = options || {}

    this.orderId = orderId || ''
    this.driverName = decodeURIComponent(driverName || '司机')
    this.driverAvatar = driverAvatar || ''

    // 检查是否可以评价
    this.checkCanEvaluate()

    // 获取订单信息
    if (orderId) {
      this.getOrderInfo()
    }
  },

  methods: {
    // 检查是否可以评价
    async checkCanEvaluate() {
      try {
        const result = await authCloudCall(
          'evaluation',
          { action: 'canEvaluate', orderId: this.orderId },
          { showError: false }
        )

        if (!result.canEvaluate) {
          toast.info(result.reason || '暂不可评价')
          this.canEvaluate = false
        } else {
          this.canEvaluate = true
        }
      } catch (err) {
        console.error('检查评价状态失败:', err)
        this.canEvaluate = true // 默认可评价
      }
    },

    // 获取订单信息
    async getOrderInfo() {
      try {
        const result = await authCloudCall(
          'order',
          { action: 'getDetail', data: { orderId: this.orderId } },
          { showError: false }
        )

        if (result) {
          this.driverName = result.driverName || this.driverName
          this.driverAvatar = result.driverAvatar || ''
        }
      } catch (err) {
        console.error('获取订单信息失败:', err)
      }
    },

    // 设置评分（star 0-4，点击存 1-5）
    onSetRating(dimension, rating) {
      this.ratings[dimension] = rating
    },

    // 切换标签
    onToggleTag(tag) {
      const index = this.tags.indexOf(tag)
      if (index > -1) {
        this.tags.splice(index, 1)
      } else {
        if (this.tags.length >= 5) {
          toast.info('最多选择5个标签')
          return
        }
        this.tags.push(tag)
      }
    },

    // 输入评价内容
    onContentInput(e) {
      const content = e.detail.value
      if (content.length > this.maxContentLength) {
        toast.info(`评价内容最多${this.maxContentLength}字`)
        return
      }
      this.content = content
    },

    // 选择图片
    onChooseImage() {
      const remaining = this.maxImages - this.images.length

      if (remaining <= 0) {
        toast.info(`最多上传${this.maxImages}张图片`)
        return
      }

      uni.chooseImage({
        count: remaining,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const tempFilePaths = res.tempFilePaths
          this.images = [...this.images, ...tempFilePaths]
        }
      })
    },

    // 预览图片
    onPreviewImage(url) {
      uni.previewImage({
        current: url,
        urls: this.images
      })
    },

    // 删除图片
    onRemoveImage(index) {
      this.images.splice(index, 1)
    },

    // 匿名评价切换
    onAnonymousChange(e) {
      this.isAnonymous = (e.detail.value || []).length > 0
    },

    // 提交评价
    async onSubmit() {
      const { submitting, canEvaluate, orderId, ratings, content, tags, images, isAnonymous } = this

      if (submitting) return

      if (!canEvaluate) {
        toast.info('暂不可评价此订单')
        return
      }

      // 校验评分
      const scoreValues = Object.values(ratings)
      if (scoreValues.some((s) => s < 1 || s > 5)) {
        toast.error('请完成所有评分')
        return
      }

      this.submitting = true

      try {
        uni.showLoading({ title: '提交中...' })

        // 上传图片（如有）
        let uploadedImages = []
        if (images.length > 0) {
          uploadedImages = await this.uploadImages(images)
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
        })

        uni.hideLoading()

        if (result && result._id) {
          toast.success('评价成功')

          // 触发事件通知订单列表刷新
          emit('evaluationCreated', { orderId, evaluationId: result._id })

          // 返回上一页
          setTimeout(() => {
            uni.navigateBack()
          }, 1500)
        } else {
          throw new Error('评价提交失败')
        }
      } catch (err) {
        uni.hideLoading()
        console.error('提交评价失败:', err)
        toast.error(err.message || '提交失败，请重试')
        this.submitting = false
      }
    },

    // 上传图片到云存储
    async uploadImages(tempPaths) {
      const uploadedUrls = []

      for (const path of tempPaths) {
        try {
          const ext = path.split('.').pop()
          const cloudPath = `evaluations/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`

          // #ifdef MP-WEIXIN
          const uploadResult = await wx.cloud.uploadFile({
            cloudPath,
            filePath: path
          })
          uploadedUrls.push(uploadResult.fileID)
          // #endif
        } catch (err) {
          console.error('上传图片失败:', err)
        }
      }

      return uploadedUrls
    },

    // 计算平均分
    getAverageRating() {
      const values = Object.values(this.ratings)
      const sum = values.reduce((a, b) => a + b, 0)
      return (sum / values.length).toFixed(1)
    }
  }
}
</script>

<style lang="scss" scoped>
.evaluation-page {
  min-height: 100vh;
  background: var(--md-surface);
  overflow-x: hidden;
  padding-bottom: 0;
}

.eval-scroll {
  box-sizing: border-box;
}

/* ========== 司机信息区 ========== */
.driver-section {
  position: relative;
  margin: 24rpx 28rpx 0;
  background: linear-gradient(160deg, #1A5ECB 0%, #2563EB 60%, #3B82F6 100%);
  border-radius: var(--radius-xl);
  padding: 48rpx 32rpx 44rpx;
  text-align: center;
  color: var(--md-on-primary);
  overflow: hidden;
  box-shadow: var(--shadow-brand);
}

.driver-section::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.05) 1.5rpx, transparent 1.5rpx),
    linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1.5rpx, transparent 1.5rpx);
  background-size: 56rpx 56rpx;
}

.driver-avatar {
  width: 128rpx;
  height: 128rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  border: 4rpx solid rgba(255, 255, 255, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 24rpx;
  font-size: 48rpx;
  font-weight: 700;
  overflow: hidden;
  position: relative;
  z-index: 1;
  box-shadow: var(--shadow-3);
}

.driver-avatar image {
  width: 100%;
  height: 100%;
}

.driver-name {
  font-size: 32rpx;
  font-weight: 600;
  position: relative;
  z-index: 1;
}

.driver-sub {
  font-size: 24rpx;
  opacity: 0.8;
  margin-top: 10rpx;
  position: relative;
  z-index: 1;
}

/* ========== 评分卡片 ========== */
.rating-card {
  margin: 24rpx 28rpx 0;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 32rpx 28rpx;
  box-shadow: var(--shadow-2);
}

.section-label {
  font-size: 27rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 8rpx;
}

.rating-items {
  margin-top: 8rpx;
}

.rating-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--md-outline-variant);
}

.rating-item:last-child {
  border-bottom: none;
}

.rating-item-label {
  font-size: 27rpx;
  color: var(--md-on-surface);
  font-weight: 500;
  width: 150rpx;
  flex-shrink: 0;
}

.stars-row {
  display: flex;
  gap: 14rpx;
}

.star-btn {
  padding: 6rpx;
  transition: transform var(--duration-2) var(--ease-emphasized);
}

.star-btn:active {
  transform: scale(0.88);
}

.star-btn.is-active {
  animation: star-pop var(--duration-3) var(--ease-emphasized);
}

@keyframes star-pop {
  0% { transform: scale(0.8); }
  60% { transform: scale(1.12); }
  100% { transform: scale(1); }
}

.star-btn image {
  width: 52rpx;
  height: 52rpx;
}

.rating-desc {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  width: 96rpx;
  text-align: right;
  flex-shrink: 0;
}

.rating-desc.is-good {
  color: var(--md-primary);
  font-weight: 600;
}

/* ========== 区块 ========== */
.section {
  margin: 32rpx 28rpx 0;
}

.tags-section {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 32rpx 28rpx;
  box-shadow: var(--shadow-2);
}

.tags-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 20rpx;
}

.md-chip--filter {
  display: flex;
  align-items: center;
  gap: 8rpx;
  height: 68rpx;
  padding: 0 24rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-low);
  color: var(--md-on-surface-variant);
  font-size: 25rpx;
  font-weight: 500;
  border: 2rpx solid transparent;
  transition: all var(--duration-2) var(--ease-emphasized);
}

.md-chip--filter.is-on {
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  border-color: var(--md-primary);
  font-weight: 600;
}

.tag-emoji {
  font-size: 26rpx;
}

.chip-check {
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  background: var(--md-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: 4rpx;
}

.chip-check text {
  font-size: 18rpx;
  color: var(--md-on-primary);
  font-weight: 700;
}

/* ========== 评价内容 ========== */
.textarea-wrap {
  position: relative;
  margin-top: 20rpx;
  background: var(--md-surface-container-low);
  border-radius: var(--radius-md);
  padding: 24rpx 24rpx 56rpx;
}

.content-input {
  width: 100%;
  min-height: 200rpx;
  font-size: 28rpx;
  color: var(--md-on-surface);
  line-height: 1.6;
}

.content-placeholder {
  color: var(--md-on-surface-variant);
  opacity: 0.6;
}

.word-count {
  position: absolute;
  right: 24rpx;
  bottom: 20rpx;
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  font-family: var(--font-mono);
}

/* ========== 图片上传 ========== */
.images-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  margin-top: 20rpx;
}

.image-item {
  position: relative;
  width: 192rpx;
  height: 192rpx;
}

.image-item image {
  width: 100%;
  height: 100%;
  border-radius: var(--radius-sm);
}

.remove-btn {
  position: absolute;
  top: -16rpx;
  right: -16rpx;
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: var(--md-error);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-2);
}

.remove-btn image {
  width: 24rpx;
  height: 24rpx;
  filter: brightness(0) invert(1);
}

.add-image {
  width: 192rpx;
  height: 192rpx;
  border: 3rpx dashed var(--md-outline);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  background: var(--md-surface-container-low);
  box-sizing: border-box;
}

.add-image:active {
  background: var(--md-surface-container-high);
}

.add-ico {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
}

.add-ico image {
  width: 36rpx;
  height: 36rpx;
  opacity: 0.6;
}

.add-image text {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  font-family: var(--font-mono);
}

/* ========== 匿名评价 ========== */
.anonymous-section {
  margin: 32rpx 28rpx 0;
  padding: 8rpx 0;
}

.anonymous-label {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 28rpx;
  color: var(--md-on-surface);
}

.anonymous-label checkbox {
  transform: scale(0.85);
}

.anonymous-tip {
  display: block;
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  margin-top: 10rpx;
  padding-left: 44rpx;
}

.eval-safe-bottom {
  height: calc(220rpx + env(safe-area-inset-bottom, 0px));
}

/* ========== 提交按钮 ========== */
.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
}

.submit-btn {
  width: 100%;
  height: 100rpx;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 31rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-brand);
  line-height: 100rpx;
}

.submit-btn::after {
  border: none;
}

.submit-btn:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}

.md-btn--disabled {
  opacity: 0.45;
  box-shadow: none;
}
</style>
