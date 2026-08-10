<script>
export default {
  onLaunch() {
    // 初始化全局状态
    this.globalData.openid = uni.getStorageSync('openid') || null
    this.globalData.isLoggedIn = !!this.globalData.openid
    const userInfo = uni.getStorageSync('userInfo')
    if (userInfo) {
      this.globalData.userInfo = userInfo
    }

    // 初始化云开发（微信小程序端）
    // #ifdef MP-WEIXIN
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true
      })
    }
    // #endif
  },
  globalData: {
    // 云环境 ID（与原生版一致）
    env: 'cloud1-d7gd75mqs954fdf5b',

    // 用户信息
    userInfo: null,
    openid: null,
    isLoggedIn: false,

    // 订单状态（用于页面间传递）
    currentOrder: null,
    pendingOrderData: null,

    // 车辆类型配置（与云端 system_config 保持一致：7 种车型）
    vehicleTypes: [
      { id: 'two_wheels', name: '两轮车', desc: '文件、小件、加急配送', startPrice: 15, perKm: 2, icon: 'bicycle' },
      { id: 'small_van', name: '小型面包车', desc: '家电、日用品', startPrice: 30, perKm: 3, icon: 'small-van' },
      { id: 'medium_van', name: '中型面包车', desc: '少量行李', startPrice: 56, perKm: 4, icon: 'van' },
      { id: 'small_truck', name: '小型厢货', desc: '整屋搬家', startPrice: 65, perKm: 5, icon: 'truck' },
      { id: 'medium_truck', name: '中型厢货', desc: '公司搬迁', startPrice: 128, perKm: 6, icon: 'mid-truck' },
      { id: 'flat_truck', name: '平板货车', desc: '设备机械', startPrice: 168, perKm: 7, icon: 'flat-truck' },
      { id: 'large_truck', name: '大货车(6.8米)', desc: '大批量货物', startPrice: 268, perKm: 8, icon: 'large-truck' }
    ],

    // 搬家套餐（与 system_config 一致）
    movePackages: [
      { id: 'half', name: '半车套餐', price: 168, desc: '适用于单间公寓、小量行李' },
      { id: 'full', name: '整车套餐', price: 268, desc: '适用于一室一厅、日常搬家' },
      { id: 'deluxe', name: '豪华套餐', price: 388, desc: '适用于两室一厅、全屋搬迁' }
    ],

    // 订单状态配置
    orderStatus: null
  }
}
</script>

<style lang="scss">
/* 全局样式（对应原 app.wxss 主题变量） */
page {
  --md-surface: #F9FAFB;
  --md-surface-container-lowest: #FFFFFF;
  --md-surface-container-low: #F1F5F9;
  --md-surface-container: #E8EEF6;
  --md-surface-container-high: #E2E9F2;
  --md-surface-container-highest: #DCE4EF;
  --md-primary: #3B82F6;
  --md-on-primary: #FFFFFF;
  --md-primary-container: #CFE5FF;
  --md-on-primary-container: #001D32;
  --md-on-surface: #1A1D24;
  --md-on-surface-variant: #6B7280;
  --md-outline: #9CA3AF;
  --md-outline-variant: #D1D5DB;
  --md-error: #DC2626;
  --md-error-container: #FEE2E2;
  --md-on-error-container: #7F1D1D;
  --md-warning: #D97706;
  --md-warning-container: #FEF3C7;
  --md-on-warning-container: #78350F;
  --md-info: #0369A1;
  --md-info-container: #E0F2FE;
  --md-on-info-container: #0C4A6E;
  --md-success: #059669;
  --md-success-container: #D1FAE5;
  --md-on-success-container: #064E3B;
  --md-origin: #3B82F6;
  --md-origin-container: #DBEAFE;
  --md-dest: #F59E0B;
  --md-dest-container: #FEF3C7;

  --radius-xs: 8rpx;
  --radius-sm: 16rpx;
  --radius-md: 24rpx;
  --radius-lg: 32rpx;
  --radius-xl: 56rpx;
  --radius-full: 9999rpx;

  --shadow-1: 0 2rpx 8rpx rgba(17, 24, 39, 0.06);
  --shadow-2: 0 4rpx 16rpx rgba(17, 24, 39, 0.08);
  --shadow-3: 0 8rpx 24rpx rgba(17, 24, 39, 0.1);
  --shadow-4: 0 12rpx 40rpx rgba(17, 24, 39, 0.14);

  --duration-1: 0.12s;
  --duration-2: 0.2s;
  --duration-3: 0.3s;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-emphasized: cubic-bezier(0.2, 0, 0, 1);

  --font-mono: ui-monospace, "SF Mono", Menlo, monospace;

  background-color: var(--md-surface);
  font-size: 28rpx;
  color: var(--md-on-surface);
}
</style>
