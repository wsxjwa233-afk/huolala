# 货拉拉小程序 - Material Design 3 设计规范 v3.0

> 项目：仿货拉拉小程序
> 版本：3.0（Material Design 3 深度定制版）
> 更新日期：2026-08-02
> 适用端：用户端（蓝色 tonal）/ 司机端（橙色 tonal）

---

## 1. 设计策略

### 1.1 为什么选择 MD3

| 目标 | MD3 的支撑 |
|------|-----------|
| 面试展示"工作量不小" | 完整 tonal 色彩系统 + 组件体系 + 动效规范，深度明显高于"简单配色" |
| 精致感 | 状态层（state layer）、tonal 表面（surface-container 五级）、强调缓动曲线 |
| 双端差异 | 用户端蓝 / 司机端橙，两端共用组件体系但色调不同 = 品牌策略可讲 |

### 1.2 双端品牌策略

```
用户端（custom）: 蓝色 tonal —— 信任、专业、冷静
  主色    #1A5ECB
  容器    #D8E2FF（浅蓝）
  表面    冷调中性（#F7F8FC）

司机端（driver）: 橙色 tonal —— 高效、收益、活力
  主色    #E45200
  容器    #FFDBC9（浅橙）
  表面    暖调中性（#FFF8F5）
```

面试话术：同一套 MD3 设计语言，通过换 tonal palette 实现双端品牌区分，
复用组件体系（按钮/卡片/chips 等全部用 token 驱动）。

---

## 2. 设计 Token（CSS 变量）

### 2.1 色彩（MD3 Tonal Palette）

**用户端（蓝色）**

| Token | 值 | 用途 |
|-------|-----|------|
| `--md-primary` | `#1A5ECB` | 主按钮、激活态 |
| `--md-on-primary` | `#FFFFFF` | 主色上的文字 |
| `--md-primary-container` | `#D8E2FF` | 次级按钮、选中卡片底 |
| `--md-on-primary-container` | `#001945` | 容器上的文字 |
| `--md-secondary` | `#565E71` | 辅助（标签选中态） |
| `--md-secondary-container` | `#DAE2F9` | Chips 选中底 |
| `--md-tertiary` | `#00696E` | 点缀色 |
| `--md-error` | `#BA1A1A` | 错误/危险 |

**司机端（橙色）**

| Token | 值 | 用途 |
|-------|-----|------|
| `--md-primary` | `#E45200` | 抢单、主操作 |
| `--md-primary-container` | `#FFDBC9` | 次级按钮底 |
| `--md-tertiary` | `#006875` | 收入/青绿点缀 |

### 2.2 中性表面（tonal surfaces）

MD3 核心概念：**用 5 级表面色阶替代单一白卡**。

| Token | 用户端 | 司机端 | 用途 |
|-------|--------|--------|------|
| `--md-surface` | `#F7F8FC` | `#FFF8F5` | 页面背景 |
| `--md-surface-container-lowest` | `#FFFFFF` | `#FFFFFF` | 卡片 |
| `--md-surface-container-low` | `#F0F1F7` | `#FFF1EA` | 次级容器（输入框底） |
| `--md-surface-container` | `#EBECF2` | `#F8EBE4` | 按压态 |
| `--md-surface-container-high` | `#E5E6EC` | `#F2E5DE` | 输入框、骨架底 |
| `--md-surface-container-highest` | `#DFE0E7` | `#ECDFD8` | 开关轨道 |

### 2.3 语义扩展色（业务补充）

| Token | 值 | 用途 |
|-------|-----|------|
| `--md-success` / `--md-success-container` | `#058755` / `#C8F2DB` | 完成、到账 |
| `--md-warning` / `--md-warning-container` | `#B25E00` / `#FFDCC2` | 待处理 |
| `--md-info` / `--md-info-container` | `#00639B` / `#CFE5FF` | 信息提示 |
| `--md-origin` / `--md-dest` | `#058755` / `#E55B00` | 起点绿/终点橙 |

### 2.4 字体刻度（MD3 Type Scale）

