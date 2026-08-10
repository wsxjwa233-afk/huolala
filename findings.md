# Findings — 司机端审查与修复记录

> 会话日期：2026-08-02
> 会话类型：grilling 审查 + 按推荐方案实施修复

## 审查发现的严重问题

### 1. 订单执行步骤 execStep 重置（已修复）
- 现象：`orderExecute` 每次 `onShow` 从云端刷新订单，但 `getCurrentOrder` 返回数据不含 `execStep`，前端 `order.execStep || 0` 恒为 0 → 司机完成 1-3 步后退出再进页面，步骤条重置，按钮 disabled，订单无法完成。
- 修复：`driver-order` 云函数 `formatOrderDetail` 按 `STATUS_EXEC_STEP` 映射返回 `execStep`；前端增加 status 兜底推导（`orderExecute.js`）。

### 2. 工作台幽灵订单卡片（已修复）
- 现象：`workbench.loadCurrentOrder` 把云函数返回的 `{ order: ... }` 包装对象直接当订单渲染，且 `data.order === null` 时仍渲染"进行中 — —"卡片。
- 修复：解包 `res.result.data.order`，null 时清空卡片。

### 3. 状态流转语义错误（已修复）
- 现象：`arrivedOrigin` 把状态置为 `arriving`（文案"前往中"），司机到装货点后显示"前往中"；`loading` 状态定义了但从不经过。
- 修复：`arrivedOrigin` → `loading`（装货中），`validNextStatuses` 改为 accepted→loading→transporting→arrived→completed。用户端 tracking 已支持 loading，无需改动。

### 4. 抢单无车型校验 + 货源无车型过滤（已修复）
- 现象：`grabOrder` 不校验车型（面包车司机可抢大货车单）；`getAvailableOrders` 支持 vehicleType 参数但前端从不传。
- 修复：
  - `getAvailableOrders`：司机已设置车型时按 `drivers.vehicleType` 服务端过滤。
  - `grabOrder`：车型不匹配返回 403。
  - 前端筛选 chips 移除硬编码"面包车/厢货"，保留 全部/路程近/预约单/高价优先。

### 5. 车辆管理入口是 stub（已修复）
- 现象：profile "车辆管理" 只弹"开发中"toast；`drivers.vehicleType` 无任何 UI 可填写。
- 修复：新增 `pages/vehicle/vehicle`（车型选择 + 车牌号，读 `system_config` 车型配置，保存到 `login-driver.updateInfo`），profile 接入，货源大厅显示车型匹配提示条。

## 其它已修复

| 问题 | 修复 |
|------|------|
| 司机端 11 个图标缺失（back/phone-blue/van/msg/income/wallet/settings/learn/help/message） | 从 custom 端复制补齐到 `assets/icons/` |
| 工作台"抢单大厅"FAB 冗余突兀 | 移除 FAB（货源大厅已是 tab，空状态卡片已有按钮），订单卡新增 价格/距离展示 + 取消订单入口（仅 accepted） |
| 收入页纯硬编码假数据（含不存在的"轿车"车型） | 接入 `driver-income` 云函数（getStats + getDetail），新增空状态 |
| 登录页文案："任意 4 位以上数字即可" 与实际只认 123456/666888 不符 | 文案改为"演示环境验证码：123456（或 666888）" |
| "未注册司机将跳转至认证流程"（实际无认证流程） | 改为"未注册手机号将自动注册司机账号" |
| profile 收入永远显示 0（driverStats/driverIncome 从未写入） | 收入页接云函数后 profile 数据源待跟进（低优先级） |

## 遗留（有意未做，符合求职项目定位）

- "距离近"筛选改为"路程近"（按订单里程排序，非司机到装货点距离；真实距离匹配需要司机实时位置，演示模式跳过）。
- `goOnline` 不上报定位、`onPullDownRefresh` 未启用、在线时长恒 0.0 —— 均为演示模式简化，不阻塞演示。
- 取消订单仅限 `accepted` 状态（业务规则，云端强校验）。

---

## 第二轮：用户端（custom）审查与修复（2026-08-02）

### 严重问题（已修复）

