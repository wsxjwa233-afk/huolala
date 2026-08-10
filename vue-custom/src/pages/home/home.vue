<template>
  <view class="home-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="货拉拉" :show-back="false" mode="transparent" text-color="light" :placeholder="false">
      <template #left>
        <view class="nav-city" @tap="onSelectCity">
          <image class="nav-city-icon" src="/static/icons/location.png" mode="widthFix"></image>
          <text class="nav-city-name">{{ city }}</text>
          <text class="nav-city-caret">▾</text>
        </view>
      </template>
      <template #right>
        <view class="nav-bell" @tap="goToMessages" hover-class="nav-bell-hover">
          <view class="nav-bell-btn">
            <image src="/static/icons/bell.png" mode="widthFix"></image>
            <view class="nav-bell-dot" v-if="hasUnread"></view>
          </view>
        </view>
      </template>
    </custom-navbar>

    <!-- 地图 Hero（真实 map 组件） -->
    <view class="map-hero">
      <map
        class="hero-map"
        :latitude="latitude"
        :longitude="longitude"
        :scale="mapScale"
        :markers="heroMarkers"
        show-location
        enable-poi
        @tap="onMapTap"
      ></map>
      <view class="map-pin">
        <view class="map-pin-bubble">{{ pinAddress || '当前位置' }}</view>
        <view class="map-pin-dot"></view>
      </view>
      <view class="map-tip-pill">
        <view class="map-tip-dot"></view>
        <text>同城货运 · 极速匹配</text>
      </view>
    </view>

    <!-- 内容区 -->
    <view class="home-content">
      <!-- 服务选择 -->
      <view class="services">
        <view
          v-for="svc in serviceList"
          :key="svc.id"
          class="svc"
          :class="{ 'is-on': currentService === svc.id }"
          @tap="onSelectService(svc.id)"
        >
          <view class="svc-ico-wrap" :class="{ 'is-on': currentService === svc.id }">
            <image class="svc-ico" :src="`/static/icons/service/${svc.id}${currentService === svc.id ? '-active' : ''}.png`" mode="widthFix" />
          </view>
          <text>{{ svc.name }}</text>
        </view>
      </view>

      <!-- 地址卡片 -->
      <view class="addr-card">
        <view class="addr-row" @tap="onSelectFromAddress" hover-class="addr-row-hover">
          <view class="addr-dot origin"><view class="addr-dot-core"></view></view>
          <view class="addr-text">
            <text :class="fromAddress ? 'addr-value' : 'addr-placeholder'">
              {{ currentService === 'porter' ? (fromAddress || '请输入服务地址') : (fromAddress || '请输入装货地址') }}
            </text>
            <text class="addr-sub">{{ fromSubText }}</text>
          </view>
        </view>

        <view v-if="currentService !== 'porter'" class="swap-btn" @tap="onSwapAddress" hover-class="swap-btn-hover">
          <image src="/static/icons/swap.png" mode="widthFix"></image>
        </view>

        <view v-if="currentService !== 'porter'" class="addr-row" @tap="onSelectToAddress" hover-class="addr-row-hover">
          <view class="addr-dot dest"><view class="addr-dot-core"></view></view>
          <view class="addr-text">
            <text :class="toAddress ? 'addr-value' : 'addr-placeholder'">{{ toAddress || '请输入卸货地址' }}</text>
            <text class="addr-sub">{{ toSubText }}</text>
          </view>
        </view>
      </view>

      <!-- 拉货场景 -->
      <view v-if="currentService === 'haul'" class="scene-panel">
        <view class="scene-head">
          <view class="md-tag md-tag--primary">运力匹配</view>
          <view class="scene-head-desc">选车型和起终点</view>
        </view>

        <view class="veh-pick" @tap="onSelectVehicle" hover-class="veh-pick-hover">
          <view class="vp-ico">
            <image class="vp-ico-img" :src="`/static/icons/vehicle/${selectedVehicle.icon}.png`" mode="widthFix"></image>
          </view>
          <view class="vp-body">
            <view class="vp-k">司机车型要求</view>
            <view class="vp-name">{{ selectedVehicle.name }}</view>
            <view class="vp-load">{{ selectedVehicle.desc }}</view>
          </view>
          <view class="vp-meta">
            <view class="vp-price"><text class="vp-rmb">¥</text>{{ selectedVehicle.startPrice }}</view>
            <view class="vp-change">更换车型</view>
          </view>
          <view class="vp-chevron">›</view>
        </view>

        <view class="opts">
          <view class="opt-chip" @tap="onSelectTime" hover-class="opt-chip-hover">
            <view class="opt-ico"><image src="/static/icons/clock.png" mode="widthFix"></image></view>
            <view class="opt-body">
              <view class="k">用车时间</view>
              <view class="v">{{ bookTime }}</view>
            </view>
            <view class="opt-caret">▾</view>
          </view>
        </view>
      </view>

      <!-- 搬家场景 -->
      <view v-if="currentService === 'move'" class="scene-panel">
        <view class="scene-head">
          <view class="md-tag md-tag--warning">搬家套餐</view>
          <view class="scene-head-desc">按出力方式选价 · 车型可选</view>
        </view>

        <view class="fixed-veh" @tap="onSelectVehicle" hover-class="veh-pick-hover">
          <view class="k">可选车型</view>
          <view class="v">
            <image class="fveh-ico" :src="`/static/icons/vehicle/${selectedVehicle.icon}.png`" mode="widthFix"></image>
            {{ selectedVehicle.name }}
            <view class="lock">点击更换</view>
          </view>
        </view>

        <view class="pkg-list">
          <view
            v-for="pkg in movePkgs"
            :key="pkg.id"
            class="pkg-card"
            :class="{ 'is-on': movePkg === pkg.id }"
            @tap="onSelectPkg(pkg.id)"
          >
            <view class="pkg-radio">
              <text v-if="movePkg === pkg.id">✓</text>
            </view>
            <view class="pkg-body">
              <view class="pkgName-row">
                <view class="pkg-name">{{ pkg.name }}</view>
                <view v-if="pkg.recommend" class="pkg-badge">推荐</view>
              </view>
              <view class="pkg-desc">{{ pkg.desc }}</view>
              <view class="pkg-price"><text class="vp-rmb">¥</text>{{ pkg.price }}<small>起</small></view>
            </view>
          </view>
        </view>

        <view class="opts" style="margin-top: 24rpx;">
          <view class="opt-chip" @tap="onSelectTime" hover-class="opt-chip-hover">
            <view class="opt-ico"><image src="/static/icons/clock.png" mode="widthFix"></image></view>
            <view class="opt-body">
              <view class="k">用车时间</view>
              <view class="v">{{ bookTime }}</view>
            </view>
            <view class="opt-caret">▾</view>
          </view>
        </view>
      </view>

      <!-- 搬运工场景 -->
      <view v-if="currentService === 'porter'" class="scene-panel">
        <view class="scene-head">
          <view class="md-tag md-tag--success">纯人工</view>
          <view class="scene-head-desc">不用车 · 点击选择服务场景</view>
        </view>

        <scroll-view class="task-scroll" scroll-x :show-scrollbar="false">
          <view class="task-grid">
            <view
              v-for="(task, index) in porterTasks"
              :key="task.id"
              :id="`task_item_${index}`"
              class="task-chip"
              :class="{ 'is-on': selectedPorterTask && selectedPorterTask.id === task.id }"
              @tap="onSelectPorterTask(task)"
            >
              <view class="t-check"><text v-if="selectedPorterTask && selectedPorterTask.id === task.id">✓</text></view>
              <view class="t-ico">{{ task.emoji }}</view>
              <view class="t-name">{{ task.name }}</view>
              <view class="t-desc">{{ task.desc }}</view>
              <view class="t-price">¥{{ task.price }} 起</view>
            </view>
          </view>
        </scroll-view>

        <view class="opts" style="margin-top: 24rpx;">
          <view class="opt-chip" @tap="onSelectTime" hover-class="opt-chip-hover">
            <view class="opt-ico"><image src="/static/icons/clock.png" mode="widthFix"></image></view>
            <view class="opt-body">
              <view class="k">预约时间</view>
              <view class="v">{{ bookTime }}</view>
            </view>
            <view class="opt-caret">▾</view>
          </view>
        </view>
      </view>

      <view class="home-bottom-space"></view>
    </view>

    <!-- 固定底部 CTA -->
    <view class="cta-bar">
      <view class="cta-hint" v-if="currentService === 'haul'">约 7.5 公里 · 超里程按车型计价</view>
      <view class="cta-hint" v-else-if="currentService === 'move'">套餐一口价 · 车型可选</view>
      <view class="cta-hint" v-else>纯人工按项计费 · 不用车</view>
      <view class="cta-main">
        <view class="cta-price">
          <view class="cta-price-label">{{ currentService === 'move' ? '套餐价' : '预估起步' }}</view>
          <view class="cta-price-val">
            <text class="vp-rmb">¥</text>{{ estimatePrice }}
            <text class="cta-price-unit">起</text>
          </view>
        </view>
        <button class="btn btn-primary cta-btn" @tap="onCallCar">{{ callBtnText }}</button>
      </view>
    </view>

    <!-- 车型选择弹窗 -->
    <view class="md-overlay" :class="{ 'is-open': showVehicleSheet }" @tap="onCloseVehicleSheet"></view>
    <view class="md-sheet" :class="{ 'is-open': showVehicleSheet }" @tap.stop>
      <view class="md-sheet-handle"></view>
      <view class="md-sheet-head">
        <text class="md-sheet-title">选择车型</text>
        <view class="md-icon-btn sheet-close" @tap="onCloseVehicleSheet">
          <image src="/static/icons/close.png" mode="widthFix"></image>
        </view>
      </view>
      <view class="sheet-sub">不同车型 · 计价与载重不同</view>
      <scroll-view class="veh-list" scroll-y>
        <view
          v-for="item in vehicleTypes"
          :key="item.id"
          class="veh-item"
          :class="{ 'is-on': selectedVehicle.id === item.id }"
          @tap="onSelectVehicleItem(item.id)"
        >
          <view class="veh-ico">
            <image class="veh-ico-img" :src="`/static/icons/vehicle/${item.icon}.png`" mode="widthFix"></image>
          </view>
          <view class="veh-info">
            <view class="name">{{ item.name }}</view>
            <view class="desc">{{ item.desc }}</view>
            <view class="price">起步价 ¥{{ item.startPrice }} / 5公里</view>
          </view>
          <view class="veh-radio" v-if="selectedVehicle.id === item.id"><text>✓</text></view>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script>
