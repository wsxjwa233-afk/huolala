# 项目上下文 - 交互体验标准

> 本文档记录项目中统一的交互标准，包括状态管理、错误处理、页面通信等。
> 最后更新：2026-07-31

---

## ⚠️ 项目定位（必须遵守）

> **本项目是求职项目，所有功能开发必须服务于"能跑通、可演示、面试能讲"的目标。**

### 禁止深入开发的功能

以下功能只需完成 UI + Mock，不做真实实现：

| 功能 | 做法 | 原因 |
|------|------|------|
| 优惠券 | UI 完成 + 硬编码数据 | 面试不考细节 |
| 钱包提现 | 模拟回调，流程走通 | 需要商户号 |
| 实时位置追踪 | 演示模式 | 面试不考实现 |
| 地址管理 | Storage 存储 | 够用即可 |
| 消息推送 | 基本实现 | 不做复杂 IM |

### 永远不做的功能

- 运营管理后台
- 企业用户能力
- 发票系统
- 真实支付商户接入
- 人脸活体认证
- 活动优惠券系统

### 决策规则

加功能前问自己：
1. **面试会被问到这个吗？** → 否：不做
2. **30 分钟能完成吗？** → 否：拆分或放弃
3. **删掉能演示吗？** → 否：必须保留

---

## 1. 状态管理

### 1.1 全局状态
- 使用 `app.globalData` 存储跨页面共享的临时状态
- 关键字段：`openid`、`isLoggedIn`、`currentOrder`、`pendingOrderData`

### 1.2 持久化存储
- 使用 `wx.getStorageSync` / `wx.setStorageSync` 存储需要持久化的数据
- 示例：用户信息、订单列表、选中优惠券

### 1.3 事件驱动通信
使用 `utils/eventBus.js` 实现页面间通信：

```javascript
const { emit, on, off, EVENTS } = require('../../utils/eventBus');

// 定义的事件列表
const EVENTS = {
  ORDER_STATUS_CHANGED: 'order:statusChanged',
  ORDER_CREATED: 'order:created',
  ORDER_CANCELLED: 'order:cancelled',
  ORDER_COMPLETED: 'order:completed',
  ADDRESS_SELECTED: 'address:selected',
  COUPON_SELECTED: 'coupon:selected',
  COUPON_CLEARED: 'coupon:cleared',
  USER_LOGIN: 'user:login',
  USER_LOGOUT: 'user:logout'
};
```

**使用示例：**
```javascript
// 页面 A：发送事件
const { emit, EVENTS } = require('../../utils/eventBus');
emit(EVENTS.ORDER_CREATED, orderData);

// 页面 B：订阅事件（onLoad 中）
on(EVENTS.ORDER_CREATED, (data) => {
  console.log('收到新订单', data);
});

// 页面 B：取消订阅（onUnload 中）
off(EVENTS.ORDER_CREATED, subscriptionId);
```

---

## 2. 错误处理

### 2.1 统一错误码

定义在 `utils/request.js` 中：

```javascript
const ERROR_CODES = {
  NETWORK_ERROR: { code: -1, message: '网络连接失败，请检查网络' },
  SERVER_ERROR: { code: 500, message: '服务器繁忙，请稍后重试' },
  TIMEOUT: { code: 408, message: '请求超时，请重试' },
  NOT_LOGGED_IN: { code: 401, message: '请先登录' },
  ORDER_NOT_FOUND: { code: 2002, message: '订单不存在' },
  ORDER_CANNOT_CANCEL: { code: 2003, message: '当前状态无法取消订单' },
  INVALID_PARAMS: { code: 400, message: '参数错误' }
};
```

### 2.2 统一提示工具

使用 `utils/toast.js` 替代散落的 `wx.showToast`：

```javascript
const toast = require('../../utils/toast');

toast.success('操作成功');      // 成功（绿色勾）
toast.error('操作失败');       // 失败（红色叉）
toast.info('提示信息');        // 信息提示
toast.warning('警告信息');      // 警告
toast.loading('加载中...');     // 加载中
toast.hideLoading();           // 关闭加载
toast.short('短提示');         // 短提示
```

---

## 3. 价格计算

### 3.1 统一价格计算

使用 `utils/price.js` 中的 `calcPrice` 函数：

```javascript
const price = require('../../utils/price');

const pricing = price.calcPrice({
  service: 'haul',           // 'haul' | 'move' | 'porter'
  vehicle: vehicleData,       // 车辆信息
  movePkg: { price: 288 },   // 搬家套餐
  porterTask: { price: 80 }, // 搬运任务
  extras: [{ id: 'share', fee: 10, on: true }]  // 附加服务
});

// 返回结果
// { start: 30, mile: 20, extra: 10, coupon: 0, total: 60 }
```

### 3.2 价格字段说明

| 字段 | 说明 |
|------|------|
| `start` | 起步价 |
| `mile` | 里程费 |
| `extra` | 附加服务费 |
| `coupon` | 优惠券抵扣 |
| `total` | 总价（最终支付金额）|

---

## 4. 页面刷新策略

### 4.1 订单列表刷新规则

| 场景 | 刷新方式 |
|------|----------|
| 从跟踪页返回 | 使用 EventBus 自动更新 |
| 从详情页返回 | 使用 `onShow` 重新加载 |
| 手动下拉刷新 | `onPullDownRefresh` |
| 列表内取消订单 | 本地更新 + toast 提示 |

### 4.2 状态变更通知

订单状态变更时，通过 EventBus 通知相关页面：

