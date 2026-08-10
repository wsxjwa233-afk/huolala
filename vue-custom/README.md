# vue-custom — 货拉拉用户端（uni-app Vue3 版）

> 原生小程序版位于 `custom/`（本目录不修改原文件）。
> 云函数**不复制**：复用原云环境（`cloud1-d7gd75mqs954fdf5b`），通过 `wx.cloud.callFunction` 调用。

## 运行

```bash
npm install
npm run dev:mp-weixin      # 编译到微信小程序，用微信开发者工具打开 dist/dev/mp-weixin
npm run build:mp-weixin    # 生产构建
```

## 转换适配规则（原生 → uni-app）

| 原生 | uni-app |
|------|---------|
| `wx:if` / `wx:else` / `wx:for` | `v-if` / `v-else` / `v-for`（`:key`） |
| `bindtap="fn"` / `catchtap` | `@tap="fn"` / `@tap.stop` |
| `data-xxx="{{v}}"` + `e.currentTarget.dataset` | 直接传参 `@tap="fn(v)"` |
| `wx.showToast/showModal/showActionSheet` | `uni.showToast/...`（或用 `utils/toast`） |
| `wx.navigateTo/switchTab/redirectTo` | `uni.navigateTo/...` |
| `wx.cloud.callFunction` | `utils/request.js` 的 `cloudCall/authCloudCall`（契约不变：`{action, data}`） |
| `app.json` | `pages.json`（tabBar 图标 `static/tab/*.png`） |
| `app.js` globalData | `App.vue` 的 `globalData`（`getApp().globalData`） |
| 自定义导航栏 | `components/custom-navbar/custom-navbar.vue`（easycom 自动注册，直接 `<custom-navbar>`） |
| 图片路径 | `/static/...`（原 `assets/` 已复制） |
| `wx:for` 索引 | `v-for="(item, index) in list"` |
| 页面间回传（mapPicker→home） | 保留 `getCurrentPages()` 调用上一页方法模式 |

## 关键业务契约（与原生版一致，勿改动）

- 云函数：`login / order / payment / location / message / evaluation / coupon / wallet / address`
- 支付：`payment.createPayment`（Mock）+ `order.pay` 推进状态
- 地址回传：`mapPicker` → 上一页 `selectLocation(result)`（`{lat, lng, address, name, type}`）
- 取消订单：仅 `pending/matching` 可取消（云端强校验）
- 搬家套餐价：套餐一口价 + 车型差价（相对微面 30 元）
- 司机收入：运费 × 90%（平台抽佣 10%，司机端展示）

## 转换进度

- [x] 骨架（manifest/pages.json/main.js/App.vue/vite/package.json）
- [x] utils（request/toast/price/map/eventBus/orderStatusConfig/store）
- [x] static 资源复制
- [x] custom-navbar 组件
- [x] pages/login/login.vue
- [x] pages/home/home.vue
- [x] pages/confirmOrder、payment、orderList（云函数契约、move 套餐价+车型差价、createPayment 两步支付、分页/去重）
- [x] pages/orderTracking、orderDetail、messages（匹配遮罩返回、5s 轮询、feeLabel 按 paymentStatus、消息 link 跳转）
- [x] pages/profile、coupon、address(+edit)、evaluation（导航真跳转、折扣券显示、星星 N+1 修复保留）
- [x] pages/chat、mapPicker（chat 历史/发送、mapPicker 回传 selectLocation）

> 15 个页面全部完成，script 语法校验通过。`npm install && npm run dev:mp-weixin` 后用微信开发者工具打开 `dist/dev/mp-weixin`。
> 多端：`npm run dev:h5` 编译 H5（内置 Mock 数据层，localStorage 模拟数据库，与云函数契约一致，支持登录/下单/订单/支付/评价核心流程）。

## H5 Mock 适配层（utils/request.js）

- `#ifndef MP-WEIXIN` 分支内置 `mockCloudCall`：拦截所有云函数调用，契约与云端一致（`{code, message, data}`）
- 已覆盖：login、order（create/getList/getDetail/pay/cancel/delete，含服务端重算价格逻辑）、payment（createPayment）、wallet、message（列表/未读/已读）、location（无司机位置）、evaluation（canEvaluate/create/getOrderEvaluation）
- 数据持久化：uni storage（H5 即 localStorage），订单存 `mock_orders`
- 地图（腾讯 WebService）H5 可用（uni.request 跨域支持）；`wx.cloud.uploadFile` 已在条件编译内跳过
