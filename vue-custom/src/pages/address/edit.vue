<template>
  <!-- pages/address/edit.vue — MD3 地址编辑 -->
  <view class="edit-page">
    <!-- 自定义导航栏 -->
    <custom-navbar :title="type === 'edit' ? '编辑地址' : '新增地址'" show-back mode="solid"></custom-navbar>

    <view class="form">
      <!-- 联系人 -->
      <view class="form-item">
        <view class="form-label">联系人</view>
        <view class="md-input">
          <image class="form-ico" src="/static/icons/user.png" mode="aspectFit"></image>
          <input
            class="form-input"
            placeholder="请输入联系人姓名"
            placeholder-class="form-placeholder"
            :value="name"
            @input="onNameInput"
            maxlength="20"
          />
        </view>
      </view>

      <!-- 手机号 -->
      <view class="form-item">
        <view class="form-label">手机号</view>
        <view class="md-input">
          <image class="form-ico" src="/static/icons/phone-blue.png" mode="aspectFit"></image>
          <input
            class="form-input"
            type="number"
            placeholder="请输入手机号"
            placeholder-class="form-placeholder"
            :value="phone"
            @input="onPhoneInput"
            maxlength="11"
          />
        </view>
      </view>

      <!-- 地址 -->
      <view class="form-item">
        <view class="form-label">详细地址</view>
        <view class="md-input">
          <image class="form-ico" src="/static/icons/location.png" mode="aspectFit"></image>
          <input
            class="form-input"
            placeholder="请输入详细地址"
            placeholder-class="form-placeholder"
            :value="address"
            @input="onAddressInput"
          />
          <view class="location-btn" @tap="onChooseLocation">
            <image src="/static/icons/location.png" mode="aspectFit"></image>
          </view>
        </view>
      </view>

      <!-- 地址标签 -->
      <view class="form-item">
        <view class="form-label">地址标签</view>
        <view class="tag-list">
          <view
            class="md-chip md-chip--filter"
            :class="{ 'is-on': tag === 'home' }"
            @tap="onSelectTag('home')"
          >
            <text>🏠 家</text>
          </view>
          <view
            class="md-chip md-chip--filter"
            :class="{ 'is-on': tag === 'company' }"
            @tap="onSelectTag('company')"
          >
            <text>🏢 公司</text>
          </view>
          <view
            class="md-chip md-chip--filter"
            :class="{ 'is-on': tag === 'school' }"
            @tap="onSelectTag('school')"
          >
            <text>🎓 学校</text>
          </view>
          <view
            class="md-chip md-chip--filter"
            :class="{ 'is-on': tag === 'other' }"
            @tap="onSelectTag('other')"
          >
            <text>📌 其他</text>
          </view>
        </view>
      </view>

      <!-- 默认地址开关 -->
      <view class="form-item default-row">
        <view class="default-info">
          <view class="form-label">设为默认地址</view>
          <text class="default-desc">下单时默认使用该地址</text>
        </view>
        <view class="md-switch" :class="{ 'is-on': isDefault }" @tap="onToggleDefault"></view>
      </view>

      <view class="edit-safe-bottom"></view>
    </view>

    <!-- 保存按钮 -->
    <view class="save-bar">
      <button class="save-btn" @tap="onSave">保存地址</button>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      id: '',
      type: 'add',
      name: '',
      phone: '',
      address: '',
      tag: '',
      lat: '',
      lng: '',
      isDefault: false
    }
  },

  onLoad(options) {
    const { type, id, lat, lng, name, address } = options || {}

    this.type = type || 'add'

    if (type === 'edit' && id) {
      this.id = id
      this.loadAddress(id)
    }

    if (lat && lng) {
      this.lat = lat
      this.lng = lng
      this.address = decodeURIComponent(address || '')
      this.name = decodeURIComponent(name || '')
    }
  },

  methods: {
    loadAddress(id) {
      const addresses = uni.getStorageSync('addresses') || []
      const address = addresses.find((item) => item.id === id)
      if (address) {
        this.id = address.id
        this.type = 'edit'
        this.name = address.name || ''
        this.phone = address.phone || ''
        this.address = address.address || ''
        this.tag = address.tag || ''
        this.lat = address.lat || ''
        this.lng = address.lng || ''
        this.isDefault = !!address.isDefault
      }
    },

    // 名称输入
    onNameInput(e) {
      this.name = e.detail.value
    },

    // 电话输入
    onPhoneInput(e) {
      this.phone = e.detail.value
    },

    // 地址输入
    onAddressInput(e) {
      this.address = e.detail.value
    },

    // 选择标签
    onSelectTag(tag) {
      this.tag = this.tag === tag ? '' : tag
    },

    // 切换默认地址
    onToggleDefault() {
      this.isDefault = !this.isDefault
    },

    // 选择地图位置
    onChooseLocation() {
      uni.chooseLocation({
        success: (res) => {
          this.lat = res.latitude
          this.lng = res.longitude
          this.address = res.address || res.name
        },
        fail: (err) => {
          if (err.errMsg !== 'chooseLocation:fail cancel') {
            uni.showToast({ title: '请允许位置权限', icon: 'none' })
          }
        }
      })
    },

    // 保存
    onSave() {
      const { name, phone, address, tag, lat, lng } = this

      if (!name.trim()) {
        uni.showToast({ title: '请输入联系人姓名', icon: 'none' })
        return
      }

      if (!phone.trim() || !/^1\d{10}$/.test(phone)) {
        uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
        return
      }

      if (!address.trim()) {
        uni.showToast({ title: '请输入详细地址', icon: 'none' })
        return
      }

      const addresses = uni.getStorageSync('addresses') || []

      if (this.id) {
        // 更新（保留已有 isDefault，避免编辑时被清空）
        const index = addresses.findIndex((item) => item.id === this.id)
        if (index !== -1) {
          if (this.isDefault) {
            addresses.forEach((item) => {
              item.isDefault = false
            })
          }
          addresses[index] = {
            id: this.id,
            name,
            phone,
            address,
            tag,
            lat,
            lng,
            isDefault: this.isDefault
          }
        }
      } else {
        // 新增
        const id = 'addr_' + Date.now()
        const newAddress = { id, name, phone, address, tag, lat, lng }

        // 如果设置为默认，先取消其他默认
        if (this.isDefault) {
          addresses.forEach((item) => {
            item.isDefault = false
          })
        }
        newAddress.isDefault = addresses.length === 0

        addresses.push(newAddress)
      }

      uni.setStorageSync('addresses', addresses)
      uni.showToast({ title: '保存成功', icon: 'success' })

      setTimeout(() => {
        uni.navigateBack()
      }, 1000)
    }
  }
}
</script>