| Token | rpx | 用途 |
|-------|-----|------|
| `--text-display-sm` | 72rpx | 大数字 |
| `--text-headline-md` | 56rpx | 价格 |
| `--text-headline-sm` | 48rpx | 区块大标题 |
| `--text-title-lg` | 44rpx | 卡片标题 |
| `--text-title-md` | 32rpx | 列表标题 |
| `--text-body-lg` | 32rpx | 输入文字 |
| `--text-body-md` | 28rpx | 正文默认 |
| `--text-body-sm` | 26rpx | 注释 |
| `--text-label-md` | 24rpx | 标签 |
| `--text-label-sm` | 22rpx | 极小标签 |

价格数字统一用 `--font-mono` + `tabular-nums` 防止抖动。

### 2.5 圆角（MD3 Shape 适配小屏）

| Token | rpx | 用途 |
|-------|-----|------|
| `--radius-xs` | 8rpx | 标签、小按钮 |
| `--radius-sm` | 16rpx | 输入框 |
| `--radius-md` | 24rpx | 按钮 |
| `--radius-lg` | 32rpx | 卡片 |
| `--radius-xl` | 56rpx | 底部弹窗、hero 卡 |
| `--radius-full` | 9999rpx | 胶囊（按钮/chips） |

### 2.6 阴影（MD3 Elevation 轻量化）

| Token | 值 | 用途 |
|-------|-----|------|
| `--shadow-1` | `0 1px 2px rgba(25,27,32,0.08)` | 扁平元素 |
| `--shadow-2` | `0 2px 6px rgba(25,27,32,0.10)` | 卡片默认 |
| `--shadow-3` | `0 4px 12px rgba(25,27,32,0.12)` | 弹窗/下拉 |
| `--shadow-4` | `0 8px 24px rgba(25,27,32,0.14)` | 对话框 |
| `--shadow-brand` | 品牌色投影 | 主 CTA 按钮 |

### 2.7 动效（MD3 Emphasized Easing）

```
--ease-emphasized: cubic-bezier(0.2, 0, 0, 1);  // MD3 强调缓动
--ease-standard:   cubic-bezier(0.4, 0, 0.2, 1);
--duration-1: 100ms   // 按压反馈
--duration-2: 200ms   // 微交互
--duration-3: 300ms   // 弹窗/页面过渡
```

---

## 3. 组件体系

### 3.1 按钮（四层次）

| 组件 | 类名 | 场景 |
|------|------|------|
| Filled | `.md-btn--filled` | 主 CTA（品牌色 + 投影） |
| Tonal | `.md-btn--tonal` | 次级操作（container 底） |
| Outlined | `.md-btn--outlined` | 辅助操作 |
| Text | `.md-btn--text` | 弱操作 |

- 全部胶囊形（radius-full），高度 96rpx（48dp）
- 禁用态：opacity 0.38（MD3 规范）
- 按压：scale(0.97) + brightness 0.88（模拟 state layer）

### 3.2 卡片（三层级）

| 层级 | 类名 | 用途 |
|------|------|------|
| Elevated | `.md-card--elevated` | 默认卡片（shadow-2） |
| Outlined | `.md-card--outlined` | 需要描边的场景 |
| Filled | `.md-card--filled` | 输入区容器 |

### 3.3 Chips（MD3 三种）

- Filter Chip（`.md-chip--filter`）：未选中描边 / 选中 secondary-container
- Assist Chip（`.md-chip--assist`）：带图标辅助
- Input Chip（`.md-chip--input`）：已选可删

### 3.4 其他组件

| 组件 | 类名 | 说明 |
|------|------|------|
| 标签 | `.md-tag` + 语义修饰 | 状态标签（container 底） |
| 输入框 | `.md-input` | Filled：圆角顶 + 主色底线聚焦 |
| 列表 | `.md-list` / `.md-list-item` | 白卡圆角分组 |
| 开关 | `.md-switch` | MD3 Switch（拇指滑动） |
| 徽章 | `.md-badge` | 红点/数字 |
| 骨架屏 | `.md-skeleton` | shimmer 扫光 |
| 空状态 | `.md-empty` | 圆形底 + 引导文字 |
| 弹窗 | `.md-sheet` | 顶部 28px 圆角 + 拖拽把手 |
| 对话框 | `.md-dialog` | 28px 圆角 + scale 入场 |
| 底栏 | `.md-bottom-bar` | 固定操作栏 |
| FAB | `.md-fab` / `--extended` | 悬浮按钮 |
| 分段控件 | `.md-segmented` | Tab 切换（订单/消息页） |

