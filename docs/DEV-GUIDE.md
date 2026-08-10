# 货拉拉小程序 - 开发指南

> 本文档是小程序开发的详细规范和模板参考。

---

## 1. 微信小程序平台规范（强制）

### 1.1 页面拆分规则

**禁止**：
- 不要为多页面应用构建单页状态机
- 不要把 Web `Header` 复制到每个页面做假顶部导航
- 不要把 Web `BottomNav` 复制进 WXML

**必须**：
- Web 路由中的一级 route 应该是小程序页面
- 可被分享、回退、直接进入的 screen 应该是小程序页面
- 每个页面必须有独立目录和 `.json` 配置

### 1.2 顶部导航规则

**默认**：使用小程序原生导航栏，页面标题写入 `.json`

```json
{
  "navigationBarTitleText": "页面标题"
}
```

**例外**：只有用户明确要求完全自定义顶部视觉时，才使用自定义导航（需设置 `"navigationStyle": "custom"` 并处理状态栏高度）。

### 1.3 底部导航规则

**必须**：Web 原型中的底部主导航组件必须转换成 `app.json tabBar`

**禁止**：
- 创建 `components/bottom-nav`
- 在 `pages/*` 里创建全局底部导航 WXML
- 使用 `position: fixed` 的底部主导航

### 1.4 页面跳转 API

| 目标 | API | 传参方式 |
|------|-----|----------|
| 普通页面 | `wx.navigateTo` | URL query |
| tabBar 页面 | `wx.switchTab` | 禁止 URL query |
| 替换当前页 | `wx.redirectTo` | URL query |
| 返回 | `wx.navigateBack` | - |

**注意**：`wx.switchTab` 不能携带 query 参数，需要使用 storage 或全局状态传递。

### 1.5 跨 tab 状态传递

推荐使用 `utils/navigation-state.js`：

```javascript
// utils/navigation-state.js
let pendingState = null;

function setPendingState(value) {
  pendingState = value;
  wx.setStorageSync('nav_state', value);
}

function popPendingState() {
  let value = pendingState;
  if (!value) {
    value = wx.getStorageSync('nav_state');
    wx.removeStorageSync('nav_state');
  }
  pendingState = null;
  return value;
}

module.exports = { setPendingState, popPendingState };
```

### 1.6 安全区规范

| 页面类型 | padding-bottom |
|----------|---------------|
| tabBar 页面 | `calc(156rpx + env(safe-area-inset-bottom))` |
| 固定底部操作栏 | `calc(176rpx + env(safe-area-inset-bottom))` |

### 1.7 资源规范

- `tabBar` 图标**必须**是本地文件
- 图标尺寸建议：`81x81` PNG
- 每个 tab 需要普通态和选中态两张图标

### 1.8 验收清单

```
[ ] app.json 声明了所有页面
[ ] app.json tabBar 只包含主入口页面（2-5项）
[ ] 每个页面都有独立目录和 .json 标题
[ ] WXML 中不存在假的全局底部导航
[ ] 不存在重复的假顶部导航
[ ] tab 页面使用 wx.switchTab
[ ] 非 tab 页面使用 wx.navigateTo / wx.redirectTo
[ ] tabBar 图标是本地资源
[ ] tab 页面有安全区 padding
[ ] 微信开发者工具能编译并跑通
```

---

## 2. 目录结构规范

### 2.1 整体目录结构

```
e:\Project\huolala\
├── custom/                    # 用户端（货主端）
│   ├── cloudfunctions/        # 用户端云函数
│   │   ├── login/           # 用户登录
│   │   ├── order/           # 订单管理
│   │   ├── payment/        # 支付（Mock）
│   │   ├── initDatabase/    # 数据库初始化
│   │   └── ...
│   └── miniprogram/         # 用户端小程序
│
├── driver/                   # 司机端
│   ├── cloudfunctions/       # 司机端云函数（仅 login-driver + quickstartFunctions）
│   ├── miniprogram/         # 司机端小程序（页面待实现）
│   └── prototype/            # 司机端 HTML 原型
│
├── docs/                     # 文档
├── SPEC.md                   # 产品需求文档
├── DESIGN.md                 # 设计规范
└── AGENTS.md                 # Agent 行为规范
```

**注意**：两个端共享同一个云数据库环境。