<style lang="scss" scoped>
.edit-page {
  min-height: 100vh;
  background: var(--md-surface);
  padding-bottom: 160rpx;
}

/* ========== 表单 ========== */
.form {
  padding: 32rpx 28rpx 0;
}

.form-item {
  margin-bottom: 36rpx;
}

.form-label {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--md-on-surface-variant);
  margin-bottom: 14rpx;
  letter-spacing: 0.02em;
}

.md-input {
  display: flex;
  align-items: center;
  gap: 16rpx;
  height: 96rpx;
  padding: 0 24rpx;
  border-radius: var(--radius-md);
  background: var(--md-surface-container-low);
  border: 2rpx solid var(--md-outline-variant);
  transition: border-color 0.2s ease;
}

.form-ico {
  width: 40rpx;
  height: 40rpx;
  opacity: 0.55;
  flex-shrink: 0;
}

.form-input {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  color: var(--md-on-surface);
}

.form-placeholder {
  color: var(--md-on-surface-variant);
  opacity: 0.6;
}

/* 地图选点按钮 */
.location-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: var(--md-primary-container);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.location-btn image {
  width: 34rpx;
  height: 34rpx;
}

/* ========== 标签选择 ========== */
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.md-chip--filter {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 72rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-low);
  color: var(--md-on-surface-variant);
  font-size: 27rpx;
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

/* ========== 默认地址开关 ========== */
.default-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  padding: 28rpx;
  box-shadow: var(--shadow-1);
}

.default-info .form-label {
  margin-bottom: 6rpx;
}

.default-desc {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
}

.md-switch {
  width: 96rpx;
  height: 56rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-high);
  position: relative;
  flex-shrink: 0;
  transition: all var(--duration-2) var(--ease-emphasized);
}

.md-switch::after {
  content: '';
  position: absolute;
  top: 6rpx;
  left: 6rpx;
  width: 44rpx;
  height: 44rpx;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: var(--shadow-2);
  transition: all var(--duration-2) var(--ease-emphasized);
}

.md-switch.is-on {
  background: var(--md-primary);
}

.md-switch.is-on::after {
  left: 46rpx;
}

.edit-safe-bottom {
  height: 40rpx;
}

/* ========== 保存按钮 ========== */
.save-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--md-surface-container-lowest);
  padding: 24rpx 32rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
}

.save-btn {
  width: 100%;
  height: 96rpx;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 31rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-brand);
  letter-spacing: 0.04em;
  line-height: 96rpx;
}

.save-btn::after {
  border: none;
}

.save-btn:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}
</style>
