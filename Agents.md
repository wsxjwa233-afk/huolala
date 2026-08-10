# 仿货拉拉小程序 - AI Agent 规范

> 本文档定义 AI Agent 的行为规范和项目背景知识。

---

## ⚠️ 项目定位约束（最重要，优先遵守）

> **本项目是求职项目，不是商业化项目。**
> **所有决策必须服务于"能跑通、可演示、面试能讲"的目标。**

### 永远不做（除非明确要求转为商业项目）

| 功能 | 原因 |
|------|------|
| 运营管理后台 | 求职面试不考 |
| 企业用户能力 | 求职面试不考 |
| 发票系统 | 求职面试不考 |
| 真实微信支付接入 | 需要商户号，演示用 Mock 即可 |
| 真实短信服务接入 | 需要资质，演示用固定验证码即可 |
| 人脸活体认证 | 需要插件，面试不考实现细节 |
| 活动优惠券系统 | 需要运营后台，UI + Mock 即可 |
| 完整的客服系统 | 求职面试不考 |

### 可简化（Mock + UI 即可）

| 功能　　　　 | 做法　　　　　　　　　 |
| --------------| ------------------------|
| 优惠券　　　 | UI 完成 + 硬编码数据　 |
| 钱包提现　　 | 模拟回调，流程走通即可 |
| 地址管理　　 | Storage 存储够用　　　 |
| 实时位置追踪 | 演示模式，展示思路即可 |

### 决策规则

每次加功能前，必须问自己：

1. **面试会被问到这个吗？** → 否：不做
2. **这个功能 30 分钟能完成吗？** → 否：拆分或放弃
3. **删掉这个功能项目能演示吗？** → 否：必须保留

---

## Agent skills

### Issue tracker