### 2.2 云函数目录结构

```
cloudfunctions/[functionName]/
├── index.js                # 云函数入口（必须）
├── package.json            # 依赖配置
├── config.json             # 云函数配置
└── [otherFiles]           # 其他模块文件
```

### 2.3 页面目录结构

```
pages/[pageName]/
├── index.js                # 页面逻辑
├── index.wxml              # 页面结构
├── index.wxss              # 页面样式
└── index.json              # 页面配置
```

---

## 3. 代码命名规范

### 3.1 文件命名

| 类型 | 规范 | 示例 |
|------|------|------|
| 云函数 | 小写下划线分隔 | `create_order`, `get_order_list` |
| 页面 | 小写下划线分隔 | `order_detail`, `driver_home` |
| 组件 | 小写下划线分隔 | `order_card`, `vehicle_selector` |
| 工具类 | 小写下划线分隔 | `request.js`, `date_utils.js` |
| 配置类 | 小写下划线分隔 | `api_config.js`, `constants.js` |

### 3.2 变量命名

| 类型 | 规范 | 示例 |
|------|------|------|
| 普通变量 | 小驼峰 | `orderId`, `userName`, `isLoading` |
| 常量 | 全大写下划线 | `ORDER_STATUS`, `MAX_FILE_SIZE` |
| 布尔变量 | is/has/can 前缀 | `isOnline`, `hasPermission` |
| 数组 | 复数名词 | `orderList`, `goodsList` |
| 对象 | 名词 | `orderInfo`, `driverInfo` |

---

## 4. 数据库设计

### 4.1 用户集合 (users)

```javascript
{
  _id: "String",
  openid: "String",           // 微信 openid
  unionid: "String",           // 微信 unionid（可选）
  nickname: "String",          // 昵称
  avatar: "String",            // 头像 URL
  phone: "String",             // 手机号（脱敏存储）
  role: "shipper",            // 角色：shipper
  defaultAddress: Object,      // 默认地址
  couponCount: Number,         // 优惠券数量
  createTime: Date,
  updateTime: Date
}
```

### 4.2 司机集合 (drivers)

```javascript
{
  _id: "String",
  openid: "String",
  name: "String",              // 姓名
  phone: "String",
  avatar: "String",
  idCardNo: "String",          // 身份证号（加密存储）
  idCardFront: "String",       // 身份证正面照
  idCardBack: "String",        // 身份证背面照
  driverLicense: "String",     // 驾驶证
  driverLicenseNo: "String",
  faceVerified: Boolean,        // 人脸认证状态
  status: "pending|approved|rejected",  // 认证状态
  rating: Number,              // 评分 4.0-5.0
  behaviorScore: Number,        // 行为分 0-1000
  onlineStatus: "online|offline|resting",  // 在线状态
  currentOrderId: String,       // 当前执行中的订单
  todayStats: {                 // 今日统计
    onlineDuration: Number,     // 在线时长（秒）
    orderCount: Number,         // 完成订单数
    income: Number              // 今日收入
  },
  createTime: Date,
  updateTime: Date
}
```

### 4.3 车辆集合 (vehicles)

```javascript
{
  _id: "String",
  driverId: "String",
  plateNo: "String",           // 车牌号
  vehicleType: "String",        // 车型
  brand: "String",             // 品牌型号
  length: Number,              // 车厢长度（米）
  loadCapacity: Number,         // 载重（吨）
  volume: Number,              // 载货体积（立方米）
  licenseFront: "String",      // 行驶证正面
  licenseBack: "String",       // 行驶证背面
  vehiclePhoto: "String",       // 车辆照片
  status: "pending|approved|rejected",
  createTime: Date
}
```

### 4.4 订单集合 (orders)