---

## 4. 页面规范

### 4.1 自定义导航栏（custom-navbar 组件）

**适用页面**：home / login / confirmOrder / payment / orderTracking / orderDetail /
evaluation / chat / address / coupon / mapPicker（用户端）；
workbench / orderPool / orderExecute / income / profile / messages / chat / login（司机端）。

**实现要点**：
1. 页面 json：`"navigationStyle": "custom"`（胶囊按钮保留）
2. 组件内 `wx.getMenuButtonBoundingClientRect()` + `statusBarHeight` 计算导航高度：
   `navBarHeight = (capsule.top - statusBar.top) * 2 + capsule.height`
3. 三种模式：`transparent`（沉浸）/ `solid`（实心）/ `gradient`（品牌渐变）

### 4.2 旗舰页设计

| 页面 | 设计要点 |
|------|---------|
| 用户端首页 | 透明导航 + 地图 hero（网格纹理）+ 内容区 28px 大圆角上浮 + 底部价格 CTA + MD3 Bottom Sheet 选车型 |
| 订单跟踪 | 地图 + 状态卡（顶部品牌色条 + 呼吸点）+ 步骤条（当前步放大 + 光环）+ 匹配中遮罩（雷达动画） |
| 司机工作台 | 渐变头部（装饰圆环）+ 在线开关胶囊 + 统计卡上浮 + 空状态（月亮/雷达图标）+ 抢单 FAB |
| 货源大厅 | 渐变头部 + 白色筛选 chips + 订单卡（加急红标签/新单滑入动画 + 抢单按钮脉冲） |
| 订单执行 | 模拟地图（道路网格 + 路线 + 移动司机点脉冲）+ 打卡步骤条 + 打卡按钮状态机 |

### 4.3 页面布局模板

```
┌─────────────────────────────────────┐
│  custom-navbar（custom 页面）         │  沉浸/实心/渐变
├─────────────────────────────────────┤
│  Hero 区（渐变卡/地图，大圆角）        │  56rpx 圆角
├─────────────────────────────────────┤
│  内容卡片（surface-container-lowest） │  shadow-2
│  ……                                  │
├─────────────────────────────────────┤
│  底部操作栏（固定，安全区适配）         │  md-bottom-bar
└─────────────────────────────────────┘
```

---

## 5. 微信小程序适配要点

| 问题 | 方案 |
|------|------|
| rpx 换算 | 所有尺寸用 rpx（1px = 2rpx），token 直接以 rpx 书写 |
| CSS 变量 | WXSS 支持 `page {}` 内定义变量，两端 app.wxss 统一提供 |
| 状态栏/胶囊 | custom-navbar 组件统一处理，页面无感知 |
| 安全区 | `env(safe-area-inset-bottom)` 用于底部栏/弹窗/输入条 |
| 触控目标 | 按钮 ≥ 96rpx（48px），图标按钮 96rpx |
| 性能 | 阴影轻量化（避免重模糊）、动画只动 transform/opacity |
| 图标 | PNG 图标统一置于 icons 容器（56rpx 容器 + 32rpx 图标） |
| 导航栏渐变 | 用 `linear-gradient` 纯 CSS，不用图片 |

---

## 6. 设计自检清单

```
□ tonal palette：主色/容器/表面五级齐全
□ 状态层：按压反馈（scale + brightness）全覆盖
□ 胶囊按钮：所有 CTA 圆角 radius-full
□ 触控：所有可点元素 ≥ 44px
□ 安全区：底部栏/弹窗/输入条适配
□ 动效：150-300ms + emphasized easing
□ 骨架屏：列表加载使用 shimmer
□ 空状态：图标 + 标题 + 引导操作
□ 禁用态：opacity 0.38
□ 价格：等宽数字字体，防止抖动
□ 双端 token：两端色板独立，组件类名共用
□ 无 emoji 图标（结构性图标均用 PNG/iconfont）
```

---

**文档版本**: 3.0
**维护者**: 开发团队
**下次 review**: 每次 UI 迭代前