| 问题 | 修复 |
|------|------|
| **取消订单死锁**：用户端 cancelOrder 允许司机已接单/装货/到达时取消，且不清理 `drivers.currentOrderId`、不通知司机 → 司机工作台挂幽灵订单永久卡死 | `order/index.js` cancelOrder 收紧为仅 `pending/matching`；取消时若已绑司机 → 清 currentOrderId + message 通知；`orderDetail.wxml` 取消按钮条件同步收紧 |
| **附加服务费服务端丢失**：前端 EXTRA_SERVICES 用 `fee` 字段，云函数 recalcPrice 只读 `e.price` → 加急/搬运费等全部算 0 | recalcPrice 兼容 `e.price \|\| e.fee` |
| **依维柯车型缺失**：前端 app.js 仅 7 车型（缺 vanette），云端 8 车型 → 依维柯司机永远匹配不到货源 | app.js 补 `vanette`（icon 复用 truck） |
| **评价入口传参 bug**：orderList 用 `order.id`（不存在）→ orderId=undefined | 改为 `order._id \|\| order.id` |
| **两轮车起步价漂移**：前端 8 元 vs 云端 15 元，用户看到 8 元预估实际收 15 | app.js / price.js 统一为 15（服务端为准） |
| **详情页不刷新**：orderDetail 只读本地数据，从不调 getDetail → 停留页内状态永远陈旧 | onLoad/onShow 调 `order.getDetail` 覆盖本地 |

### 顺带修复

- orderList 取消失败提示读 `res.result?.msg`（不存在）→ 改为 `message`

### 确认无问题的项

- evaluation 云函数调用格式（cloudCall 自动包裹 data，前端写法正确）
- payment 云函数（服务端定金额、Mock 标注清晰）
- 前端无 refund 触发入口（refund action 存在但无 UI，风险低）

---

## 第三轮：遗留问题收尾 + 计价方案对标（2026-08-02）

### 遗留问题修复

| 问题 | 修复 |
|------|------|
| onPullDownRefresh 死代码（app.json/页面 json 未开） | orderList/messages（用户端）、orderPool（司机端）页面 json 加 `enablePullDownRefresh: true` |
| 用户端 messages 订单消息点击跳 chat 无 driverOpenid | 优先跳推送生成的消息 link（orderTracking/orderDetail），fallback chat；orderTracking 支持 `?orderId=` URL 参数云端加载（消息/通知跳转场景） |
| home 铃铛红点 `hasUnread: true` 硬编码 | onShow 调 `message.getUnreadCount` → 红点 + `wx.setTabBarBadge` 角标 |
| orderList "查看地图"硬编码北京坐标（无 WXML 引用） | 删除死函数 onViewMap |
| orderList "进行中" tab 含残留 paid 状态 | 移除 paid |
| home.js `noop` 死代码（WXML 引用） | 重命名为有语义的 noopSheetTap 保留（catchtap 防穿透） |
| orderTracking `feeLabel` 逻辑（status 推断混用） | 改为 `paymentStatus === 'paid'` 判断 |
| orderTracking data.steps 7 步死数据（WXML 只用 4 个硬编码 step） | 删除 |
| 司机端 profile 收入显示 0（读从未写入的 storage） | 改调 `driver-income.getStats(today/month)` |
| driver_locations 主键（openid vs driverId） | **核实后确认无需改**：写入端 driver-status 与读取端 getDriverLocation 均用 driverId；location 云函数的 doc(openid) 为无人调用的冗余路径 |

### 计价方案对标货拉拉 2025 市场价（websearch 核实）

市场结构：**车型起步价/5km（大车 15km）+ 分段里程费 + 免费等待（小面/中面/小货 40 分钟，超时每 10 分钟 5 元）+ 高速费实报实销 + 搬运费（基础+楼层费）+ 返程费（40%）+ 夜间/天气浮动**。

| 车型 | 本项目原价 | 市场参考 | 调整 |
|------|-----------|---------|------|
| 小型面包车 | 30/5km, 3/km | 28-30/5km, 2.8-3/km | ✓ 合理，不动 |
| 中型面包车 | 56/5km, 4/km | 45-56/5km, 3.8-4/km | ✓ 合理 |
| 小型厢货 | **88**/5km, 5/km | 45-65/5km, ~4/km | **88→65** |
| 中型厢货 | 128/5km, 6/km | 85-130/5km, 4.8-5.6/km | ✓ 区间内 |
| 依维柯 | **108**/5km, 5/km | 对标小货车 45-65 | **108→75** |
| 平板货车 | 168/5km, 7/km | 5.2米 220/15km | ✓ 简化可接受 |
| 大货车(6.8米) | 268/5km, 8/km | 260-300/15km | ✓ 起步价合理 |