```javascript
{
  _id: "String",
  orderNo: "String",           // 订单编号 HL202607290001
  userId: "String",            // 用户 ID
  driverId: "String",          // 司机 ID（接单后填充）

  // 订单类型
  serviceType: "haul|move|porter",  // 服务类型：拉货/搬家/搬运工
  vehicleType: "String",       // 车型要求

  // 地址信息
  fromAddress: {
    name: "String",
    phone: "String",
    province: "String",
    city: "String",
    district: "String",
    detail: "String",
    lat: Number,
    lng: Number
  },
  toAddress: { ... },

  // 预约时间
  bookTime: Date,
  isImmediate: Boolean,

  // 货物信息
  goods: [{
    name: "String",
    quantity: Number,
    weight: Number,
    volume: Number
  }],
  goodsRemark: "String",

  // 费用信息
  pricing: {
    start: number,      // 起步价
    mile: number,       // 里程费
    extra: number,      // 附加服务费
    coupon: number,     // 优惠券抵扣
    total: number       // 总价
  },

  // 状态
  status: "pending|paid|matching|accepted|arriving|loading|transporting|arrived|completed|cancelled",
  statusLogs: [{
    status: "String",
    time: Date,
    remark: "String"
  }],

  // 支付信息
  paymentMethod: "wechat|alipay|cash",
  paymentStatus: "unpaid|paid|refunded",

  // 评价
  evaluation: {
    serviceAttitude: Number,
    transportSpeed: Number,
    goodsProtection: Number,
    content: "String",
    images: [],
    isAnonymous: Boolean,
    createTime: Date
  },

  distance: Number,
  estimateTime: Number,

  createTime: Date,
  updateTime: Date
}
```

### 4.5 订单状态流转

```
用户视角:
  pending → paid → matching → accepted → arriving → loading → 
  transporting → arrived → completed

司机视角:
  pending抢单 → accepted接单 → arriving前往 → loading装货 → 
  transporting运输 → arrived到达 → completed完成

异常流向:
  any → cancelled（用户取消/系统取消）
  accepted → cancelled（司机取消，需审核）
```

---

## 5. 云函数开发规范

### 5.1 云函数模板

```javascript
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const _ = db.command;

// 工具函数
const { SuccessModel, ErrorModel } = require('../utils/response');

// 云函数入口
exports.main = async (event, context) => {
  const { action, data } = event;

  try {
    switch (action) {
      case 'getList':
        return await getList(data);
      case 'getDetail':
        return await getDetail(data);
      case 'create':
        return await create(data);
      case 'update':
        return await update(data);
      default:
        return ErrorModel(404, '未知的操作类型');
    }
  } catch (err) {
    console.error(`[${action}] Error:`, err);
    return ErrorModel(500, err.message || '服务器错误');
  }
};

// 获取列表
async function getList(data) {
  const { page = 1, pageSize = 10, status } = data;

  const query = {};
  if (status) query.status = _.in(status);

  const skip = (page - 1) * pageSize;

  const [listResult, countResult] = await Promise.all([
    db.collection('orders')
      .where(query)
      .orderBy('createTime', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get(),
    db.collection('orders').where(query).count()
  ]);

  return SuccessModel({
    list: listResult.data,
    total: countResult.total,
    page,
    pageSize
  });
}

// 获取详情
async function getDetail(data) {
  const { id } = data;
  const result = await db.collection('orders').doc(id).get();

  if (!result.data || result.data.length === 0) {
    return ErrorModel(404, '订单不存在');
  }

  return SuccessModel(result.data[0]);
}

// 创建
async function create(data) {
  if (!data.fromAddress || !data.toAddress) {
    return ErrorModel(400, '地址信息不完整');
  }

  const orderNo = await generateOrderNo();
  const orderData = {
    ...data,
    orderNo,
    status: 'pending',
    createTime: new Date(),
    updateTime: new Date()
  };

  const result = await db.collection('orders').add({ data: orderData });
  return SuccessModel({ _id: result._id, orderNo });
}

// 更新
async function update(data) {
  const { id, ...updateData } = data;
  const result = await db.collection('orders').doc(id).update({
    data: { ...updateData, updateTime: new Date() }
  });

  if (result.stats.updated === 0) {
    return ErrorModel(404, '订单不存在或无需更新');
  }

  return SuccessModel({ updated: result.stats.updated });
}

// 辅助函数
async function generateOrderNo() {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `HL${dateStr}${random}`;
}
```

### 5.2 响应封装

```javascript
// cloudfunctions/utils/response.js

class ResponseModel {
  constructor(code, message, data = null) {
    this.code = code;
    this.message = message;
    this.data = data;
    this.timestamp = Date.now();
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      data: this.data,
      timestamp: this.timestamp
    };
  }
}

class SuccessModel extends ResponseModel {
  constructor(data, message = '操作成功') {
    super(0, message, data);
  }
}

class ErrorModel extends ResponseModel {
  constructor(code, message = '操作失败', data = null) {
    super(code, message, data);
  }
}

module.exports = { SuccessModel, ErrorModel };
```