import map from '../../utils/map'
import price from '../../utils/price'
import toast from '../../utils/toast'
import { cloudCall, authCloudCall } from '../../utils/request'
import { setOrderData, getOrderData } from '../../utils/store/orderStore'
import { emit, EVENTS } from '../../utils/eventBus'

const PORTER_TASKS = [
  { id: 'install', name: '家具安装', desc: '床、柜、桌等安装', price: 100, emoji: '🔧' },
  { id: 'move_bed', name: '床垫搬运', desc: '搬运+摆放到位', price: 80, emoji: '🛏️' },
  { id: 'fridge', name: '冰箱挪动', desc: '冰箱位置调整', price: 60, emoji: '🧊' },
  { id: 'wardrobe', name: '衣柜拆装', desc: '衣柜拆卸组装', price: 150, emoji: '🗄️' },
  { id: 'sofa', name: '沙发搬运', desc: '沙发搬运摆放', price: 80, emoji: '🛋️' },
  { id: 'unpack', name: '开箱整理', desc: '包裹拆箱整理', price: 50, emoji: '📦' },
  { id: 'packing', name: '打包服务', desc: '物品分类打包', price: 80, emoji: '📋' },
  { id: 'clean', name: '带走垃圾', desc: '清理搬运现场', price: 30, emoji: '🧹' }
]