Issues live as markdown files in `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at root + `docs/adr/`. See `docs/agents/domain.md`.

---

## 🔥 CRITICAL: 工作前必须读取

> **在执行任何任务前，AI 必须读取以下文档：**

| 优先级 | 文档 | 作用 |
|--------|------|------|
| **P0** | `CONTEXT.md` | 项目核心概念、已完成功能、待办事项 |
| **P0** | `docs/DEV-GUIDE.md` | 开发规范、代码模板 |
| **P0** | `docs/接口规范.md` | 【新增】前后端字段命名规范、API 契约 |
| **P0** | `docs/环境配置.md` | AppID、云环境 ID、腾讯地图 Key 及地图接入指南 |
| **P1** | `docs/adr/*.md` | 架构决策记录 |
| **P1** | `.scratch/` | 待处理的 issues |

**禁止行为**：
- ❌ 在未读取 `docs/接口规范.md` 的情况下修改云函数
- ❌ 在未读取 `docs/云函数自检清单.md` 的情况下新增云函数 action
- ❌ 前端字段名与云函数返回不一致（先检查规范再开发）

---

## 1. 项目概述

### 1.1 项目简介

| 属性 | 值 |
|------|-----|
| 项目名称 | 货拉拉小程序 |
| 项目类型 | 微信小程序（云开发） |
| 目标用户 | 货主（用户端） |
| 核心功能 | 同城货运撮合平台（用户下单端） |

### 1.2 技术栈

| 类别 | 技术选型 |
|------|----------|
| 前端框架 | 原生小程序（WXML + WXSS + JS） |
| 后端服务 | 微信云开发（云函数、云数据库、云存储） |
| 地图服务 | 腾讯地图 SDK |
| 支付服务 | Mock 模拟（无需商户号） |

### 1.3 双端角色说明

```
货拉拉小程序
├── 用户端 (custom)
│ ├── 首页（下单入口）
│ ├── 订单确认与支付
│ ├── 订单跟踪
│ ├── 我的订单
│ └── 个人中心
└── 司机端 (driver)
 ├── 工作台
 ├── 货源大厅（抢单）
 ├── 预约单管理
 ├── 订单执行（履约打卡）
 ├── 收入与提现
 └── 认证中心
```

### 1.4 目录结构

```
e:\Project\huolala\
├── custom/                    # 用户端
│   ├── cloudfunctions/       # 用户端云函数（11个）
│   └── miniprogram/          # 用户端小程序
├── driver/                   # 司机端（开发中）
│   ├── cloudfunctions/       # 司机端云函数（login-driver + quickstartFunctions）
│   └── miniprogram/          # 司机端小程序（页面待实现）
└── docs/                     # 开发文档
```

---

## 2. 规范文档索引

| 文档 | 路径 | 说明 |
|------|------|------|
| 产品需求 | `SPEC.md` | 功能架构、业务流程 |
| 设计规范 | `DESIGN.md` | 视觉、交互规范 |
| 开发指南 | `docs/DEV-GUIDE.md` | 代码规范、模板 |
| Skills 指南 | `docs/SKILLS.md` | AI 工具使用规范 |
| 小程序技能 | `.cursor/skills/wechat-miniprogram-fullstack/SKILL.md` | 页面转换。禁用图标生成能力 |

---

## 3. AI Agent 行为规范

### 3.1 工作前必读

1. **读取项目规范**：开始工作前读取 `docs/DEV-GUIDE.md` 和 `docs/SKILLS.md`
2. **遵循平台规范**：微信小程序有严格的平台限制，详见 `docs/DEV-GUIDE.md` 第1章
3. **使用 Skills**：根据用户意图自动调用合适的 Skill

### 3.2 规划文件系统

> 为防止长会话中的上下文丢失和幻觉，采用持久化 Markdown 文件管理项目状态。

规划文件存放在项目根目录（需手动创建）：

| 文件 | 用途 | 更新时机 |
|------|------|----------|
| `task_plan.md` | 阶段计划、进度、决策 | 每个阶段完成后 |
| `progress.md` | 会话日志、测试结果 | 整个会话过程 |
| `findings.md` | 技术发现、解决方案 | 任何发现之后 |

**工作流程**：
1. 会话开始 → 读取上述文件
2. 执行任务
3. 阶段完成 → 更新 `task_plan.md`
4. 发现问题 → 记录到 `findings.md`
5. 会话结束 → 更新 `progress.md`

**关键规则**：
- 每执行 2 次工具调用后，保存关键发现
- 错误写入 `findings.md`
- 三次失败后向用户求助

---

## 4. 云数据库初始化

### 4.1 初始化云函数

使用 `initDatabase` 云函数初始化数据库：

```javascript
wx.cloud.callFunction({
  name: 'initDatabase',
  data: { action: 'initAll' }
});
```

### 4.2 初始化内容

- 创建所有集合
- 初始化优惠券数据
- 配置车辆类型
- 配置搬家套餐
- 配置搬运任务
- 配置计价规则

### 4.3 集合列表

> 共 17 个集合，由 `initDatabase` 云函数创建。

```javascript
const COLLECTIONS = [
  // 核心业务
  'users',       // 用户信息
  'drivers',     // 司机信息
  'vehicles',    // 车辆信息
  'orders',      // 订单信息
  'order_logs',  // 订单日志
  'coupons',     // 优惠券
  'addresses',   // 用户地址
  'messages',    // 消息通知
  'evaluations', // 评价记录
  'driver_stats', // 司机统计

  // 附加服务与钱包
  'service_configs',   // 附加服务配置
  'wallets',           // 司机钱包
  'bank_cards',        // 银行卡
  'withdraw_records',  // 提现记录
  'wallet_logs',       // 钱包日志
  'driver_income',     // 收入记录

  // 位置服务
  'driver_locations'    // 司机实时位置
];
```

---

## 15. CSS 选择器经验（2026-07-31）

### 15.1 小程序 image 元素样式选择器

**关键规则**：在小程序中，`image` 是行内元素，相当于 HTML 的 `<img>` 标签，而不是块级容器。

**错误写法**：
```css
/* ❌ 这表示 ".icon 里面的 image 元素"，但 image 本身就是 .icon */
.icon {
  width: 80rpx;
  height: 80rpx;
}
.icon image {
  width: 40rpx;  /* 这个选择器永远不生效 */
}
```

**正确写法**：图标尺寸直接设置在容器上
```css
/* ✅ image 元素就是 .icon，直接设置尺寸 */
.icon {
  width: 56rpx;
  height: 80rpx;
}
```

### 15.2 图标容器背景色

如果图标很小，不要给容器设置背景色，否则会露出灰白色方块：
```css
/* ❌ 小图标 + 背景色 = 灰白方块 */
.icon {
  width: 56rpx;
  height: 56rpx;
  background: var(--input-bg);  /* 会露出来 */
}