### 5.3 云函数安全规范

```javascript
// 1. 必须的权限校验
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  const user = await db.collection('users').where({ openid }).get();
  if (!user.data || user.data.length === 0) {
    return ErrorModel(401, '用户未登录');
  }

  // 2. 参数校验
  if (!data.fromAddress || !data.toAddress) {
    return ErrorModel(400, '地址信息不完整');
  }

  // 3. 频率限制
  const cacheKey = `rate_limit:${openid}`;
  const cache = await cloud.cache.get(cacheKey);

  if (cache) {
    return ErrorModel(429, '请求过于频繁');
  }

  await cloud.cache.set(cacheKey, '1', { ttl: 60 });
};
```

---

## 6. 前端开发规范

### 6.1 全局配置 (app.js)

```javascript
App({
  globalData: {
    env: 'your-env-id',
    userInfo: null,
    openid: null,
    theme: getTheme(),

    vehicleTypes: [
      { id: 'small_van', name: '小型面包车', load: 500, volume: 2, basePrice: 30 },
      { id: 'medium_van', name: '中型面包车', load: 1000, volume: 4.5, basePrice: 56 },
      // ...更多车型
    ],

    serviceTypes: [
      { id: 'haul', name: '拉货', icon: 'cargo', desc: '纯货物运输' },
      { id: 'move', name: '搬家', icon: 'move', desc: '包含搬运服务' },
      { id: 'porter', name: '搬运工', icon: 'porter', desc: '仅需人工搬运' }
    ],

    orderStatus: {
      pending: { text: '待支付', color: '#F59E0B' },
      paid: { text: '已支付', color: '#3B82F6' },
      matching: { text: '匹配中', color: '#8B5CF6' },
      accepted: { text: '已接单', color: '#3B82F6' },
      arriving: { text: '前往中', color: '#3B82F6' },
      loading: { text: '装货中', color: '#3B82F6' },
      transporting: { text: '运输中', color: '#3B82F6' },
      arrived: { text: '已到达', color: '#10B981' },
      completed: { text: '已完成', color: '#10B981' },
      cancelled: { text: '已取消', color: '#9CA3AF' }
    }
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库');
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true
      });
    }
    this.checkLogin();
  },

  async checkLogin() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      this.globalData.openid = openid;
      await this.refreshUserInfo();
    }
  },

  async refreshUserInfo() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'user',
        data: { action: 'getInfo' }
      });
      if (result.result.code === 0) {
        this.globalData.userInfo = result.result.data;
      }
    } catch (err) {
      console.error('获取用户信息失败', err);
    }
  }
});
```

### 6.2 请求封装 (utils/request.js)

```javascript
const app = getApp();

function cloudCall(name, data = {}, showLoading = true) {
  return new Promise((resolve, reject) => {
    if (showLoading) {
      wx.showLoading({ title: '加载中...', mask: true });
    }

    wx.cloud.callFunction({
      name,
      data: { action: data.action || 'default', ...data },
      success: (res) => {
        wx.hideLoading();
        if (res.result.code === 0) {
          resolve(res.result.data);
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
          reject(res.result);
        }
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '网络请求失败', icon: 'none' });
        reject(err);
      }
    });
  });
}

function authCloudCall(name, data = {}) {
  if (!app.globalData.openid) {
    return Promise.reject({ code: 401, message: '未登录' });
  }
  return cloudCall(name, { ...data, openid: app.globalData.openid });
}

module.exports = { cloudCall, authCloudCall };
```

### 6.3 页面模板