四份配置已同步（initDatabase / login-driver 兜底 / app.js / price.js）。

### 合规评估

- ✅ 明码标价：confirmOrder/orderDetail 均有费用明细（起步/里程/增值/折扣/实付）
- ✅ 防篡改：服务端 recalcPrice 重算价格（客户端 pricing 仅参考）
- ✅ 价格确认：支付前 showModal 确认金额
- ➕ 本轮补：下单页"计价规则"说明（起步含 5km、免费等待 10 分钟、超时 0.5 元/分钟、高速/停车实报实销）——等待费/高速费规则此前仅存在于配置，前后端均未实现，为透明化补齐展示层
- ⏳ 待演示决策：等待费完成时结算（司机端打卡记录等待时长）涉及订单金额变更，实现成本高，按求职项目定位以"规则透明 + 说明"代替

### 部署提醒

本轮改动的云函数：`custom/initDatabase`（车型价，需重新部署后重跑 init）、`driver/login-driver`（兜底价）、`custom/order`（上一轮）、`driver/driver-order`、`driver/driver-status`。

---

## 第四轮：删除依维柯车型 + 深挖修复（2026-08-02）

### 删除依维柯（vanette）——6 处引用全部清除

| 位置 | 处理 |
|------|------|
| `custom/initDatabase` VEHICLE_TYPES | 删除（重部署后重跑 init 生效，7 车型） |
| `custom/app.js` vehicleTypes | 删除 |
| `custom/utils/price.js` VEHICLE_PRICING | 删除 |
| `driver/login-driver` 兜底列表 | 删除 |
| `initDatabase` SERVICE_CONFIGS 两处 availableVehicles | 删除 |

**删除后的健壮性兜底（关键）**：已选依维柯的司机 `vehicleType='vanette'` 在配置下线后，若货源大厅仍按此值过滤 → 永远查不到订单（司机无单可看）。`getAvailableOrders` 新增 `isVehicleTypeValid` 校验（10 分钟内存缓存）：车型不在 system_config 合法列表时**不过滤、展示全部货源**。司机端车辆管理页对失效车型自然回退为"请选择车型"。

### 深挖发现并修复的问题

| 问题 | 修复 |
|------|------|
| **用户端登录"获取验证码"必失败**：`login.js` 调 `login.sendCode`，但 login 云函数无此 action（404）→ 按钮永远报"发送失败" | 改为演示模式 Mock（与司机端一致），不再调云函数 |
| 司机端 messages 点击消息无跳转 | 订单消息 → switchTab 工作台 |
| 用户端 orderList 分页半成品：`loadMoreOrders` 只设 hasMore:false，`onReachBottom` 死触发；且 onPullDownRefresh/取消/删除只更新 orderList 不更新缓存 | 实现真实翻页（page/allOrders 缓存、去重合并），取消/删除同步更新 allOrders |
| 工作台"今日接单"标签与实际数据不符（数据源为当天完成单数） | 文案改"今日完成" |
| `getAvailableOrders` 注释声称按司机位置距离筛选（实际未实现） | 注释修正为"演示模式未实现距离过滤" |

### 核实无问题项

- 用户端 login 云函数（code 不校验为 Mock 设计，与文案"任意 4 位以上数字"一致）
- message 云函数 type 过滤（'order'/'sys' 与前端 tab 一致）
- orderStore subscribe/unsubscribe 配对正确（store 已导出，home onUnload 无泄漏）
- home 城市选择（纯 UI，无城市级业务，保留）

---

## 第五轮：登录事件绑定 bug + 车型设置部署问题（2026-08-02）

### 用户端登录报错（已修复）

- 现象：`onAgreeChange Cannot read property 'includes' of undefined`，且登录按钮永远禁用
- 根因：login.wxml 用 `<view bindtap="onAgreeChange">`（tap 事件 `e.detail` 是坐标 `{x,y}`），但 JS 的 `onAgreeChange` 按 checkbox-group change 事件写（`e.detail.value.includes('agree')`）→ 点协议必报错，`agreed` 恒 false
- 修复：`onAgreeChange` 兼容两种事件（`Array.isArray(value) ? value.includes('agree') : !this.data.agreed`）
- 排查同类：司机端 login 与 confirmOrder 的 `onAgreeChange` 为未绑定死代码（WXML 已用 tap），evaluation 的 checkbox-group 绑定正确——均无运行时风险

