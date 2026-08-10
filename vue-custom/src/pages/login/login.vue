<template>
  <view class="login-page">
    <!-- 品牌 Hero -->
    <view class="login-hero">
      <view class="hero-ring ring-1"></view>
      <view class="hero-ring ring-2"></view>
      <view class="hero-grid"></view>
      <view class="hero-content">
        <view class="brand-mark">
          <text>货</text>
        </view>
        <view class="login-title">欢迎使用货拉拉</view>
        <view class="login-sub">同城货运 · 让搬家拉货更简单</view>
      </view>
    </view>

    <!-- 表单卡片 -->
    <view class="login-card">
      <!-- 手机号 -->
      <view class="field">
        <view class="field-label">手机号</view>
        <view class="md-input" :class="{ 'md-input--error': phoneError, 'is-focus': phoneFocus }">
          <text class="phone-prefix">+86</text>
          <input
            type="number"
            maxlength="11"
            placeholder="请输入手机号"
            placeholder-class="input-placeholder"
            :value="phone"
            @input="onPhoneInput"
            @focus="onPhoneFocus"
            @blur="onPhoneBlur"
          />
        </view>
        <text class="field-msg" :class="{ 'is-show': phoneError }">{{ phoneError }}</text>
      </view>

      <!-- 验证码 -->
      <view class="field">
        <view class="field-label">验证码</view>
        <view class="md-input" :class="{ 'md-input--error': smsError, 'is-focus': smsFocus }">
          <input
            type="number"
            maxlength="6"
            placeholder="请输入验证码"
            placeholder-class="input-placeholder"
            :value="smsCode"
            @input="onSmsInput"
            @focus="onSmsFocus"
            @blur="onSmsBlur"
          />
          <button class="code-btn" :disabled="codeCountdown > 0" @tap="onSendCode">
            {{ codeCountdown > 0 ? codeCountdown + 's 后重发' : '获取验证码' }}
          </button>
        </view>
        <text class="field-msg" :class="{ 'is-show': smsError }">{{ smsError }}</text>
        <view class="field-tip">演示环境验证码：任意 4 位以上数字即可</view>
      </view>

      <!-- 用户协议 -->
      <view class="agree" @tap="onAgreeChange">
        <view class="agree-box" :class="{ 'is-on': agreed }">
          <text v-if="agreed">✓</text>
        </view>
        <view class="agree-text">
          我已阅读并同意
          <text class="agree-link">《用户服务协议》</text>
          和
          <text class="agree-link">《隐私政策》</text>
        </view>
      </view>

      <!-- 登录按钮 -->
      <button
        class="md-btn md-btn--filled md-btn--block login-btn"
        :class="{ 'md-btn--disabled': !canLogin }"
        :disabled="!canLogin"
        @tap="onLogin"
      >
        登录 / 注册
      </button>

      <view class="login-tip">未注册手机号验证后将自动创建账号</view>
    </view>

    <!-- 底部角色切换 -->
    <view class="login-footer">
      <view class="switch-role" @tap="goDriverLogin">
        <text class="switch-text">我是司机师傅</text>
        <text class="switch-link">切换到司机端 →</text>
      </view>
      <view class="footer-meta">
        <text>© 2026 货拉拉演示项目</text>
      </view>
    </view>
  </view>
</template>

<script>
import { cloudCall } from '../../utils/request'