```javascript
// 订单跟踪页 - 状态变更时
emit(EVENTS.ORDER_STATUS_CHANGED, { orderNo, newStatus });

// 订单列表页 - onLoad 中订阅
on(EVENTS.ORDER_STATUS_CHANGED, ({ orderNo, newStatus }) => {
  // 更新本地存储中的订单状态
  this.updateLocalOrderStatus(orderNo, newStatus);
  this.loadOrders();
});
```

---

## 5. 云函数请求规范

### 5.1 请求封装

使用 `utils/request.js` 中的封装：

```javascript
const { cloudCall, authCloudCall } = require('../../utils/request');

// 普通请求
const result = await cloudCall('order', {
  action: 'create',
  data: orderData
});

// 带身份校验的请求
const result = await authCloudCall('order', {
  action: 'getList'
}, {
  showError: true,        // 是否显示错误提示（默认 true）
  showLoading: true,     // 是否显示加载中（默认 true）
  errorHandler: (err) => {
    // 自定义错误处理
  }
});
```

### 5.2 响应格式

云函数返回格式：
```javascript
// 成功
{ code: 0, data: {...}, message: 'success' }

// 失败
{ code: 400, data: null, message: '参数错误' }
```

---

## 6. 代码规范

### 6.1 提示文案规范

| 场景 | 推荐文案 |
|------|---------|
| 成功 | `操作成功`、`已完成`、`已保存` |
| 失败 | `操作失败`、`请重试` |
| 警告 | `确认取消？`、`此操作不可逆` |
| 必填项 | `请填写{字段名}` |
| 选择项 | `请选择{内容}` |

### 6.2 按钮禁用状态

用户操作按钮时，需同时满足：
1. 输入项已填写
2. 按钮未处于 loading 状态
3. 添加防抖（可使用 `data-submitting` 状态标记）

---

## 7. 待优化项

- [ ] 添加请求防抖（防止重复提交）
- [ ] 页面状态恢复（从详情页返回保持滚动位置）
- [ ] 错误码完善（与后端对齐）
- [ ] 添加操作日志（关键操作记录）

---

## 8. 参考文件

| 文件 | 说明 |
|------|------|
| `utils/eventBus.js` | 事件总线 |
| `utils/toast.js` | 统一提示 |
| `utils/request.js` | 请求封装 |
| `utils/price.js` | 价格计算 |
| `utils/navigation-state.js` | 页面状态传递 |

---

## 9. 项目状态（自动更新）

### 9.0 已知的特殊情况

| 情况 | 说明 | 解决方案 |
|------|------|----------|
| 中文路径 | 项目路径 `e:\java学习\` 含中文 | Glob 工具无法使用，用 Shell/dir 代替 |
| tabBar 图标 | 8 张图标已存在于 `miniprogram/assets/tab/` | 勿用 Glob 判断，假设已存在 |

### 9.1 功能完成情况

#### 用户端页面
| 页面 | 状态 | 路径 |
|------|------|------|
| 登录页 | ✅ 完成 | pages/login/login |
| 首页 | ✅ 完成 | pages/home/home |
| 订单确认 | ✅ 完成 | pages/confirmOrder/confirmOrder |
| 订单跟踪 | ✅ 完成 | pages/orderTracking/orderTracking |
| 订单列表 | ✅ 完成 | pages/orderList/orderList |
| 订单详情 | ✅ 完成 | pages/orderDetail/orderDetail |
| 支付页 | ✅ 完成 | pages/payment/payment |
| 评价页 | ✅ 完成 | pages/evaluation/evaluation |
| 个人中心 | ✅ 完成 | pages/profile/profile |
| 地址管理 | ✅ 完成 | pages/address/address |

#### 云函数
| 云函数 | 状态 | 说明 |
|--------|------|------|
| initDatabase | ✅ 完成 | 数据库初始化 |
| login | ✅ 完成 | 用户登录 |
| order | ✅ 完成 | 订单管理（创建/查询/取消/更新） |
| address | ✅ 完成 | 地址管理 |
| coupon | ✅ 完成 | 优惠券管理 |
| payment | ✅ 完成 | 支付（Mock） |
| message | ✅ 完成 | 消息通知 |
| evaluation | ✅ 完成 | 评价管理 |
| location | ✅ 完成 | 位置服务 |
| wallet | ✅ 完成 | 钱包收入 |
#### 司机端云函数
| 云函数 | 状态 | 说明 |
|--------|------|------|
| login-driver | ✅ 完成 | 司机登录 |
| driver-status | ✅ 完成 | 在线状态、今日统计 |
| driver-order | ✅ 完成 | 货源大厅、抢单、订单执行 |
| driver-income | ✅ 完成 | 收入统计、明细、趋势 |

#### 司机端页面
| 页面 | 状态 | 说明 |
|------|------|------|
| 登录页 | ✅ 完成 | pages/login/login |
| 工作台 | ✅ 完成 | pages/workbench/workbench |
| 货源大厅 | ✅ 完成 | pages/orderPool/orderPool |
| 订单执行 | ✅ 完成 | pages/orderExecute/orderExecute |
| 收入明细 | ✅ 完成 | pages/income/income（已接 driver-income 云函数） |
| 个人中心 | ✅ 完成 | pages/profile/profile |
| 车辆管理 | ✅ 完成 | pages/vehicle/vehicle（2026-08-02 新增） |

> ⚠️ `quickstartFunctions` 仅在未注册的模板页面中被引用，不影响实际功能。`pages/index` 和 `pages/example` 为云开发模板自带页面，未注册到 app.json，可忽略。

### 9.2 进行中的变更

> `openspec/changes/archive/` 目录当前为空，无已归档的变更。

### 9.3 待完成任务