### 司机端无法设置车型（部署问题，非代码 bug）

- 现象：车辆管理页车型列表为空，无法选择/保存
- 根因：`login-driver` 云函数新增的 `getVehicleTypes` action **未重新部署**，云端仍返回旧的 404「未知的操作类型」
- 处理：重新部署 `login-driver`（含 getVehicleTypes + updateInfo + 兜底车型列表）；`initDatabase` 同步重部署并重跑 init（车型价已调）
- vehicle.js 本身逻辑正确（失败时提示 + 回退"请选择车型"）

---

## 第六轮：支付流程 404（2026-08-02）

### 用户下单付款失败（已修复）

- 现象：`[payment] 支付失败: {code: 404, message: "未知的操作类型"}`，微信支付不可用
- 根因：`payment.js onConfirmPay` 调用了**不存在的 action `payment.pay`**；payment 云函数实际提供的是 `createPayment/queryPayment/refund/notify`（其中 createPayment 在 MOCK_MODE 下返回模拟支付参数、金额由服务端从订单读取）
- 修复：第一步改为 `payment.createPayment`（传 orderId），第二步保持 `order.pay` 推进订单状态 → matching
- 余额为 0 属正常演示状态（无钱包数据时 getWalletInfo 返回 0，选余额支付会被"余额不足"拦截，引导用微信支付）；修复 404 后微信支付（Mock）可正常完成
- 注：payment 云函数无需重新部署（action 一直存在，只是前端调错了名字）

---

## 第七轮：业务闭环 + 卡片重设计（2026-08-02）

### 1. 司机取消接单 → 订单重新发布（已修复）

- 现象：司机取消接单后订单被置为 cancelled，货源消失、用户被迫重新下单
- 修复（driver-order `cancelOrder`）：取消接单后订单**回到 `matching`** 并解绑司机（driverId/driverName/driverPhone/vehiclePlate/vehicleType/acceptedAt 清空），货源大厅可被其他司机再次抢单；消息通知用户"正在重新匹配司机"；司机端取消成功文案同步为"已取消接单，订单重新匹配中"
- 注意：**需重新部署 driver-order 云函数**

### 2. 待支付订单禁止查看进度（已修复）

- 现象：`orderList` 中 pending（待支付）订单也显示"查看进度"按钮，可进入跟踪页
- 修复：pending → 仅「取消订单 + 去支付」（新增 `goToPay` 跳转收银台继续支付）；matching → 「取消订单 + 查看进度」

### 3. 匹配中遮罩无返回通道（已修复）

- 现象：orderTracking 匹配中全屏遮罩（z-index 1000）盖住导航栏，用户无法退出页面
- 修复：遮罩内顶部新增玻璃拟态「返回」胶囊按钮（`onBackFromMatching`：navigateBack，失败回首页）

### 4. 卡片重设计（玻璃拟态 + 信息分层，参照 ui-ux-pro-max / frontend-design 规范）

**货源卡片（司机端 orderPool）**——焦点：价格
- 价格放大为主焦点（¥ 46rpx 品牌橙 + 等宽数字），CTA 右侧胶囊（抢单=橙色渐变 / 预约=蓝色描边）
- 路线区改为垂直节点 + 品牌色渐变连接线（起点主色点/终点警示色点），地址 30rpx 加粗
- 标签统一为毛玻璃胶囊（加急红/搬家橙/预约蓝半透明底）
- 新单高亮：左侧品牌渐变光带（替代实心边条）

**订单卡片（用户端 orderList）**——焦点：状态
- 卡片玻璃质感：`rgba(255,255,255,0.72)` + `backdrop-filter: blur(24px)` + 1.5rpx 白边 + 双层柔和投影
- 状态标签毛玻璃化（六种状态半透明底 + 同色细边）
- 路线区/司机信息行透明蓝底 + 细边
- 操作按钮胶囊化（主操作填充、次操作描边）

**工作台当前订单卡**同步玻璃化（保留顶部品牌色条）

风格统一 token：圆角 `--radius-lg`(32rpx)、白边 1.5rpx、双层投影、按压缩放 0.98-0.99、blur 24px

---

## 第八轮：全页面布局/排版审查与修复（2026-08-02）