export default {
  data() {
    return {
      phone: '',
      smsCode: '',
      phoneError: '',
      smsError: '',
      phoneFocus: false,
      smsFocus: false,
      codeCountdown: 0,
      codeSent: false,
      agreed: false,
      canLogin: false
    }
  },
  onLoad() {
    const app = getApp()
    if (app.globalData.isLoggedIn) {
      uni.switchTab({ url: '/pages/home/home' })
    }
  },
  methods: {
    onPhoneInput(e) {
      const phone = e.detail.value
      this.phone = phone
      if (/^1\d{10}$/.test(phone)) {
        this.phoneError = ''
      }
      this.updateCanLogin()
    },
    onPhoneFocus() { this.phoneFocus = true },
    onPhoneBlur() { this.phoneFocus = false },
    onSmsInput(e) {
      const smsCode = e.detail.value
      this.smsCode = smsCode
      if (smsCode.length >= 4) {
        this.smsError = ''
      }
      this.updateCanLogin()
    },
    onSmsFocus() { this.smsFocus = true },
    onSmsBlur() { this.smsFocus = false },

    // 协议勾选（兼容 tap）
    onAgreeChange() {
      this.agreed = !this.agreed
      this.updateCanLogin()
    },

    updateCanLogin() {
      this.canLogin = /^1\d{10}$/.test(this.phone) && this.agreed
    },

    // 演示模式：直接发送成功（无短信服务）
    onSendCode() {
      const { phone, codeCountdown } = this
      if (codeCountdown > 0) return
      if (!/^1\d{10}$/.test(phone)) {
        this.phoneError = '请输入正确的11位手机号'
        return
      }

      this.codeSent = true
      this.codeCountdown = 60
      this.updateCanLogin()
      uni.showToast({ title: '验证码已发送（演示模式）', icon: 'none' })

      this._smsTimer = setInterval(() => {
        this.codeCountdown -= 1
        if (this.codeCountdown <= 0) {
          clearInterval(this._smsTimer)
        }
      }, 1000)
    },

    async onLogin() {
      const { phone, smsCode, agreed } = this
      if (!agreed) {
        uni.showToast({ title: '请先同意用户协议', icon: 'none' })
        return
      }
      if (!/^1\d{10}$/.test(phone)) {
        uni.showToast({ title: '请输入11位手机号', icon: 'none' })
        return
      }

      uni.showLoading({ title: '登录中...' })
      try {
        const result = await cloudCall('login', {
          action: 'login',
          data: {
            phone,
            code: smsCode,
            nickname: '用户' + (phone ? phone.slice(-4) : '8888')
          }
        })

        const app = getApp()
        app.globalData.openid = result.user.openid
        app.globalData.userInfo = result.user
        app.globalData.isLoggedIn = true
        uni.setStorageSync('openid', result.user.openid)
        uni.setStorageSync('userInfo', result.user)

        uni.hideLoading()
        uni.showToast({ title: result.isNewUser ? '注册成功' : '登录成功', icon: 'success' })
        setTimeout(() => {
          uni.switchTab({ url: '/pages/home/home' })
        }, 600)
      } catch (err) {
        uni.hideLoading()
        uni.showToast({ title: '登录失败：' + (err.message || '网络错误'), icon: 'none' })
      }
    },

    goDriverLogin() {
      uni.showModal({
        title: '切换端口',
        content: '司机端为独立小程序，请打开 driver 项目（或 vue-driver）',
        showCancel: false,
        confirmText: '知道了'
      })
    }
  },
  onUnload() {
    if (this._smsTimer) clearInterval(this._smsTimer)
  }
}
</script>

<style lang="scss" scoped>
.login-page {
  min-height: 100vh;
  background: var(--md-surface);
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

/* ========== Hero ========== */
.login-hero {
  position: relative;
  background: linear-gradient(160deg, #1A5ECB 0%, #3B82F6 55%, #60A5FA 100%);
  padding: 120rpx 48rpx 100rpx;
  overflow: hidden;
  flex-shrink: 0;
}

.hero-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.06) 1.5rpx, transparent 1.5rpx),
    linear-gradient(90deg, rgba(255, 255, 255, 0.06) 1.5rpx, transparent 1.5rpx);
  background-size: 56rpx 56rpx;
}

.hero-ring {
  position: absolute;
  border-radius: 50%;
  border: 2rpx solid rgba(255, 255, 255, 0.16);
}

.ring-1 {
  width: 360rpx;
  height: 360rpx;
  right: -120rpx;
  top: -140rpx;
}

.ring-2 {
  width: 240rpx;
  height: 240rpx;
  left: -80rpx;
  bottom: -110rpx;
}