export default {
  data() {
    return {
      city: '北京',
      hasUnread: false,

      // 服务类型
      currentService: 'haul',
      serviceList: [
        { id: 'haul', name: '拉货' },
        { id: 'move', name: '搬家' },
        { id: 'porter', name: '搬运' }
      ],

      // 地址
      fromAddress: '',
      fromLocation: null,
      toAddress: '',
      toLocation: null,

      // 用车时间
      bookTime: '现在用车',

      // 车型
      vehicleTypes: [],
      selectedVehicle: null,

      // 搬家套餐
      movePkg: 'deluxe',
      movePkgs: [
        { id: 'deluxe', name: '全程搬', desc: '用户不出力 · 师傅全程搬运装卸', price: 388, recommend: true },
        { id: 'full', name: '协助搬', desc: '用户出力 · 师傅协助搬抬', price: 268 },
        { id: 'half', name: '仅用车', desc: '自己搬 · 只要微面运力', price: 168 }
      ],

      // 搬运任务
      porterTasks: PORTER_TASKS,
      selectedPorterTask: PORTER_TASKS[0],

      // 预估价格
      estimatePrice: 30,
      callBtnText: '立即叫车',

      // 弹窗
      showVehicleSheet: false,

      // 地址提示
      fromSubText: '装货地 · 点击搜索地址',
      toSubText: '卸货地 · 点击搜索地址',

      // 地图
      pinAddress: '',
      latitude: 39.908823,
      longitude: 116.397470,
      mapScale: 15,
      heroMarkers: []
    }
  },

  onLoad() {
    const app = getApp()
    if (!app.globalData.isLoggedIn) {
      uni.redirectTo({ url: '/pages/login/login' })
      return
    }

    const vehicleTypes = app.globalData.vehicleTypes
    this.vehicleTypes = vehicleTypes
    this.selectedVehicle = vehicleTypes[0]
    this.updatePrice()
  },

  onShow() {
    this.restoreOrderData()
    this.loadUnreadCount()
    this.loadCurrentLocation()
  },

  methods: {
    // ===== 未读数 =====
    async loadUnreadCount() {
      try {
        const result = await authCloudCall('message', { action: 'getUnreadCount' }, { showLoading: false, showError: false })
        const count = (result && result.unreadCount) || 0
        this.hasUnread = count > 0
        if (count > 0) {
          uni.setTabBarBadge({ index: 2, text: count > 99 ? '99+' : String(count) })
        } else {
          uni.removeTabBarBadge({ index: 2 })
        }
      } catch (e) {
        console.log('加载未读数失败:', e)
      }
    },

    // ===== 定位 =====
    async loadCurrentLocation() {
      try {
        const location = await map.getCurrentLocationWithAddress()
        const addressText = (location.formatted_addresses && location.formatted_addresses.recommend) || location.address || ''
        this.pinAddress = addressText
        this.latitude = location.lat
        this.longitude = location.lng
        this.heroMarkers = [{
          id: 1,
          latitude: location.lat,
          longitude: location.lng,
          width: 30,
          height: 36,
          iconPath: '/static/icons/location-marker.png',
          callout: {
            content: addressText || '当前位置',
            display: 'BYCLICK',
            padding: 8,
            borderRadius: 8,
            fontSize: 11
          }
        }]
      } catch (e) {
        console.log('首页定位失败，保留占位:', e)
      }
    },

    onMapTap() {
      this.loadCurrentLocation()
    },

    // ===== 订单数据恢复 =====
    restoreOrderData() {
      const orderData = getOrderData()
      if (!orderData) return
      // 仅当页面当前无地址时恢复（防止覆盖刚选的地址）
      if (!this.fromAddress && orderData.fromAddress) {
        this.fromAddress = orderData.fromAddress.name || ''
        this.fromLocation = orderData.fromAddress.lat ? { lat: orderData.fromAddress.lat, lng: orderData.fromAddress.lng } : null
      }
      if (!this.toAddress && orderData.toAddress) {
        this.toAddress = orderData.toAddress.name || ''
        this.toLocation = orderData.toAddress.lat ? { lat: orderData.toAddress.lat, lng: orderData.toAddress.lng } : null
      }
      if (orderData.selectedVehicle) {
        this.selectedVehicle = orderData.selectedVehicle
      }
      if (orderData.bookTime) {
        this.bookTime = orderData.bookTime
      }
    },

    // ===== 服务选择 =====
    onSelectService(service) {
      this.currentService = service
      this.callBtnText = service === 'move' ? '立即预约搬家' : service === 'porter' ? '立即预约搬运' : '立即叫车'
      this.bookTime = '现在用车'
      this.fromSubText = service === 'move' ? '搬出地址 · 点击搜索地址' : service === 'porter' ? '服务地址 · 点击搜索地址' : '装货地 · 点击搜索地址'
      this.toSubText = service === 'move' ? '搬入地址 · 点击搜索地址' : '卸货地 · 点击搜索地址'
      this.updatePrice()
    },

    // ===== 地址 =====
    onSelectFromAddress() {
      const url = this.fromLocation
        ? `/pages/mapPicker/mapPicker?type=from&lat=${this.fromLocation.lat}&lng=${this.fromLocation.lng}`
        : '/pages/mapPicker/mapPicker?type=from'
      uni.navigateTo({ url })
    },

    onSelectToAddress() {
      const url = this.toLocation
        ? `/pages/mapPicker/mapPicker?type=to&lat=${this.toLocation.lat}&lng=${this.toLocation.lng}`
        : '/pages/mapPicker/mapPicker?type=to'
      uni.navigateTo({ url })
    },

    // mapPicker 回调用（通过 getCurrentPages 调用）
    selectLocation(result) {
      const { lat, lng, address, name, type } = result
      const displayAddr = name || address

      if (type === 'from') {
        this.fromAddress = displayAddr
        this.fromLocation = { lat, lng }
        this.fromSubText = address
      } else {
        this.toAddress = displayAddr
        this.toLocation = { lat, lng }
        this.toSubText = address
      }

      const fromAddr = type === 'from' ? { name: displayAddr, lat, lng } : (this.fromAddress ? { name: this.fromAddress, lat: this.fromLocation && this.fromLocation.lat, lng: this.fromLocation && this.fromLocation.lng } : null)
      const toAddr = type === 'to' ? { name: displayAddr, lat, lng } : (this.toAddress ? { name: this.toAddress, lat: this.toLocation && this.toLocation.lat, lng: this.toLocation && this.toLocation.lng } : null)
      setOrderData({ fromAddress: fromAddr, toAddress: toAddr })
    },

    onSwapAddress() {
      const { fromAddress, fromLocation, toAddress, toLocation } = this
      this.fromAddress = toAddress
      this.fromLocation = toLocation
      this.toAddress = fromAddress
      this.toLocation = fromLocation
      setOrderData({
        fromAddress: toAddress ? { name: toAddress, ...(toLocation || {}) } : null,
        toAddress: fromAddress ? { name: fromAddress, ...(fromLocation || {}) } : null
      })
      toast.info('已交换地址')
    },

    // ===== 时间 =====
    onSelectTime() {
      const timeOptions = this.currentService === 'porter'
        ? ['现在上门', '今日 18:00', '明日 09:00', '后天 10:00']
        : ['现在用车', '今日 18:00', '明日 09:00', '后天 10:00']
      uni.showActionSheet({
        itemList: timeOptions,
        success: (res) => {
          this.bookTime = timeOptions[res.tapIndex]
        }
      })
    },

    // ===== 车型 =====
    onSelectVehicle() {
      this.showVehicleSheet = true
    },

    onCloseVehicleSheet() {
      this.showVehicleSheet = false
    },

    onSelectVehicleItem(id) {
      const vehicle = this.vehicleTypes.find((v) => v.id === id)
      if (vehicle) {
        this.selectedVehicle = vehicle
        this.showVehicleSheet = false
        this.updatePrice()
        toast.success('已选择 ' + vehicle.name)
      }
    },

    // ===== 搬家套餐 =====
    onSelectPkg(pkgId) {
      this.movePkg = pkgId
      this.updatePrice()
    },

    // ===== 搬运任务 =====
    onSelectPorterTask(task) {
      this.selectedPorterTask = task
      this.updatePrice()
    },

    // ===== 价格 =====
    updatePrice() {
      const { currentService, selectedVehicle, movePkg, selectedPorterTask } = this
      if (currentService === 'move') {
        const pkg = this.movePkgs.find((p) => p.id === movePkg)
        this.estimatePrice = pkg ? pkg.price : 268
        return
      }
      if (currentService === 'porter') {
        this.estimatePrice = selectedPorterTask ? selectedPorterTask.price : 50
        return
      }
      this.estimatePrice = selectedVehicle ? selectedVehicle.startPrice : 30
    },

    // ===== 立即叫车 =====
    async onCallCar() {
      const { currentService, fromAddress, toAddress, fromLocation, toLocation } = this

      if (!fromAddress) {
        toast.error('请填写服务地点')
        return
      }
      if (currentService !== 'porter' && !toAddress) {
        toast.error('请填写目的地点')
        return
      }

      uni.showLoading({ title: '计算距离中...' })
      const orderData = this.getOrderData()

      if (fromLocation && fromLocation.lat && toLocation && toLocation.lat) {
        try {
          const route = await map.calculateRoute(fromLocation, toLocation)
          orderData.distance = Math.round((route.distance / 1000) * 10) / 10
        } catch (e) {
          const d = map.calculateDistance(fromLocation.lat, fromLocation.lng, toLocation.lat, toLocation.lng)
          orderData.distance = Math.round((d / 1000) * 10) / 10
        }
      }

      if (orderData.distance > 0 && orderData.vehicle) {
        const pricingResult = price.calcPrice({
          service: orderData.serviceType,
          vehicle: orderData.vehicle,
          extras: orderData.extras || [],
          distance: orderData.distance
        })
        orderData.pricing = pricingResult
      }

      uni.hideLoading()
      setOrderData(orderData)
      uni.navigateTo({ url: '/pages/confirmOrder/confirmOrder' })
    },

    getOrderData() {
      const { currentService, fromAddress, fromLocation, toAddress, toLocation, bookTime, selectedVehicle, movePkg, selectedPorterTask } = this
      return {
        serviceType: currentService,
        fromAddress: {
          name: fromAddress,
          lat: fromLocation && fromLocation.lat,
          lng: fromLocation && fromLocation.lng
        },
        toAddress: currentService !== 'porter' ? {
          name: toAddress,
          lat: toLocation && toLocation.lat,
          lng: toLocation && toLocation.lng
        } : null,
        bookTime,
        vehicle: selectedVehicle,
        movePkg,
        porterTask: selectedPorterTask,
        extras: [],
        distance: 0,
        pricing: { start: 0, mile: 0, extra: 0, coupon: 0, total: 0 }
      }
    },

    // ===== 城市 =====
    onSelectCity() {
      const cityList = ['北京', '上海', '广州', '深圳']
      uni.showActionSheet({
        itemList: cityList,
        success: (res) => {
          this.city = cityList[res.tapIndex]
        }
      })
    },

    goToMessages() {
      uni.switchTab({ url: '/pages/messages/messages' })
    }
  }
}
</script>