### 严重问题（已修复）

| 问题 | 位置 | 修复 |
|------|------|------|
| **profile 全部导航死链**：我的订单/优惠券/常用地址等所有入口被 `onNavigate` 拦截弹"功能开发中" | profile.js | 真实跳转（我的订单 switchTab、优惠券/地址 navigateTo），不存在的页面（发票/帮助/设置）优雅降级提示；删除 func-section 与快捷入口重复项（我的优惠券/常用地址） |
| **评价星星评分偏移**：`wx:for="{{5}}"` 产生 0-4，点击存成 0-4 分（点第 5 颗星只得 4 分） | evaluation.wxml | `data-rating="{{star + 1}}"`（1-5） |
| **订单详情星星多亮一颗**：`star <= overall`（0-4 vs 1-5 分） | orderDetail.wxml | 改 `star < overall` |
| **搬家套餐价漂移 + 语义倒置**：页面 288/198/128 vs 云端 268/168/388；"仅用车"映射 deluxe(388) 贵过"全程搬" | home.wxml/js、confirmOrder.js | 套餐统一为云端价：全程搬 deluxe 388 / 协助搬 full 268 / 仅用车 half 168；`pkgMap` 删掉直接透传云端 id；默认选中全程搬 |
| **搬家套餐价服务端不重算**：move 单金额=前端提交价，服务端 recalcPrice 只算起步+里程 → 前端展示 ¥56 vs 实付 ¥388 级差异 | order/index.js、confirmOrder.js | recalcPrice 支持 movePkg 一口价（读 system_config movePackages）；前端 calcPricing 同步套餐价 |
| **`calc(100vh - 0px)` 残留** ×3（底部栏已由 safe-bottom 占位处理） | confirmOrder/orderDetail/evaluation | 清理为 `100vh` |

### 核实无问题项

- orderTracking/orderList/login/messages/payment/coupon 布局结构合理（玻璃卡风格统一）
- evaluation 云函数返回 `ratings.overall`（四舍五入 1 位）✓
- payment 的 alipay 图标 class 为死代码（无 alipay 支付方式），无运行时风险

---

## 第九轮：深挖剩余页面布局/交互（2026-08-02）

### 已修复

| 问题 | 位置 | 修复 |
|------|------|------|
| `calc(100vh - 0px)` 残留第 4 处 | address/address.wxml | 清理为 `100vh` |
| **折扣券显示 ¥0**：coupon mock 的 c3 为 8 折券（amount=0），WXML 只渲染 `¥{{amount}}` | coupon/coupon.wxml | 支持折扣券展示：amount>0 显示 ¥ 金额，否则显示 `X折` |
| **跟踪页费用标签矛盾**：fee-tag 硬编码"已支付"，待支付订单显示"待支付"金额 + "已支付"标签 | orderTracking.wxml | fee-tag 改为动态 `{{feeLabel}}` |

### 核实无问题项

- home 车型弹层：md-sheet max-height 78vh + veh-list flex:1 overflow 滚动 ✓
- mapPicker：搜索建议下拉 + 地图 + 底部确认栏，层级正确
- address/edit 表单：标签 chips + 默认开关 + 固定保存栏 ✓
- 聊天页（两端）：flex 流式布局，input adjust-position 默认处理键盘 ✓
- orderExecute：模拟地图 400rpx + 步骤条 + 打卡点，无遮挡 ✓
- 弹层/底部栏 z-index 分层（sheet 101 / cta 20 / pay-bar 20 / overlay 100）✓

---

## 第十轮：底部悬浮空白 + 卡片价格栏位置（2026-08-02）

### 已修复

| 问题 | 位置 | 修复 |
|------|------|------|
| **首页 CTA 与 tabBar 之间大面积空白**：cta-hint（计价提示）是独立 fixed 元素，`bottom: 264rpx` 悬在 CTA 栏（高 148rpx）上方 116rpx，中间形成大片渐变空白带 | home.wxml/wxss | 提示并入 CTA 栏内（cta-bar 改纵向 flex：提示行 + 价格/按钮行），紧贴按钮上方，彻底消除空白带；CTA 仍紧贴 tabBar（bottom: 100rpx） |
| **订单卡价格栏位置不当**：order-footer（时间+价格）在司机信息上方，卡片中段 | orderList.wxml/wxss | 顺序调整为 header → route → driver-info → footer（价格沉底）→ actions；footer 加顶部细分隔线 |