/* ✅ 移除背景色 */
.icon {
  width: 56rpx;
  height: 56rpx;
  /* 无背景色 */
}
```

### 15.3 建议的图标尺寸

| 图标类型 | 建议尺寸 |
|---------|---------|
| 服务类型图标 | 56rpx |
| 车型图标 | 56rpx |
| 功能入口图标 | 40-48rpx |
| 操作按钮图标 | 24-32rpx |

---

## 16. 图标资源管理规范（2026-08-01）


### 16.1 图标资源管理规范

**图标来源**：货拉拉项目使用 PNG 图标，存放在 `miniprogram/assets/` 目录。

**目录结构**：
```
miniprogram/assets/
├── tab/          # tabBar 图标（81×81 PNG 透明底）
│   ├── home.png / home-active.png
│   ├── orders.png / orders-active.png
│   ├── messages.png / messages-active.png
│   └── profile.png / profile-active.png
├── icons/        # 功能图标
│   ├── origin-marker.png  # 起点标记
│   ├── dest-marker.png    # 终点标记
│   └── car-marker.png     # 车辆标记
└── images/       # 其他图片资源
```

### 16.2 图标目录

图标统一存放在以下目录：

| 图标类型 | 目录 | 说明 |
|---------|------|------|
| tabBar 图标 | `miniprogram/assets/tab/` | 底部导航图标，必须 PNG 透明底 81×81 |
| 功能图标 | `miniprogram/assets/icons/` | 页面内功能图标 |

**tabBar 图标清单**（共 8 张）：
- `home.png` / `home-active.png` - 首页
- `orders.png` / `orders-active.png` - 订单
- `messages.png` / `messages-active.png` - 消息
- `profile.png` / `profile-active.png` - 我的

**功能图标命名规范**：
| 图标类型 | 文件命名 |
|---------|---------|
| 电话拨号 | `phone-blue.png` |
| 客服 | `headset.png` |
| 空状态 | `package.png` |
| 地图标记 | `origin-marker.png`、`dest-marker.png`、`car-marker.png` |

### 16.3 图标尺寸建议

| 图标类型 | 建议尺寸 |
|---------|---------|
| 服务类型图标 | 56rpx |
| 车型图标 | 56rpx |
| 功能入口图标 | 40-48rpx |
| 操作按钮图标 | 24-32rpx |

---

## 17. 接口开发规范

### 17.1 必读文档

| 文档 | 作用 |
|------|------|
| `docs/接口规范.md` | 字段命名规范、API 契约 |
| `docs/云函数自检清单.md` | 云函数开发检查项 |
| `miniprogram/utils/types.js` | 类型定义（订单、司机、钱包等） |

### 17.2 核心原则

**前后端字段必须一致**：
- ❌ 前端用 `item.amount`，后端存 `pricing.total`
- ✅ 前端用 `item.pricing.total`

**ID 参数必须兼容**：
```javascript
// 云函数中必须这样写
const orderId = data.orderId || data.id;
```

### 17.3 云函数开发流程

1. **查看 `docs/接口规范.md`** - 了解已有字段定义
2. **编写云函数** - 参考 `docs/云函数自检清单.md`
3. **自检** - 对照清单逐项检查
4. **测试** - 在云函数控制台测试
5. **部署** - 重新上传云函数
6. **验证** - 小程序端功能测试

### 17.4 常见错误

| 错误 | 后果 | 正确做法 |
|------|------|----------|
| 字段名不一致 | 显示空白 | 对照 `docs/接口规范.md` |
| ID 参数名不兼容 | 接口报错 | 用 `orderId \|\| id` |
| 没加 `await` | 返回 Promise | 确保每个 db 操作都 `await` |
| 没加 `try-catch` | 崩溃无提示 | 所有异步操作包裹 |

### 17.5 接口自检

每次修改云函数后，对照 `docs/云函数自检清单.md` 逐项检查，确保：
- 返回格式符合 `SuccessModel` / `ErrorModel`
- 字段名与 `docs/接口规范.md` 一致
- ID 参数兼容 `orderId` 和 `id`
- WXML 模板使用的字段在返回中存在

---

**文档版本**: 2.2
**更新日期**: 2026-08-01
