<template>
  <!-- pages/address/address.vue — MD3 地址管理 -->
  <view class="address-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="常用地址" show-back mode="solid"></custom-navbar>

    <scroll-view scroll-y class="addr-scroll" style="height: 100vh;">
      <!-- 地址列表 -->
      <view v-if="addressList.length > 0" class="address-list">
        <view
          v-for="item in addressList"
          :key="item.id"
          class="address-card"
          :class="{ 'is-default': item.isDefault }"
        >
          <view class="card-main" @tap="onSelectAddress(item)" hover-class="card-main-hover">
            <view class="card-header">
              <view v-if="item.isDefault" class="md-tag md-tag--primary">默认</view>
              <view v-if="item.tag === 'home'" class="md-tag md-tag--warning">家</view>
              <view v-if="item.tag === 'company'" class="md-tag md-tag--info">公司</view>
              <text class="name">{{ item.name }}</text>
            </view>
            <view class="address-detail">{{ item.address }}</view>
            <view class="address-phone">{{ item.phone }}</view>
          </view>

          <view class="card-actions">
            <view class="action-btn" @tap="onSetDefault(item)" hover-class="action-hover">
              <image class="action-icon" src="/static/icons/star.png" mode="aspectFit"></image>
              <text>{{ item.isDefault ? '已默认' : '设为默认' }}</text>
            </view>
            <view class="action-btn" @tap="onEditAddress(item)" hover-class="action-hover">
              <image class="action-icon" src="/static/icons/edit.png" mode="aspectFit"></image>
              <text>编辑</text>
            </view>
            <view class="action-btn danger" @tap="onDeleteAddress(item)" hover-class="action-hover">
              <image class="action-icon" src="/static/icons/delete.png" mode="aspectFit"></image>
              <text>删除</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 空状态 -->
      <view v-else class="md-empty">
        <view class="md-empty-icon">
          <image src="/static/icons/location.png" mode="aspectFit"></image>
        </view>
        <view class="md-empty-title">暂无地址</view>
        <view class="md-empty-desc">添加常用地址，下单更便捷</view>
      </view>

      <view class="addr-safe-bottom"></view>
    </scroll-view>

    <!-- 添加按钮 -->
    <view class="add-bar">
      <button class="add-btn" @tap="onAddAddress">
        <image class="add-icon" src="/static/icons/add.png" mode="aspectFit"></image>
        新增地址
      </button>
      <button class="location-btn" @tap="onChooseLocation">
        <image class="location-icon" src="/static/icons/location.png" mode="aspectFit"></image>
        地图选点
      </button>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      addressList: [],
      loading: false,
      selectMode: false
    }
  },

  onLoad(options) {
    this.selectMode = (options || {}).mode === 'select'
    this.loadAddresses()
  },

  onShow() {
    this.loadAddresses()
  },

  methods: {
    loadAddresses() {
      // 从本地存储加载地址
      const addresses = uni.getStorageSync('addresses') || []
      this.addressList = addresses
    },

    saveAddresses() {
      uni.setStorageSync('addresses', this.addressList)
    },

    // 添加地址
    onAddAddress() {
      uni.navigateTo({ url: '/pages/address/edit?type=add' })
    },

    // 编辑地址
    onEditAddress(item) {
      uni.navigateTo({ url: `/pages/address/edit?id=${item.id}` })
    },

    // 选择地址（用于下单页调用）
    onSelectAddress(item) {
      if (this.selectMode) {
        const pages = getCurrentPages()
        const prevPage = pages[pages.length - 2]
        if (prevPage && prevPage.selectAddress) {
          prevPage.selectAddress(item)
        }
        uni.navigateBack()
      }
    },

    // 删除地址
    onDeleteAddress(item) {
      uni.showModal({
        title: '确认删除',
        content: '确定要删除这个地址吗？',
        confirmColor: '#EF4444',
        success: (res) => {
          if (res.confirm) {
            this.addressList = this.addressList.filter((a) => a.id !== item.id)
            this.saveAddresses()
            uni.showToast({ title: '已删除', icon: 'success' })
          }
        }
      })
    },

    // 设置默认地址
    onSetDefault(item) {
      this.addressList = this.addressList.map((a) => ({
        ...a,
        isDefault: a.id === item.id
      }))
      this.saveAddresses()
      uni.showToast({ title: '已设为默认', icon: 'success' })
    },

    // 选择地图位置（跳转 mapPicker 选点后进入编辑页）
    onChooseLocation() {
      uni.navigateTo({ url: '/pages/mapPicker/mapPicker?type=address' })
    },

    // mapPicker 回调（通过 getCurrentPages 调用）
    selectLocation(result) {
      const { lat, lng, name, address } = result
      const displayName = name || address
      uni.navigateTo({
        url: `/pages/address/edit?type=add&lat=${lat}&lng=${lng}&name=${encodeURIComponent(displayName || '')}&address=${encodeURIComponent(address || '')}`
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.address-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 180rpx;
}

.addr-scroll {
  box-sizing: border-box;
}

/* ========== 地址列表 ========== */
.address-list {
  padding: 24rpx 28rpx 0;
}

.address-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 28rpx;
  margin-bottom: 24rpx;
  box-shadow: var(--shadow-2);
  overflow: hidden;
  position: relative;
}

.address-card.is-default {
  border-top: 6rpx solid var(--md-primary);
}

.card-main {
  padding-bottom: 20rpx;
  border-bottom: 1rpx solid var(--md-outline-variant);
  border-radius: var(--radius-sm);
  padding: 8rpx;
}

.card-main-hover {
  background: var(--md-surface-container);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 14rpx;
}

.card-header .name {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-left: 4rpx;
}

.md-tag {
  padding: 4rpx 16rpx;
  border-radius: var(--radius-full);
  font-size: 20rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.md-tag--primary {
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
}

.md-tag--warning {
  background: var(--md-warning-container);
  color: var(--md-on-warning-container);
}

.md-tag--info {
  background: var(--md-info-container);
  color: var(--md-on-info-container);
}

.address-detail {
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  line-height: 1.5;
  padding: 0 8rpx;
}

.address-phone {
  font-size: 24rpx;
  color: var(--md-outline);
  margin-top: 8rpx;
  padding: 0 8rpx;
  font-family: var(--font-mono);
}

/* ========== 操作栏 ========== */
.card-actions {
  display: flex;
  padding-top: 20rpx;
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  height: 72rpx;
  border-radius: var(--radius-sm);
  transition: all var(--duration-1) var(--ease-standard);
}

.action-btn + .action-btn {
  margin-left: 12rpx;
}

.action-hover {
  background: var(--md-surface-container);
}

.action-icon {
  width: 30rpx;
  height: 30rpx;
  opacity: 0.6;
}

.action-btn text {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
  font-weight: 500;
}

.action-btn.danger text {
  color: var(--md-error);
}

.action-btn.danger .action-icon {
  opacity: 0.8;
}

.addr-safe-bottom {
  height: 60rpx;
}

/* ========== 空状态 ========== */
.md-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 140rpx 40rpx;
}

.md-empty-icon {
  width: 160rpx;
  height: 160rpx;
  border-radius: 50%;
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 28rpx;
}

.md-empty-icon image {
  width: 80rpx;
  height: 80rpx;
  opacity: 0.5;
}

.md-empty-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--md-on-surface);
}

.md-empty-desc {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
  margin-top: 10rpx;
}

/* ========== 添加按钮 ========== */
.add-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 28rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  display: flex;
  gap: 20rpx;
}

.add-btn {
  flex: 1;
  height: 96rpx;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 30rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  box-shadow: var(--shadow-brand);
  line-height: 96rpx;
}

.add-btn::after {
  border: none;
}

.add-btn:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}

.add-icon {
  width: 34rpx;
  height: 34rpx;
  filter: brightness(0) invert(1);
}

.location-btn {
  height: 96rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-full);
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  font-size: 28rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  flex-shrink: 0;
  line-height: 96rpx;
}

.location-btn::after {
  border: none;
}

.location-btn:active {
  filter: brightness(0.92);
}

.location-icon {
  width: 32rpx;
  height: 32rpx;
}
</style>