.hero-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.brand-mark {
  width: 120rpx;
  height: 120rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.18);
  border: 2rpx solid rgba(255, 255, 255, 0.32);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 56rpx;
  font-weight: 800;
  color: #ffffff;
  margin-bottom: 28rpx;
  backdrop-filter: blur(8px);
}

.login-title {
  font-size: 44rpx;
  font-weight: 800;
  color: #ffffff;
  margin-bottom: 12rpx;
}

.login-sub {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.85);
}

/* ========== 表单卡 ========== */
.login-card {
  margin: -48rpx 28rpx 0;
  background: #ffffff;
  border-radius: 32rpx;
  padding: 40rpx 32rpx;
  box-shadow: 0 12rpx 40rpx rgba(17, 24, 39, 0.1);
  position: relative;
  z-index: 2;
  flex-shrink: 0;
}

.field {
  margin-bottom: 28rpx;
}

.field-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #6b7280;
  margin-bottom: 12rpx;
}

.md-input {
  display: flex;
  align-items: center;
  height: 96rpx;
  padding: 0 24rpx;
  border-radius: 24rpx;
  background: #f9fafb;
  border: 2rpx solid #e5e7eb;
  transition: border-color 0.2s ease;
}

.md-input.is-focus {
  border-color: #3b82f6;
}

.md-input--error {
  border-color: #dc2626;
}

.phone-prefix {
  font-size: 30rpx;
  color: #6b7280;
  margin-right: 16rpx;
  font-weight: 600;
}

.md-input input {
  flex: 1;
  font-size: 30rpx;
  color: #1a1d24;
}

.input-placeholder {
  color: #9ca3af;
  font-size: 30rpx;
}

.code-btn {
  height: 64rpx;
  line-height: 64rpx;
  padding: 0 24rpx;
  border-radius: 32rpx;
  background: #eff6ff;
  color: #3b82f6;
  font-size: 24rpx;
  font-weight: 600;
  border: none;
  margin: 0;
}

.code-btn::after {
  border: none;
}

.code-btn[disabled] {
  background: #f3f4f6;
  color: #9ca3af;
}

.field-msg {
  display: block;
  font-size: 22rpx;
  color: #dc2626;
  margin-top: 8rpx;
  min-height: 30rpx;
  visibility: hidden;
}

.field-msg.is-show {
  visibility: visible;
}

.field-tip {
  font-size: 22rpx;
  color: #9ca3af;
  margin-top: 8rpx;
}

/* 协议 */
.agree {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: 8rpx 0 28rpx;
}

.agree-box {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 2rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  color: #ffffff;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.agree-box.is-on {
  background: #3b82f6;
  border-color: #3b82f6;
}

.agree-text {
  font-size: 24rpx;
  color: #6b7280;
  line-height: 1.6;
  flex: 1;
}

.agree-link {
  color: #3b82f6;
}

/* 按钮 */
.md-btn {
  height: 96rpx;
  border-radius: 9999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 700;
  border: none;
}

.md-btn::after {
  border: none;
}

.md-btn--filled {
  background: linear-gradient(135deg, #1A5ECB 0%, #3B82F6 100%);
  color: #ffffff;
  box-shadow: 0 8rpx 24rpx rgba(59, 130, 246, 0.3);
}

.md-btn--block {
  width: 100%;
}

.md-btn--disabled {
  opacity: 0.45;
  box-shadow: none;
}

.login-tip {
  text-align: center;
  font-size: 22rpx;
  color: #9ca3af;
  margin-top: 24rpx;
}

/* ========== 底部 ========== */
.login-footer {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 40rpx 0 32rpx;
}

.switch-role {
  text-align: center;
  padding: 24rpx;
}

.switch-text {
  font-size: 24rpx;
  color: #6b7280;
}

.switch-link {
  font-size: 26rpx;
  color: #3b82f6;
  font-weight: 600;
  margin-left: 8rpx;
}

.footer-meta {
  text-align: center;
  font-size: 20rpx;
  color: #9ca3af;
}
</style>