### 同类排查

- payment/confirmOrder/address/edit/mapPicker/orderTracking 底部栏均为 `bottom: 0` 沉底 ✓
- 司机端 workbench/orderPool/orderExecute 无底部悬浮元素 ✓
- driver example 页为未注册模板残留，忽略 ✓

---

## 第十一轮：首页地址状态丢失 + 车型图标染色（2026-08-02）

### 问题一：选择装货地后下单报"请填写服务地点"、交换地址被清空（已修复）

- 现象：选完装货地后 onCallCar 提示"请填写服务地点"；交换地址后起终点全空
- 根因：地址状态在 onShow 时被 store 旧数据干扰——`getOrderData()` 优先返回 `orderFormData`（完整旧表单），而 `selectLocation` 只更新 `KEYS.FROM_ADDRESS/TO_ADDRESS` 单字段；store 残留旧表单时新地址"隐身"，`restoreOrderData` 无条件覆盖页面状态
- 修复（三重加固）：
  1. `orderStore.setOrderData`：地址变更时同步合并进 `orderFormData`（getOrderData 永远读到最新地址）
  2. `home.restoreOrderData`：**仅在页面当前地址为空时**才从 store 恢复（绝不覆盖刚选的地址）
  3. `onSwapAddress`：交换后同步 store（防止后续 onShow 用旧数据回滚）

### 问题二：车型弹层图标被蓝色色块覆盖（已修复）

- 现象：选择车型时图标被蓝色色块盖住
- 根因：`.veh-ico.is-active` 的**染色 filter 应用在容器上**（容器含灰色背景），filter 把整个背景色块也染成蓝色
- 修复：filter 改为作用在图标本身（`.veh-item.is-on .veh-ico-img`），容器保持独立选中态样式（白色底+投影）；WXML 清理失效的 is-active 类

---

## 第十二轮：首页真实地图 + 环境配置持久化（2026-08-02）

### 首页接入真实 `<map>` 组件

- 概念：`<map>` 原生组件无需 Key（底图微信提供）；Key 仅用于 WebService API（逆地址解析/搜索/路线规划）
- 实现：home 页 map-hero 的 CSS 装饰替换为 `<map>`（show-location 蓝点 + enable-poi + 当前位置 marker），定位后更新坐标/气泡/标记；点击地图重新定位
- 图钉气泡/提示浮标 z-index:3 覆盖在 map 之上（同层渲染）

### 新建 `docs/环境配置.md`（持久化）

- 集中存放：双端 AppID、云环境 ID（含环境共享参数）、腾讯地图 Key `65OBZ-F5SCQ-SRI5G-2BTUO-C2HK2-NUBYO`
- 地图接入指南：`<map>` 组件（免 Key）/ WebService（需 Key，统一走 `utils/map.js` 封装）/ `wx.openLocation`（免 Key）
- 新页面接入步骤 + 合法域名/授权/配额注意事项
- 已在 `AGENTS.md` P0 必读清单登记

---

## 第十三轮：地图业务全景分析与链路补齐（2026-08-02）

### 地图业务全景（是否刚需腾讯地图）

| 业务 | 现状 | 实现 | 刚需腾讯地图？ |
|------|------|------|---------------|
| 首页地图 Hero 显示定位 | ✅ 已接入真实 `<map>` + 定位 | `home.js loadCurrentLocation` | 否（`<map>` 原生免 Key；逆地址解析需 Key 已接） |
| 下单选点（mapPicker） | ✅ 完整 | `<map>` + `searchPlaces` + `reverseGeocode` | 搜索/逆解析需 Key（已接） |
| 下单距离计算 | ✅ | `map.calculateRoute` / `calculateDistance` | 路线规划需 Key（已接） |
| 订单跟踪地图 | ✅ | `<map>` + markers + polyline + 5s 轮询 | 否 |
| **司机实时位置展示** | ⚠️ 链路缺失（司机不持续上报） | **本轮补齐**：登录授权→上报→30s 定时 | 否（`wx.getLocation` 免 Key） |
| **货源大厅按距离匹配** | ⚠️ 之前按订单里程排序 | **本轮补齐**：司机位置→装货点真实距离（前端+云端双实现） | 否 |
| **系统派单** | ❌ 不存在（纯抢单模式） | 演示定位：货源大厅"近单优先"（云端排序）已实现；自动派单推送不做（符合求职项目） | 否 |