<style lang="scss" scoped>
.home-page {
  min-height: 100vh;
  background: var(--md-surface);
  position: relative;
  overflow-x: hidden;
}

/* 导航栏元素 */
.nav-city {
  display: flex;
  align-items: center;
  gap: 8rpx;
  height: 72rpx;
  padding: 0 20rpx 0 8rpx;
}

.nav-city-icon {
  width: 32rpx;
  height: 32rpx;
  filter: brightness(0) invert(1);
  opacity: 0.95;
}

.nav-city-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #ffffff;
}

.nav-city-caret {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.85);
}

.nav-bell {
  padding: 8rpx;
}

.nav-bell-btn {
  position: relative;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  border: 1.5rpx solid rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-bell-btn image {
  width: 32rpx;
  height: 32rpx;
  filter: brightness(0) invert(1);
  opacity: 0.92;
}

.nav-bell-dot {
  position: absolute;
  top: 10rpx;
  right: 10rpx;
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #ef4444;
  border: 2rpx solid #ffffff;
}

.nav-bell-hover {
  opacity: 0.8;
}

/* ========== 地图 Hero ========== */
.map-hero {
  height: 320rpx;
  position: relative;
  z-index: 1;
  background: linear-gradient(165deg, #e8f0ff 0%, #d5e4ff 45%, #b9d3ff 100%);
  overflow: hidden;
}

.hero-map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.map-pin {
  position: absolute;
  left: 50%;
  top: 62%;
  transform: translate(-50%, -100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 3;
  pointer-events: none;
}

.map-pin-bubble {
  background: #1e3a8a;
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 600;
  padding: 10rpx 22rpx;
  border-radius: 9999rpx;
  white-space: nowrap;
  margin-bottom: 8rpx;
  box-shadow: 0 4rpx 16rpx rgba(17, 24, 39, 0.15);
  max-width: 420rpx;
  overflow: hidden;
  text-overflow: ellipsis;
}

.map-pin-dot {
  width: 28rpx;
  height: 28rpx;
  background: #3b82f6;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  box-shadow: 0 6rpx 20rpx rgba(26, 94, 203, 0.45);
  border: 4rpx solid #ffffff;
}

.map-tip-pill {
  position: absolute;
  left: 28rpx;
  bottom: 24rpx;
  display: flex;
  align-items: center;
  gap: 10rpx;
  height: 48rpx;
  padding: 0 22rpx;
  border-radius: 9999rpx;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(8px);
  z-index: 3;
}

.map-tip-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #3b82f6;
  box-shadow: 0 0 8rpx rgba(59, 130, 246, 0.6);
}

.map-tip-pill text {
  font-size: 22rpx;
  color: #4b5563;
  font-weight: 500;
}

/* ========== 内容区 ========== */
.home-content {
  position: relative;
  z-index: 5;
  background: var(--md-surface);
  padding: 28rpx 28rpx 0;
  margin-top: -40rpx;
  border-radius: 56rpx 56rpx 0 0;
  box-shadow: 0 -8rpx 32rpx rgba(26, 94, 203, 0.1);
  min-height: calc(100vh - 280rpx);
}

.home-bottom-space {
  height: 320rpx;
}

/* 服务选择 */
.services {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.svc {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 24rpx 12rpx;
  background: #ffffff;
  border-radius: 24rpx;
  border: 2rpx solid #e5e7eb;
  box-shadow: 0 2rpx 8rpx rgba(17, 24, 39, 0.06);
  font-size: 26rpx;
  font-weight: 600;
  color: #4b5563;
  transition: all 0.2s;
}

.svc.is-on {
  border-color: #3b82f6;
  color: #1d4ed8;
  box-shadow: 0 4rpx 16rpx rgba(59, 130, 246, 0.18);
}

.svc-ico-wrap {
  width: 80rpx;
  height: 80rpx;
  border-radius: 20rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.svc-ico-wrap.is-on {
  background: #eff6ff;
}

.svc-ico {
  width: 48rpx;
  height: 48rpx;
}

/* 地址卡片 */
.addr-card {
  background: #ffffff;
  border-radius: 32rpx;
  padding: 12rpx 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(17, 24, 39, 0.08);
  margin-bottom: 24rpx;
  position: relative;
}

.addr-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
}

.addr-row-hover {
  opacity: 0.7;
}

.addr-dot {
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.addr-dot.origin {
  background: #dbeafe;
}

.addr-dot.dest {
  background: #fef3c7;
}

.addr-dot-core {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #3b82f6;
}

.addr-dot.dest .addr-dot-core {
  background: #f59e0b;
}

.addr-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.addr-value {
  font-size: 30rpx;
  font-weight: 600;
  color: #1a1d24;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.addr-placeholder {
  font-size: 30rpx;
  color: #9ca3af;
}

.addr-sub {
  font-size: 22rpx;
  color: #9ca3af;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.swap-btn {
  position: absolute;
  right: 24rpx;
  top: 50%;
  transform: translateY(-50%);
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}

.swap-btn image {
  width: 30rpx;
  height: 30rpx;
}

.swap-btn-hover {
  background: #dbeafe;
}

/* 场景面板 */
.scene-panel {
  margin-bottom: 24rpx;
}

.scene-head {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 20rpx;
}

.scene-head-desc {
  font-size: 24rpx;
  color: #9ca3af;
}

.md-tag {
  padding: 6rpx 20rpx;
  border-radius: 9999rpx;
  font-size: 22rpx;
  font-weight: 600;
}

.md-tag--primary {
  background: #dbeafe;
  color: #1d4ed8;
}

.md-tag--warning {
  background: #fef3c7;
  color: #b45309;
}

.md-tag--success {
  background: #d1fae5;
  color: #047857;
}

/* 车型选择卡 */
.veh-pick {
  display: flex;
  align-items: center;
  gap: 24rpx;
  background: #ffffff;
  border-radius: 32rpx;
  padding: 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(17, 24, 39, 0.08);
  margin-bottom: 16rpx;
}

.veh-pick-hover {
  opacity: 0.85;
}

.vp-ico {
  width: 88rpx;
  height: 88rpx;
  border-radius: 20rpx;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.vp-ico-img {
  width: 52rpx;
  height: 52rpx;
}

.vp-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.vp-k {
  font-size: 22rpx;
  color: #9ca3af;
}

.vp-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #1a1d24;
}

.vp-load {
  font-size: 22rpx;
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vp-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6rpx;
  flex-shrink: 0;
}

.vp-price {
  font-size: 34rpx;
  font-weight: 800;
  color: #1d4ed8;
  font-family: var(--font-mono);
}

.vp-rmb {
  font-size: 24rpx;
  font-weight: 800;
}

.vp-change {
  font-size: 20rpx;
  color: #3b82f6;
}

.vp-chevron {
  color: #d1d5db;
  font-size: 36rpx;
  flex-shrink: 0;
}

/* 时间选择 */
.opts {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.opt-chip {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(17, 24, 39, 0.06);
}

.opt-chip-hover {
  opacity: 0.8;
}

.opt-ico {
  width: 48rpx;
  height: 48rpx;
  border-radius: 12rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.opt-ico image {
  width: 28rpx;
  height: 28rpx;
}

.opt-body {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.opt-body .k {
  font-size: 26rpx;
  color: #6b7280;
}

.opt-body .v {
  font-size: 28rpx;
  font-weight: 600;
  color: #1a1d24;
}

.opt-caret {
  color: #9ca3af;
  font-size: 24rpx;
}

/* 搬家套餐 */
.fixed-veh {
  display: flex;
  align-items: center;
  gap: 20rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 20rpx 24rpx;
  box-shadow: 0 2rpx 8rpx rgba(17, 24, 39, 0.06);
  margin-bottom: 16rpx;
}

.fixed-veh .k {
  font-size: 24rpx;
  color: #6b7280;
  flex-shrink: 0;
}

.fixed-veh .v {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #1a1d24;
}

.fveh-ico {
  width: 40rpx;
  height: 40rpx;
}

.fixed-veh .lock {
  margin-left: auto;
  font-size: 20rpx;
  color: #3b82f6;
  font-weight: 500;
}

.pkg-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.pkg-card {
  display: flex;
  align-items: flex-start;
  gap: 20rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 24rpx;
  border: 2rpx solid #e5e7eb;
  transition: all 0.2s;
}

.pkg-card.is-on {
  border-color: #3b82f6;
  background: #eff6ff;
}

.pkg-radio {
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

.pkg-card.is-on .pkg-radio {
  background: #3b82f6;
  border-color: #3b82f6;
}

.pkg-body {
  flex: 1;
}

.pkgName-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.pkg-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #1a1d24;
}

.pkg-badge {
  font-size: 20rpx;
  color: #b45309;
  background: #fef3c7;
  padding: 2rpx 12rpx;
  border-radius: 9999rpx;
}

.pkg-desc {
  font-size: 22rpx;
  color: #6b7280;
  margin: 6rpx 0 10rpx;
}

.pkg-price {
  font-size: 32rpx;
  font-weight: 800;
  color: #1d4ed8;
  font-family: var(--font-mono);
}

.pkg-price small {
  font-size: 20rpx;
  color: #9ca3af;
  font-weight: 400;
  margin-left: 6rpx;
}

/* 搬运任务 */
.task-scroll {
  height: 300rpx;
  overflow-x: auto;
  padding: 4rpx 0;
  white-space: nowrap;
}

.task-grid {
  display: flex;
  gap: 16rpx;
  min-width: max-content;
  width: max-content;
}

.task-chip {
  position: relative;
  flex-shrink: 0;
  width: calc(50vw - 42rpx);
  min-height: 96rpx;
  padding: 22rpx 20rpx;
  background: #ffffff;
  border: 2rpx solid #e5e7eb;
  border-radius: 32rpx;
  box-shadow: 0 2rpx 8rpx rgba(17, 24, 39, 0.06);
  display: flex;
  flex-direction: column;
  justify-content: center;
  transition: all 0.2s;
}

.task-chip.is-on {
  border-color: #3b82f6;
  background: #eff6ff;
}

.t-check {
  position: absolute;
  top: 20rpx;
  right: 20rpx;
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  border: 2rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20rpx;
  color: #ffffff;
  opacity: 0;
}

.task-chip.is-on .t-check {
  opacity: 1;
  background: #3b82f6;
  border-color: #3b82f6;
}

.t-ico {
  font-size: 40rpx;
  margin-bottom: 8rpx;
}

.t-name {
  font-size: 28rpx;
  font-weight: 700;
  color: #1a1d24;
}

.t-desc {
  font-size: 20rpx;
  color: #6b7280;
  margin: 4rpx 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.t-price {
  font-size: 24rpx;
  font-weight: 700;
  color: #1d4ed8;
  font-family: var(--font-mono);
}

/* ========== 底部 CTA ========== */
.cta-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: #ffffff;
  padding: 12rpx 32rpx 24rpx;
  box-shadow: 0 -4rpx 24rpx rgba(17, 24, 39, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.cta-main {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.cta-hint {
  text-align: center;
  font-size: 22rpx;
  color: #6b7280;
}

.cta-price {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.cta-price-label {
  font-size: 22rpx;
  color: #6b7280;
}

.cta-price-val {
  font-size: 44rpx;
  font-weight: 800;
  color: #1d4ed8;
  font-family: var(--font-mono);
  line-height: 1.1;
}

.cta-price-unit {
  font-size: 24rpx;
  font-weight: 500;
  color: #6b7280;
  margin-left: 4rpx;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
}

.btn::after {
  border: none;
}

.btn-primary {
  background: linear-gradient(135deg, #1a5ecb 0%, #2563eb 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
  box-shadow: 0 8rpx 24rpx rgba(37, 99, 235, 0.3);
}

.cta-btn {
  flex: 1;
  height: 100rpx;
  border-radius: 9999rpx;
}

/* ========== 车型弹窗 ========== */
.md-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 100;
  opacity: 0;
  visibility: hidden;
  transition: all 0.3s;
}

.md-overlay.is-open {
  opacity: 1;
  visibility: visible;
}

.md-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 101;
  background: #ffffff;
  border-radius: 56rpx 56rpx 0 0;
  padding: 0 32rpx calc(32rpx + env(safe-area-inset-bottom));
  max-height: 78vh;
  display: flex;
  flex-direction: column;
  transform: translateY(100%);
  transition: transform 0.3s cubic-bezier(0.2, 0, 0, 1);
}

.md-sheet.is-open {
  transform: translateY(0);
}

.md-sheet-handle {
  width: 64rpx;
  height: 8rpx;
  border-radius: 9999rpx;
  background: #e5e7eb;
  margin: 16rpx auto;
  flex-shrink: 0;
}

.md-sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.md-sheet-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #1a1d24;
}

.md-icon-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.md-icon-btn image {
  width: 36rpx;
  height: 36rpx;
  opacity: 0.6;
}

.sheet-sub {
  font-size: 24rpx;
  color: #6b7280;
  margin: -8rpx 0 20rpx;
}

.veh-list {
  flex: 1;
  overflow-y: auto;
}

.veh-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  border: 2rpx solid transparent;
  margin-bottom: 12rpx;
  transition: all 0.2s;
}

.veh-item.is-on {
  background: #eff6ff;
  border-color: #3b82f6;
}

.veh-ico {
  width: 88rpx;
  height: 88rpx;
  border-radius: 16rpx;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.veh-item.is-on .veh-ico {
  background: #ffffff;
  box-shadow: 0 4rpx 16rpx rgba(17, 24, 39, 0.08);
}

.veh-ico-img {
  width: 52rpx;
  height: 52rpx;
}

.veh-info {
  flex: 1;
  min-width: 0;
}

.veh-info .name {
  font-size: 30rpx;
  font-weight: 700;
  color: #1a1d24;
}

.veh-info .desc {
  font-size: 22rpx;
  color: #6b7280;
  margin: 4rpx 0;
}

.veh-info .price {
  font-size: 24rpx;
  color: #1d4ed8;
  font-weight: 600;
  font-family: var(--font-mono);
}

.veh-radio {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  background: #3b82f6;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  flex-shrink: 0;
}
</style>