```javascript
// pages/orderList/index.js
const { authCloudCall } = require('../../utils/request');

Page({
  data: {
    orderList: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false,
    refreshing: false,
    tabs: [
      { key: 'all', text: '全部' },
      { key: 'ongoing', text: '进行中' },
      { key: 'pending', text: '待支付' },
      { key: 'completed', text: '已完成' }
    ],
    currentTab: 'all'
  },

  onLoad(options) {
    if (options.tab) {
      this.setData({ currentTab: options.tab });
    }
  },

  onShow() {
    this.loadOrderList(true);
  },

  onPullDownRefresh() {
    this.loadOrderList(true);
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrderList(false);
    }
  },

  async loadOrderList(refresh = false) {
    if (this.data.loading) return;

    const page = refresh ? 1 : this.data.page;
    this.setData({ loading: true, refreshing: refresh });

    try {
      const result = await authCloudCall('order', {
        action: 'getList',
        page,
        pageSize: this.data.pageSize
      });

      const list = result.list || [];
      this.setData({
        orderList: refresh ? list : [...this.data.orderList, ...list],
        page: page + 1,
        hasMore: list.length >= this.data.pageSize,
        loading: false,
        refreshing: false
      });
    } catch (err) {
      this.setData({ loading: false, refreshing: false });
    }
  },

  goToDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/orderDetail/index?id=${id}` });
  }
});
```

---

## 7. 组件开发规范

### 7.1 组件结构

```
components/
└── orderCard/
    ├── index.js
    ├── index.wxml
    ├── index.wxss
    └── index.json
```

### 7.2 组件模板

```javascript
// components/orderCard/index.js
Component({
  properties: {
    order: { type: Object, value: {} },
    showActions: { type: Boolean, value: true },
    actions: { type: Array, value: ['detail', 'contact', 'cancel'] }
  },

  data: { orderStatus: {} },

  lifetimes: {
    attached() {
      this.setData({ orderStatus: getApp().globalData.orderStatus });
    }
  },

  methods: {
    onTap() {
      this.triggerEvent('tap', { order: this.properties.order });
    },

    onContact() {
      const { order } = this.properties;
      if (order.driver && order.driver.phone) {
        wx.makePhoneCall({ phoneNumber: order.driver.phone });
      }
    },

    onCopyOrderNo() {
      wx.setClipboardData({ data: this.properties.order.orderNo });
    }
  }
});
```

---

## 8. 地图与位置规范

```javascript
// 选择位置
wx.chooseLocation({
  success(res) {
    console.log(res.latitude, res.longitude, res.address);
  }
});

// 打开地图
wx.openLocation({
  latitude: lat,
  longitude: lng,
  name: '位置名称',
  address: '详细地址',
  scale: 18
});

// 获取当前位置
wx.getLocation({
  type: 'gcj02',
  success(res) {
    console.log(res.latitude, res.longitude);
  }
});
```

---

## 9. 价格计算规则

### 9.1 计价公式

```
总费用 = 起步价 + 里程费 + 附加服务费 - 优惠

里程费 = max(0, 实际里程 - 起步里程) × 单价
起步价包含里程：5公里
```

### 9.2 车型起步价

| 车型 | 起步价 | 起步里程 | 超出单价 |
|------|--------|----------|----------|
| 小型面包车 | ¥30 | 5km | ¥3/km |
| 中型面包车 | ¥56 | 5km | ¥4/km |
| 小型厢货 | ¥88 | 5km | ¥5/km |
| 中型厢货 | ¥128 | 5km | ¥6/km |
| 依维柯 | ¥108 | 5km | ¥5/km |
| 平板货车 | ¥168 | 5km | ¥7/km |
| 大货车 | ¥268 | 5km | ¥8/km |

### 9.3 附加服务费

| 服务项 | 计价方式 |
|--------|----------|
| 整车搬运 | ¥30 |
| 半车搬运 | ¥20 |
| 小件搬运 | ¥10 |
| 有电梯楼层 | ¥1/层 |
| 无电梯楼层 | ¥2/层 |
| 小推车 | ¥5/次 |
| 返程服务 | 里程费 × 40% |
| 高速费 | 凭票据实报 |
| 停车费 | 凭票据实报 |
| 等待费 | 超10分钟后 ¥0.5/分钟 |

---

## 10. Git 协作规范

### 10.1 分支命名

```
main                    # 主分支
develop                 # 开发分支
feature/[功能名称]       # 功能分支
fix/[问题描述]          # 修复分支
hotfix/[紧急修复]       # 热修复分支
```

### 10.2 Commit 规范

```
[feat] 新功能
[fix] 修复bug
[docs] 文档更新
[style] 代码格式
[refactor] 重构
[perf] 性能优化
[test] 测试相关
[chore] 构建/工具
```

---

**文档版本**: 1.0
**更新日期**: 2026-07-31
