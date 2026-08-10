<template>
  <view class="confirm-page">
    <!-- 自定义导航栏 -->
    <custom-navbar title="确认订单" show-back mode="solid"></custom-navbar>

    <scroll-view scroll-y class="confirm-scroll" style="height: 100vh;">
      <!-- 路线摘要卡 -->
      <view class="route-card">
        <view class="route-map">
          <view class="route-grid"></view>
          <view class="route-svg">
            <view class="route-stop start">
              <view class="stop-dot"></view>
              <view class="stop-label">{{ fromAddress.name || '装货地' }}</view>
            </view>
            <view class="route-dash"></view>
            <view class="route-stop end" v-if="serviceType !== 'porter'">
              <view class="stop-dot"></view>
              <view class="stop-label">{{ toAddress && toAddress.name ? toAddress.name : '卸货地' }}</view>
            </view>
          </view>
          <view class="route-badge" v-if="distance > 0">全程约 {{ distance }} 公里</view>
        </view>
        <view class="route-meta">
          <view class="route-meta-item">
            <view class="rm-ico">
              <image src="/static/icons/clock.png" mode="widthFix"></image>
            </view>
            <view class="rm-body">
              <text class="rm-k">用车时间</text>
              <text class="rm-v">{{ bookTime }}</text>
            </view>
          </view>
          <view class="route-meta-item">
            <view class="rm-ico">
              <image src="/static/icons/car.png" mode="aspectFit"></image>
            </view>
            <view class="rm-body">
              <text class="rm-k">服务类型</text>
              <text class="rm-v">{{ serviceText }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 货物信息 -->
      <view class="md-card md-card--elevated block-card">
        <view class="card-head">
          <text class="card-title">货物信息</text>
          <view class="card-action" @tap="onEditGoods">
            <image class="card-action-ico" src="/static/icons/edit.png" mode="aspectFit"></image>
            <text>编辑</text>
          </view>
        </view>
        <view class="goods-card">
          <view class="goods-row" @tap="onEditGoods">
            <view class="goods-list">
              <view class="goods-item" v-for="(item, index) in goodsList" :key="index">
                <view class="goods-ico">
                  <image src="/static/icons/package.png" mode="aspectFit"></image>
                </view>
                <text class="goods-name">{{ item.name }}</text>
                <text class="goods-qty">×{{ item.quantity }}</text>
              </view>
              <view class="goods-empty" v-if="!goodsList || goodsList.length === 0">
                点击添加货物信息
              </view>
            </view>
          </view>
          <view class="remark-row">
            <text class="remark-label">备注</text>
            <input
              class="remark-input"
              placeholder="如：电梯直达、需小心轻放等"
              placeholder-class="remark-placeholder"
              :value="goodsRemark"
              @input="onRemarkInput"
            />
          </view>
        </view>
      </view>

      <!-- 附加服务 -->
      <view class="md-card md-card--elevated block-card" v-if="showExtras">
        <view class="card-head">
          <text class="card-title">附加服务</text>
          <text class="card-sub">按需勾选</text>
        </view>
        <view class="svc-list">
          <!-- 配送方式（互斥选择） -->
          <view class="svc-group-label">配送方式</view>
          <view
            v-for="item in deliveryServices"
            :key="item.id"
            class="svc-check"
            :class="{ 'is-on': item.on }"
            @tap.stop="onToggleExtra(item.id)"
          >
            <view class="box">
              <text v-if="item.on">✓</text>
            </view>
            <view class="name">
              <text>{{ item.name }}</text>
              <text class="sub" v-if="item.desc">{{ item.desc }}</text>
            </view>
            <text class="fee" v-if="item.fee > 0">¥{{ item.fee }}</text>
          </view>

          <!-- 随车服务 -->
          <view class="svc-group-label" v-if="onboardServices.length > 0">随车服务</view>
          <view
            v-for="item in onboardServices"
            :key="item.id"
            class="svc-check"
            :class="{ 'is-on': item.on }"
            @tap.stop="onToggleExtra(item.id)"
          >
            <view class="box">
              <text v-if="item.on">✓</text>
            </view>
            <view class="name">
              <text>{{ item.name }}</text>
              <text class="sub" v-if="item.desc">{{ item.desc }}</text>
            </view>
            <text class="fee" v-if="item.fee > 0">¥{{ item.fee }}</text>
          </view>

          <!-- 搬运服务 -->
          <view class="svc-group-label" v-if="laborServices.length > 0">搬运服务</view>
          <view
            v-for="item in laborServices"
            :key="item.id"
            class="svc-check"
            :class="{ 'is-on': item.on }"
            @tap.stop="onToggleExtra(item.id)"
          >
            <view class="box">
              <text v-if="item.on">✓</text>
            </view>
            <view class="name">
              <text>{{ item.name }}</text>
              <text class="sub" v-if="item.desc">{{ item.desc }}</text>
            </view>
            <text class="fee" v-if="item.fee > 0">¥{{ item.fee }}</text>
          </view>

          <!-- 其他服务 -->
          <view class="svc-group-label" v-if="otherServices.length > 0">其他服务</view>
          <view
            v-for="item in otherServices"
            :key="item.id"
            class="svc-check"
            :class="{ 'is-on': item.on }"
            @tap.stop="onToggleExtra(item.id)"
          >
            <view class="box">
              <text v-if="item.on">✓</text>
            </view>
            <view class="name">
              <text>{{ item.name }}</text>
              <text class="sub" v-if="item.desc">{{ item.desc }}</text>
            </view>
            <text class="fee" v-if="item.fee > 0">¥{{ item.fee }}</text>
          </view>
        </view>
      </view>

      <!-- 优惠券 -->
      <view class="md-card md-card--elevated block-card">
        <view class="coupon-row" @tap="onSelectCoupon">
          <view class="coupon-left">
            <view class="coupon-ico">
              <image src="/static/icons/coupon.png" mode="aspectFit"></image>
            </view>
            <text class="label">优惠券</text>
          </view>
          <view class="coupon-right">
            <text class="coupon-value" :class="{ 'is-on': selectedCoupon }">{{ couponText }}</text>
            <image class="arrow" src="/static/icons/arrow-right.png" mode="aspectFit"></image>
          </view>
        </view>
      </view>

      <!-- 费用明细 -->
      <view class="md-card md-card--elevated block-card">
        <view class="card-head">
          <text class="card-title">费用明细</text>
        </view>
        <view class="fee-card">
          <view class="fee-row">
            <text class="fee-k">起步价</text>
            <text class="num">¥{{ pricing.start }}</text>
          </view>
          <view class="fee-row" v-if="pricing.mile > 0">
            <text class="fee-k">里程费</text>
            <text class="num">¥{{ pricing.mile }}</text>
          </view>
          <view class="fee-row" v-if="pricing.extra > 0">
            <text class="fee-k">增值服务</text>
            <text class="num">¥{{ pricing.extra }}</text>
          </view>
          <view class="fee-row" v-if="pricing.shareDiscount > 0">
            <text class="fee-k">拼单立减</text>
            <text class="num discount">-¥{{ pricing.shareDiscount }}</text>
          </view>
          <view class="fee-row discount" v-if="pricing.coupon > 0">
            <text class="fee-k">优惠券</text>
            <text class="num">-¥{{ pricing.coupon }}</text>
          </view>
          <view class="fee-total">
            <text class="fee-total-label">实付金额</text>
            <view class="fee-total-amt">
              <text class="fee-rmb">¥</text>
              <text class="amt">{{ pricing.total }}</text>
            </view>
          </view>
          <view class="fee-rules">
            <view class="fee-rule-row">· 起步价含 {{ includeKm }} 公里，超出按里程计费</view>
            <view class="fee-rule-row">· 免费等待 {{ freeWaitMinutes }} 分钟，超出按 ¥{{ waitFeePerMinute }}/分钟计</view>
            <view class="fee-rule-row">· 高速费、停车费按实际发生额实报实销</view>
          </view>
        </view>
      </view>

      <!-- 用户协议 -->
      <view class="agreement-row" @tap="onAgreeToggle">
        <view class="agree-box" :class="{ 'is-on': agreed }">
          <text v-if="agreed">✓</text>
        </view>
        <view class="agreement-text">
          我已阅读并同意
          <text class="agreement-link">《用户服务协议》</text>
          和
          <text class="agreement-link">《隐私政策》</text>
        </view>
      </view>

      <!-- 安全区占位 -->
      <view class="confirm-safe-bottom"></view>
    </scroll-view>

    <!-- 底部支付栏（MD3 Bottom Bar） -->
    <view class="pay-bar">
      <view class="pay-info">
        <text class="pay-label">实付</text>
        <view class="pay-price-wrap">
          <text class="pay-rmb">¥</text>
          <text class="pay-price">{{ pricing.total }}</text>
        </view>
      </view>
      <button class="pay-btn" @tap="onPay">确认支付</button>
    </view>
  </view>
</template>

<script>
import toast from '../../utils/toast'
import price from '../../utils/price'
import { cloudCall, authCloudCall } from '../../utils/request'
import { emit, EVENTS } from '../../utils/eventBus'
import { getOrderData, clearOrderData, normalizeAddr, setCurrentOrder } from '../../utils/store/orderStore'

export default {
  data() {
    return {
      // 地址
      fromAddress: { name: '' },
      toAddress: { name: '' },

      // 服务信息
      serviceType: 'haul',
      serviceText: '',
      bookTime: '',
      vehicle: null,
      vehicleConfig: null,
      movePkg: null,
      porterCount: 1,

      // 货物信息
      goodsList: [],
      goodsRemark: '',

      // 附加服务（根据车型动态显示）
      showExtras: false,
      deliveryServices: [],   // 配送方式
      onboardServices: [],    // 随车服务
      laborServices: [],      // 搬运服务（仅部分车型）
      otherServices: [],      // 其他服务

      // 优惠券
      couponText: '暂无可用',
      selectedCoupon: null,
      couponDiscount: 0,

      // 用户协议
      agreed: true,

      // 价格
      pricing: {
        start: 0,
        mile: 0,
        extra: 0,
        shareDiscount: 0,
        coupon: 0,
        total: 0
      },

      distance: 0,

      // 计价规则说明（与 system_config pricingRules 保持一致）
      includeKm: 5,
      freeWaitMinutes: 10,
      waitFeePerMinute: 0.5,

      // 支付防抖
      _paying: false
    }
  },

  onLoad() {
    // 优先从 orderStore 读取数据（新版）
    let orderData = getOrderData()

    // 读取后清除旧数据，防止残留数据污染下一单
    clearOrderData()

    console.log('[confirmOrder onLoad] orderData:', orderData)

    const app = getApp()

    // 兼容旧版：从 globalData 读取（过渡期）
    if (!orderData || !orderData.serviceType) {
      orderData = app.globalData.pendingOrderData
      console.log('[confirmOrder onLoad] 使用 globalData:', orderData)
    }

    if (!orderData) {
      toast.error('订单数据异常')
      uni.navigateBack()
      return
    }

    // 规范化地址（兼容字符串和对象格式，防止 { name: "故宫博物院" } 这种残留）
    const fromAddr = normalizeAddr(orderData.fromAddress)
    const toAddr = normalizeAddr(orderData.toAddress)

    // 解析数据
    const { serviceType, bookTime, vehicle, movePkg, porterCount, distance } = orderData

    console.log('[confirmOrder onLoad] fromAddress:', fromAddr)
    console.log('[confirmOrder onLoad] toAddress:', toAddr)

    // 获取车型配置
    const vehicleConfig = price.getVehicleConfig(vehicle && vehicle.id ? vehicle.id : 'small_van')

    // 设置服务文本
    let serviceText = ''
    if (serviceType === 'haul') {
      serviceText = '拉货 · ' + (vehicle && vehicle.name ? vehicle.name : '小型面包车')
    } else if (serviceType === 'move') {
      const pkgNames = { half: '仅用车', full: '协助搬', deluxe: '全程搬' }
      serviceText = '搬家 · ' + (pkgNames[movePkg] || '全程搬')
    } else {
      serviceText = '搬运工 · ' + (porterCount || 1) + '人'
    }

    // 根据车型获取可用的附加服务
    const availableExtras = price.getAvailableExtras(vehicle && vehicle.id ? vehicle.id : 'small_van')

    // 初始化配送方式（默认选中1对1专送）
    const deliveryServices = availableExtras.delivery.map(e => ({
      ...e,
      on: e.id === 'dedicated'
    }))

    // 初始化随车服务
    const onboardServices = availableExtras.escort.map(e => ({
      ...e,
      on: false
    }))

    // 初始化搬运服务
    const laborServices = (availableExtras.labor || []).map(e => ({
      ...e,
      on: false
    }))

    // 初始化其他服务
    const otherServices = (availableExtras.other || []).map(e => ({
      ...e,
      on: false
    }))

    // 默认货物列表
    const goodsList = serviceType === 'haul'
      ? [{ name: '货物', quantity: 1 }]
      : serviceType === 'move'
        ? [{ name: '行李/家具', quantity: 1 }]
        : [{ name: '搬运服务', quantity: porterCount || 1 }]

    this.fromAddress = fromAddr
    this.toAddress = toAddr
    this.serviceType = serviceType
    this.serviceText = serviceText
    this.bookTime = bookTime || '现在用车'
    this.vehicle = vehicle
    this.vehicleConfig = vehicleConfig
    this.movePkg = movePkg
    this.porterCount = porterCount || 1
    this.distance = distance || 0
    this.showExtras = serviceType === 'haul'
    this.deliveryServices = deliveryServices
    this.onboardServices = onboardServices
    this.laborServices = laborServices
    this.otherServices = otherServices
    this.goodsList = goodsList

    // 计算价格
    this.calcPricing()

    // 检查是否有已选优惠券（先算价再验券）
    const selectedCoupon = uni.getStorageSync('selectedCoupon')
    if (selectedCoupon) {
      this.applyCoupon(selectedCoupon)
    }
  },

  onUnload() {
    uni.removeStorageSync('selectedCoupon')
  },

  methods: {
    // 切换附加服务
    onToggleExtra(id) {
      const lists = [
        { name: 'deliveryServices', data: this.deliveryServices },
        { name: 'onboardServices', data: this.onboardServices },
        { name: 'laborServices', data: this.laborServices },
        { name: 'otherServices', data: this.otherServices }
      ]

      for (const l of lists) {
        const item = l.data.find(s => s.id === id)
        if (item) {
          const list = l.data.map(s => ({ ...s }))
          const found = list.find(s => s.id === id)
          found.on = !item.on

          // 配送方式互斥逻辑
          if (l.name === 'deliveryServices') {
            list.forEach(s => {
              s.on = s.id === id
            })
          }

          this[l.name] = list
          this.calcPricing()
          break
        }
      }
    },

    // 计算价格
    calcPricing() {
      // 收集选中的附加服务
      const selectedExtras = [
        ...this.deliveryServices.filter(s => s.on),
        ...this.onboardServices.filter(s => s.on),
        ...this.laborServices.filter(s => s.on),
        ...this.otherServices.filter(s => s.on)
      ]

      // 使用 price.js 计算
      const pricingResult = price.calcPrice({
        service: this.serviceType,
        vehicle: this.vehicle,
        extras: selectedExtras,
        distance: this.distance
      })

      // 搬家服务：套餐一口价 + 车型差价（相对微面），与服务端 recalcPrice 保持一致
      if (this.serviceType === 'move' && this.movePkg) {
        const app = getApp()
        const pkgs = app.globalData.movePackages || []
        const pkg = pkgs.find(p => p.id === this.movePkg)
        if (pkg && pkg.price) {
          const vanStart = 30 // 微面起步价（与 system_config 一致）
          const vehStart = (this.vehicle && this.vehicle.startPrice) || vanStart
          const diff = Math.max(0, vehStart - vanStart)
          pricingResult.start = pkg.price + diff
          pricingResult.mile = 0
          pricingResult.shareDiscount = 0
          pricingResult.total = Math.round((pkg.price + diff + pricingResult.extra) * 100) / 100
        }
      }

      // 优惠券抵扣
      const total = Math.max(0, pricingResult.total - this.couponDiscount)

      this.pricing = {
        start: pricingResult.start,
        mile: pricingResult.mile,
        extra: pricingResult.extra,
        shareDiscount: pricingResult.shareDiscount,
        coupon: this.couponDiscount,
        total: total
      }
    },

    // 选择优惠券
    onSelectCoupon() {
      uni.navigateTo({
        url: '/pages/coupon/coupon?mode=select'
      })
    },

    // 应用优惠券（含门槛/有效期校验）
    applyCoupon(coupon) {
      let discount = 0
      let couponText = '暂无可用'

      if (coupon) {
        // 门槛校验（兼容 threshold / minAmount）
        const threshold = coupon.threshold || coupon.minAmount
        const subtotal = this.pricing.total || 0
        if (threshold && subtotal < threshold) {
          toast.info(`订单满¥${threshold}可用`)
          return
        }
        // 有效期校验（兼容 validDate / expiryTime）
        const expireAt = coupon.validDate || coupon.expiryTime
        if (expireAt && new Date(expireAt) < new Date()) {
          toast.info('优惠券已过期')
          return
        }
        if (coupon.amount) {
          discount = coupon.amount
          couponText = `-¥${coupon.amount}`
        } else if (coupon.discount) {
          discount = subtotal * (1 - coupon.discount)
          couponText = `${coupon.discount * 10}折`
        }
      }

      this.selectedCoupon = coupon
      this.couponText = couponText
      this.couponDiscount = discount

      this.calcPricing()
    },

    // 协议勾选（MD3 自定义 checkbox）
    onAgreeToggle() {
      this.agreed = !this.agreed
    },

    // 编辑货物信息
    onEditGoods() {
      uni.showModal({
        title: '货物信息',
        editable: true,
        placeholderText: '请输入货物描述',
        success: (res) => {
          if (res.confirm && res.content) {
            this.goodsList = [{ name: res.content, quantity: 1 }]
          }
        }
      })
    },

    // 备注输入
    onRemarkInput(e) {
      this.goodsRemark = e.detail.value
    },

    // 支付（含防抖 guard，防止重复点击创建多单）
    async onPay() {
      // 防抖：已在支付中则忽略
      if (this._paying) {
        return
      }
      this._paying = true

      try {
        if (!this.agreed) {
          toast.error('请阅读并同意用户协议')
          return
        }

        // 收集选中的附加服务
        const selectedExtras = [
          ...this.deliveryServices.filter(s => s.on),
          ...this.onboardServices.filter(s => s.on),
          ...this.laborServices.filter(s => s.on),
          ...this.otherServices.filter(s => s.on)
        ]

        const confirm = await new Promise(resolve => {
          uni.showModal({
            title: '确认支付',
            content: `确认支付 ¥${this.pricing.total}？`,
            confirmText: '确认支付',
            success: (res) => resolve(res.confirm)
          })
        })

        if (!confirm) return

        // 订阅消息：uni-app 端暂不接入 requestOrderSubscribe（演示环境直接跳过，不影响下单流程）
        toast.loading('下单中...')

        console.log('[onPay] 准备提交的订单数据:', {
          fromAddress: this.fromAddress,
          toAddress: this.toAddress,
          serviceType: this.serviceType,
          vehicle: this.vehicle,
          pricing: this.pricing
        })

        // 1. 调用云函数创建订单
        const createResult = await authCloudCall('order', {
          action: 'create',
          data: {
            fromAddress: this.fromAddress,
            toAddress: this.toAddress,
            serviceType: this.serviceType,
            vehicleType: this.vehicle && this.vehicle.id,
            vehicleName: this.vehicle && this.vehicle.name,
            movePkg: this.movePkg,
            bookTime: this.bookTime === '现在用车' ? new Date() : this.bookTime,
            goods: this.goodsList,
            remark: this.goodsRemark,
            pricing: this.pricing,
            extras: selectedExtras,
            distance: this.distance
          }
        })

        toast.hideLoading()
        console.log('订单创建成功:', createResult)

        // 2. 组装订单信息并保存（待支付状态，收银台支付成功后推进为 matching）
        const orderInfo = {
          _id: createResult._id,
          orderNo: createResult.orderNo,
          fromAddress: this.fromAddress,
          toAddress: this.toAddress,
          serviceType: this.serviceType,
          vehicle: this.vehicle,
          movePkg: this.movePkg,
          bookTime: this.bookTime,
          pricing: this.pricing,
          extras: selectedExtras,
          goodsList: this.goodsList,
          goodsRemark: this.goodsRemark,
          status: 'pending',
          createTime: new Date()
        }
        setCurrentOrder(orderInfo)
        emit(EVENTS.ORDER_CREATED, orderInfo)

        // 3. 跳转收银台完成支付（收银台内完成支付推进与订单跟踪跳转）
        uni.redirectTo({
          url: `/pages/payment/payment?orderId=${createResult._id}&orderNo=${createResult.orderNo}&amount=${this.pricing.total}`
        })
      } catch (err) {
        toast.hideLoading()
        console.error('下单失败:', err)
        // 错误提示已在 request.js 中处理
      } finally {
        // 重置防抖标志，允许下次支付
        this._paying = false
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.confirm-page {
  background: var(--md-surface);
  min-height: 100vh;
  position: relative;
}

.confirm-scroll {
  box-sizing: border-box;
  padding: 24rpx 28rpx 0;
}

/* ========== 路线摘要卡 ========== */
.route-card {
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-2);
  margin-bottom: 24rpx;
}

.route-map {
  height: 220rpx;
  position: relative;
  background: linear-gradient(165deg, #E8F0FF 0%, #D5E4FF 55%, #BFD3FF 100%);
  overflow: hidden;
}

.route-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(26, 94, 203, 0.07) 1.5rpx, transparent 1.5rpx),
    linear-gradient(90deg, rgba(26, 94, 203, 0.07) 1.5rpx, transparent 1.5rpx);
  background-size: 56rpx 56rpx;
}

.route-svg {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}

.route-stop {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 8rpx 24rpx;
  background: rgba(255, 255, 255, 0.85);
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-1);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  max-width: 80%;
}

.stop-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.route-stop.start .stop-dot {
  background: var(--md-origin);
  box-shadow: 0 0 0 6rpx rgba(5, 135, 85, 0.16);
}

.route-stop.end .stop-dot {
  background: var(--md-dest);
  box-shadow: 0 0 0 6rpx rgba(229, 91, 0, 0.16);
}

.stop-label {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  max-width: 480rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.route-dash {
  width: 4rpx;
  height: 56rpx;
  background-image: linear-gradient(var(--md-outline) 60%, transparent 40%);
  background-size: 4rpx 16rpx;
}

.route-badge {
  position: absolute;
  top: 20rpx;
  right: 20rpx;
  height: 44rpx;
  padding: 0 20rpx;
  display: flex;
  align-items: center;
  background: rgba(26, 94, 203, 0.9);
  color: #FFFFFF;
  font-size: 22rpx;
  font-weight: 600;
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-2);
}

.route-meta {
  display: flex;
  gap: 20rpx;
  padding: 24rpx 28rpx;
}

.route-meta-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-width: 0;
}

.route-meta-item + .route-meta-item {
  border-left: 1rpx solid var(--md-outline-variant);
  padding-left: 20rpx;
}

.rm-ico {
  width: 64rpx;
  height: 64rpx;
  border-radius: var(--radius-sm);
  background: var(--md-primary-container);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.rm-ico image {
  width: 36rpx;
  height: 36rpx;
}

.rm-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rm-k {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

.rm-v {
  font-size: 27rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  margin-top: 4rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ========== 通用卡片块 ========== */
.block-card {
  margin-bottom: 24rpx;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.card-title {
  font-size: 32rpx; /* 原 --text-title-md */
  font-weight: 700;
  color: var(--md-on-surface);
  letter-spacing: -0.01em;
}

.card-sub {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

.card-action {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 16rpx;
  border-radius: var(--radius-full);
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  font-size: 23rpx;
  font-weight: 600;
}

.card-action:active {
  filter: brightness(0.92);
}

.card-action-ico {
  width: 28rpx;
  height: 28rpx;
}

/* ========== 货物信息 ========== */
.goods-card {
  background: var(--md-surface-container-low);
  border-radius: var(--radius-md);
  padding: 8rpx 24rpx;
}

.goods-row {
  padding: 20rpx 0;
}

.goods-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.goods-item {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.goods-ico {
  width: 48rpx;
  height: 48rpx;
  border-radius: var(--radius-xs);
  background: var(--md-surface-container-lowest);
  display: flex;
  align-items: center;
  justify-content: center;
}

.goods-ico image {
  width: 30rpx;
  height: 30rpx;
  opacity: 0.6;
}

.goods-name {
  flex: 1;
  font-size: 28rpx;
  font-weight: 500;
  color: var(--md-on-surface);
}

.goods-qty {
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  font-family: var(--font-mono);
}

.goods-empty {
  font-size: 27rpx;
  color: var(--md-outline);
  padding: 12rpx 0;
}

.remark-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 0;
  border-top: 1rpx solid var(--md-outline-variant);
}

.remark-label {
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  flex-shrink: 0;
}

.remark-input {
  flex: 1;
  font-size: 27rpx;
  color: var(--md-on-surface);
  min-width: 0;
}

.remark-placeholder {
  color: var(--md-outline);
}

/* ========== 附加服务 ========== */
.svc-group-label {
  font-size: 22rpx;
  font-weight: 700;
  color: var(--md-on-surface-variant);
  letter-spacing: 0.06em;
  margin: 16rpx 0 8rpx;
}

.svc-check {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 8rpx;
  border-radius: var(--radius-sm);
  transition: background var(--duration-1) var(--ease-standard);
}

.svc-check:active {
  background: var(--md-surface-container);
}

.svc-check .box {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  border: 3rpx solid var(--md-outline);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all var(--duration-2) var(--ease-emphasized);
  box-sizing: border-box;
}

.svc-check .box text {
  font-size: 22rpx;
  color: var(--md-on-primary);
  font-weight: 700;
}

.svc-check.is-on .box {
  border-color: var(--md-primary);
  background: var(--md-primary);
}

.svc-check .name {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.svc-check .name text:first-child {
  font-size: 29rpx;
  font-weight: 500;
  color: var(--md-on-surface);
}

.svc-check .name .sub {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  margin-top: 4rpx;
}

.svc-check .fee {
  font-size: 27rpx;
  font-weight: 700;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

/* ========== 优惠券 ========== */
.coupon-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 0;
}

.coupon-left {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.coupon-ico {
  width: 56rpx;
  height: 56rpx;
  border-radius: var(--radius-sm);
  background: var(--md-warning-container);
  display: flex;
  align-items: center;
  justify-content: center;
}

.coupon-ico image {
  width: 32rpx;
  height: 32rpx;
}

.coupon-left .label {
  font-size: 30rpx;
  font-weight: 500;
  color: var(--md-on-surface);
}

.coupon-right {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.coupon-value {
  font-size: 28rpx;
  color: var(--md-on-surface-variant);
}

.coupon-value.is-on {
  color: var(--md-primary);
  font-weight: 700;
  font-family: var(--font-mono);
}

.coupon-right .arrow {
  width: 28rpx;
  height: 28rpx;
  opacity: 0.4;
}

/* ========== 费用明细 ========== */
.fee-card {
  background: var(--md-surface-container-low);
  border-radius: var(--radius-md);
  padding: 12rpx 24rpx;
}

.fee-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 0;
  border-bottom: 1rpx solid var(--md-outline-variant);
}

.fee-row:last-child {
  border-bottom: none;
}

.fee-k {
  font-size: 27rpx;
  color: var(--md-on-surface-variant);
}

.fee-row .num {
  font-size: 27rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  font-family: var(--font-mono);
}

.fee-row.discount .num {
  color: var(--md-success);
}

.fee-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 0 24rpx;
  border-top: 2rpx dashed var(--md-outline-variant);
  margin-top: 4rpx;
}

/* 计价规则说明 */
.fee-rules {
  border-top: 1rpx solid var(--md-outline-variant);
  padding-top: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.fee-rule-row {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  line-height: 1.6;
}

.fee-total-label {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--md-on-surface);
}

.fee-total-amt {
  display: flex;
  align-items: baseline;
}

.fee-rmb {
  font-size: 30rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

.fee-total .amt {
  font-size: 48rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
  letter-spacing: -0.02em;
}

/* ========== 协议 ========== */
.agreement-row {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 8rpx 8rpx 24rpx;
}

.agree-box {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 3rpx solid var(--md-outline);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2rpx;
  transition: all var(--duration-2) var(--ease-emphasized);
  box-sizing: border-box;
}

.agree-box text {
  font-size: 20rpx;
  color: var(--md-on-primary);
  font-weight: 700;
}

.agree-box.is-on {
  border-color: var(--md-primary);
  background: var(--md-primary);
}

.agreement-text {
  font-size: 24rpx;
  color: var(--md-on-surface-variant);
  line-height: 1.6;
}

.agreement-link {
  color: var(--md-primary);
  font-weight: 500;
}

.confirm-safe-bottom {
  height: calc(200rpx + env(safe-area-inset-bottom, 0px));
}

/* ========== 底部支付栏 ========== */
.pay-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--md-surface-container-lowest);
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  display: flex;
  align-items: center;
  gap: 28rpx;
}

.pay-info {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
}

.pay-label {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

.pay-price-wrap {
  display: flex;
  align-items: baseline;
}

.pay-rmb {
  font-size: 28rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
}

.pay-price {
  font-size: 48rpx;
  font-weight: 800;
  color: var(--md-primary);
  font-family: var(--font-mono);
  letter-spacing: -0.02em;
}

.pay-btn {
  flex: 1;
  height: 96rpx;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 31rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(26, 94, 203, 0.35); /* 原 --shadow-brand */
  letter-spacing: 0.04em;
}

.pay-btn::after {
  border: none;
}

.pay-btn:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}
</style>