### 本轮补齐的链路

1. **司机端定位授权闭环**（workbench）：登录后 onShow 触发 `wx.getLocation` 授权 → 成功即上报云端（driver-status.updateLocation）→ 被拒引导 `openSetting`；缓存坐标供全局复用
2. **在线持续定位**：goOnline 携带坐标 + 上线后 30s 定时上报；下线/离开页面停止
3. **货源大厅真实距离**（orderPool）：读司机位置 → Haversine 计算到每单装货点距离 → "路程近"按真实距离排序（无定位时订单里程兜底）
4. **云端距离匹配**（driver-order.getAvailableOrders）：服务端同样计算 `driverDistanceKm` 并升序返回（近单优先），两套计算一致

### 业务漏洞/不完整分析结论

- **已闭环**：定位授权→上报→展示（司机端→用户端 tracking）；距离计算→排序（货源匹配）
- **有意不做（符合求职定位）**：自动派单推送（订单→最近司机）、订单执行中的轨迹回放（已由打卡状态机代替）、司机端真实地图（CSS 模拟 + openLocation 够用）
- **依赖提醒**：用户端跟踪页司机位置、货源"距您 Xkm"均依赖司机端授权定位——拒绝授权的司机看不到距离排序（自动兜底订单里程，不报错）

---

## 第十四轮：大版本缺陷修复（2026-08-02）

### ① 用户端位置轮询刷屏 500（已修复）
- 根因：location 云函数 `driver_locations.doc(driverId).get()` 对不存在文档抛异常 → 每次 5s 轮询报 500 刷屏
- 修复：改用 `where({driverId}).limit(1)` 查询（不存在返回空不抛错）；前端轮询日志降噪为 log

### ② 订单完成后工作台幽灵订单（已修复）
- workbench `loadCurrentOrder`：云端返回 completed/cancelled 订单视为无当前订单（防御本地缓存残留）

### ③ 平台抽成（websearch 核实，已实现）
- 货拉拉综合抽佣率 ~10.9%（2025 官方，单笔封顶 100 元）→ 演示取 10%
- `pricingRules` 加 `platformFeeRate: 0.1`；`completeOrder` 司机收入 = 运费 × 90%（平台费 = 运费 × 10%）
- 司机端展示全面改为**到手价**：货源大厅卡片/抢单弹窗（云端 `driverIncome` 字段）、工作台当前订单卡（×0.9）
- 用户端支付金额不变（用户支出 = 运费原价）

### ④ 在线时长真实计时（已实现）
- goOnline 写 `onlineStartAt`；goOffline 累计当日秒数到 `driver_stats.onlineDuration`；getTodayStats = 已累计 + 本次上线至今 → 工作台"在线时长"不再恒 0

### ⑤ 自动派单（已实现，演示版）
- `order.pay` 成功后 `autoAssignDriver`：在线 + 认证 + 车型匹配 + 无进行中订单 → 按司机位置到装货点距离升序 → 指派最近司机（订单 accepted + 通知司机）
- 无在线司机 → 保持 matching 进货源大厅抢单
- 司机端：上线后 20s 轮询 `loadCurrentOrder` 接收派单
- 回答用户疑问：**此前司机端确实无定位、无派单**；本轮已补定位上报链路（第十三轮）+ 派单（本轮），派单距离基于 driver_locations

### ⑥ 搬运工场景修正
- 取消起终点：home 卸货地/交换按钮 porter 时隐藏（服务地址即装货地）；confirmOrder 隐藏终点
- 任务卡片修复：task-scroll 显式高度 + task-grid `min-width: max-content`（防卡片塌陷不显示）

### ⑦ 搬家服务可选车型
- 去掉"固定微面"：搬家场景可点选车型（复用车型弹层）
- 计费：套餐一口价 + 车型差价（相对微面 30 元），前端 confirmOrder 与云端 recalcPrice 同步实现

### ⑧ orderExecute 加固
- 四个打卡节点全部加二次确认（到达装货/开始运输/到达卸货/完成订单），杜绝一路点完
- **货主姓名 bug**：getCurrentOrder 曾把装货地址当货主名（`fromAddress.name`）→ 改为查 users 表取昵称，兜底"货主"

### ⑨ 样式/图片
- 确认页 car.png 改 aspectFit（widthFix 塌陷风险）
- orderList 地点区改中性底、司机区保持蓝色调（视觉区分）

### 部署清单（需重新上传）

| 云函数 | 改动 |
|--------|------|
| custom/order | 自动派单 + move 车型差价 |
| custom/location | getDriverLocation where 查询 |
| custom/initDatabase | pricingRules 加 platformFeeRate（重部署后重跑 init） |
| driver/driver-order | 抽佣 + 货主姓名 + driverIncome |
| driver/driver-status | 在线时长计时 |

---

## 第十五轮：统计互相覆盖 + 星星偏移（2026-08-02）

### ① 今日完成/今日收入清空为 0 + 在线时长丢失（同根因，已修复）

- 根因：`driver_stats` 用 **`.set()` 整文档覆盖**写入——`completeOrder` set（orderCount/income）与 `goOffline` set（onlineDuration）**互相清空**：司机下线后今日完成/收入归 0；完成订单后在线时长归 0
- 修复：统一为**字段级 upsert**（`upsertDriverStats`）：
  - 已存在文档 → `update` + `_.inc`（字段级累加）
  - 不存在 → `set` 完整结构（orderCount/income/onlineDuration 全默认 0）
  - 应用于 driver-order.completeOrder 与 driver-status.goOffline 两处

### ② 在线时长不及时/不增加（已修复）

- 根因：工作台 `loadStats` 仅在 onShow 调用，页面停留期间数字不刷新
- 修复：上线后启动 60s 定时刷新统计（`startStatsRefresh`），下线/离开页面停止；云端 `getTodayStats` 本就按当前时间计算本次会话时长，刷新即更新

### ③ 评价星星偏移 N+1（已修复）

- 现象：点第 4 颗亮 5 颗、点第 3 颗亮 4 颗、点第 1 颗亮 2 颗
- 根因：上轮只把点击值改为 `star + 1`（1-5），**高亮条件未同步**——`ratings >= star`（star 为 0-4）导致评分 N 时亮 N+1 颗
- 修复：高亮条件改为 `star < ratings[item.key]`（评 4 分亮 0-3 四颗 ✓），class 与 image 两处同步

### 部署提醒

- driver/driver-order、driver/driver-status 需重新部署（stats upsert）

---

## 第十六轮：vue-custom（uni-app Vue3 用户端）新建（2026-08-02）

### 目标与约束

- 新建 `vue-custom/`：货拉拉用户端的 **uni-app Vue3 版**（原生版在 `custom/`，**未改动原文件**）
- 云函数**不复制**：复用原云环境 `cloud1-d7gd75mqs954fdf5b`，`wx.cloud.callFunction` 直接调用原云函数

### 完成内容

| 模块 | 说明 |
|------|------|
| 骨架 | manifest.json（AppID/云环境/定位权限）、pages.json（15 页 + tabBar）、main.js、App.vue（globalData + 全局 CSS 变量）、vite.config、package.json |
| utils | request.js（cloudCall/authCloudCall 契约对齐）、toast、price（转 ESM）、map（uni.request 版腾讯地图封装）、eventBus、orderStatusConfig、store/orderStore（uni.storage + 订阅） |
| 资源 | assets → static（icons/images/tab 全量复制） |
| 组件 | custom-navbar（easycom 自动注册，状态栏适配 + 返回兜底） |
| 页面 | **15 页全部转换**：login/home/confirmOrder/payment/orderList/orderTracking/orderDetail/messages/profile/coupon/address(+edit)/evaluation/chat/mapPicker |

### 适配要点（README 已记录）

- WXML→Vue：v-if/v-for/@tap/传参；wx.*→uni.*（wx.cloud 保留）
- 修复过的 bug 全部在转换中保留：支付 createPayment 两步、move 套餐价+车型差价、星星 N+1 修复、feeLabel 按 paymentStatus、匹配遮罩返回、消息 link 跳转、折扣券显示、评价传参 `_id || id`、搬运工单地址、地址 selectLocation 回传
- 已知待完善：仅 MP-WEIXIN 端可用云函数（H5/APP 需 Mock）；evaluation 图片上传用 wx.cloud.uploadFile（小程序端）

### 运行

```bash
cd vue-custom && npm install && npm run dev:mp-weixin
# 微信开发者工具导入 dist/dev/mp-weixin（AppID wxc58e12c804b8411f）
```
