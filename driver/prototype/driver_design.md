# 货拉拉司机端 · 设计提示词

> 本文档为司机端页面的 AI 生成设计提示词。基于 `driver-core-flow.html` 的既成设计系统提取。生成任何新司机端页面或组件时，将本文档作为视觉与交互的权威参考。

---

## 一、色彩系统

所有颜色通过 CSS 自定义属性定义于 `:root`，使用 `oklch()` / `color-mix()` 派生，不要引入裸 hex。

```
:root {
  --bg: #F9FAFB;              /* 页面底色 */
  --surface: #FFFFFF;         /* 卡片/列表项背景 */
  --fg: #1F2937;              /* 正文色 */
  --muted: #4B5563;           /* 次要文字 / 描述 */
  --border: #E5E7EB;          /* 常规分割线 */
  --border-soft: #EEF0F2;     /* 弱分割线（列表内） */
  --accent: #3B82F6;          /* 品牌蓝 — 主按钮 / 选中态 */
  --accent-deep: #2563EB;     /* 深蓝 — 渐变按钮底部 / 强调文字 */
  --accent-soft: #EFF6FF;     /* 极浅蓝 — 选中背景 / 标签底 */
  --meta: #9CA3AF;            /* 元数据/占位符/时间戳 */
  --input-bg: #F3F4F6;        /* 输入框背景 / 骨架屏底色 */
  --online: #22C55E;          /* 在线/成功/已完成 */
  --rest: #6B7280;            /* 休息/离线/未激活 */
  --grab: #DC2626;            /* 抢单红 — 价格/抢单按钮/角标 */
  --origin: #10B981;          /* 起点绿 — 路线起点标记 */
  --dest: #F59E0B;            /* 终点黄 — 路线终点标记 */
  --chrome: #111111;          /* 手机框外壳色 */
}
```

### 色彩使用约定

| 用途 | 颜色 |
|------|------|
| 主按钮背景 | `linear-gradient(180deg, var(--accent), var(--accent-deep))` |
| 主按钮文字 | `var(--surface)` |
| 抢单按钮 / 价格数字 / 红点角标 / 错误提示 | `var(--grab)` |
| 成功状态 / 在线指示 / 已完成打卡 | `var(--online)` |
| 未激活控件 / 休息中 | `var(--rest)` |
| 选中标签 / 当前筛选 | `var(--accent-soft)` 底 + `var(--accent-deep)` 字 |
| 渐变头部（工作台、个人中心） | `linear-gradient(180deg, var(--accent), var(--accent-deep))` |
| 卡片底色 | `var(--surface)` + `box-shadow: 0 1px 2px rgba(0,0,0,0.05)` |
| 页面底色 | `var(--bg)` + 顶部径向渐变（accent 12% opacity） |

---

## 二、字体系统

```css
--font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
--font-mono: ui-monospace, "SF Mono", Menlo, monospace;
```

### 字体使用规范

| 场景 | 字体 | 说明 |
|------|------|------|
| 正文、标签、按钮、标题 | `--font`（系统 sans-serif） | 所有 UI 文字 |
| 金额、数字、验证码 | `--font-mono` + `font-variant-numeric: tabular-nums` | 等宽数字对齐 |
| 页面主标题 | `28–40px`, `font-weight: 500`, `letter-spacing: -0.02em` | 最大层级 |
| 手机内页面标题（NavBar） | `17px`, `font-weight: 500` | 导航栏居中标题 |
| 卡片标题 / 列表项主文字 | `14–15px`, `font-weight: 500` | 内容标题 |
| 正文 / 描述 / 输入框 | `14–16px`, `font-weight: 400` | 常规阅读文字 |
| 次要信息 / 时间 / 距离 | `11–13px`, `color: var(--meta)` | 元数据 |
| 小标签 / 角标 | `10–12px`, `font-weight: 500` | 状态标签、筛选 chip |
| Tab 栏文字 | `10px` | 底部导航标签 |
| 大数字（统计、价格） | `18–36px`, `font-weight: 500`, `--font-mono` | KPI / 金额展示 |

---

## 三、间距与圆角

```css
--radius-sm: 4px;       /* 小标签、状态点 */
--radius: 8px;          /* 按钮、输入框、小图标容器 */
--radius-md: 12px;      /* 卡片 */
--radius-lg: 16px;      /* 面板头部圆角 / 大区域 */
--radius-pill: 9999px;  /* 胶囊按钮、chip、筛选标签 */
```

| 元素 | 圆角 | 内边距 |
|------|------|--------|
| 卡片 | `12px` | `16px` 或 `14px` |
| 主按钮 | `pill` | `0 20px`, `min-height: 48px` |
| 描边按钮 | `8px` | `min-height: 44px` |
| 输入框行 | `12px` | `0 14px`, `min-height: 48px` |
| 列表项 | 无自身圆角（卡片包裹） | `14px 0` / `14px 16px` |
| Chip / 筛选标签 | `pill` | `6px 12–14px` |
| 弹层（Sheet） | `16px 16px 0 0`（仅上圆角） | `8px 16px calc(16px + safe-b)` |

---

## 四、阴影层级

```css
--shadow-sm: 0 1px 2px rgba(0,0,0,0.05);   /* 卡片 */
--shadow-md: 0 4px 6px rgba(0,0,0,0.07);    /* 头像 / 浮层 */
--shadow-lg: 0 10px 15px rgba(0,0,0,0.1);   /* 手机框 */
```

- 普通卡片：`shadow-sm`
- 弹层遮罩：`rgba(17,17,17,0.4)`
- 主按钮额外：`box-shadow: 0 0 0 1px var(--accent-deep)`（边缘加深）

---

## 五、动效系统

```css
--motion-fast: 120ms;    /* 按压反馈、hover */
--motion-base: 220ms;    /* 页面切换、弹层出入 */
--ease-standard: cubic-bezier(0.2, 0, 0, 1);
```

### 动效清单

| 交互 | 时长 | 缓动 | 效果 |
|------|------|------|------|
| 屏幕切换 | `220ms` | `ease-standard` | opacity 0.5→1 + translateY 6px→0 |
| 弹层（Sheet）出现 | `220ms` | `ease-standard` | translateY 24px→0 + opacity 0.6→1 |
| 遮罩淡入 | `120ms` | `ease-standard` | rgba(0,0,0,0)→rgba(0,0,0,0.4) |
| 按钮按压 | `120ms` | `ease-standard` | scale(1)→scale(0.98) |
| Toast 出现 | `220ms` | `ease-standard` | opacity 0→1 + translateY 8px→0 |
| 骨架屏闪烁 | `1.6s` | `ease infinite` | 渐变动画左右移动 |
| 路线虚线流动 | `0.8s` | `linear infinite` | stroke-dashoffset 循环 |
| 抢单按钮脉冲 | `2s` | `ease infinite` | box-shadow 扩散呼吸 |
| 司机位置脉冲 | `1.8s` | `ease infinite` | 圆形波纹扩散淡出 |
| 新订单高亮渐隐 | `600ms` | `ease-standard` | 红色高亮背景渐隐为白色 |

---

## 六、手机框容器

桌面端以手机框 + 左侧说明栏展示。手机框为固定尺寸：

```css
--phone-w: 390px;
--phone-h: 844px;
--nav-h: 56px;
--status-h: 44px;
--safe-b: env(safe-area-inset-bottom, 16px);
```

- 手机框外圆角：`36px`（外壳 Chrome）
- 屏幕内圆角：`28px`
- 刘海：`118×28px`，`border-radius: 18px`，绝对定位居中
- 状态栏：`44px` 高，flex 左右分布（时间 + 信号图标）
- 底部 Tab 栏：`56px + safe-b`，4 列 grid

**响应式**：920px 以下断点时，stage 从 `1fr 390px` 两列变为单列居中。

---

## 七、导航结构

### 顶部导航栏（NavBar）
```css
height: 44px;
padding: 0 8px;
display: flex; align-items: center; justify-content: space-between;
background: var(--surface);
border-bottom: 1px solid var(--border);
```
- 左侧：返回按钮（44×44px 触控区，`<` 箭头 SVG）
- 中间：标题（`17px`, `font-weight: 500`，绝对定位居中）
- 右侧：占位或操作按钮

### 底部 Tab 栏（TabBar）
```css
height: calc(56px + safe-b);
display: grid; grid-template-columns: repeat(4, 1fr);
background: var(--surface);
border-top: 1px solid var(--border);
```
- 4 个 Tab：工作台 / 货源大厅 / 消息 / 我的
- 每个 Tab：SVG 图标（22×22px）+ 文字（10px），纵向排列，gap 2px
- 默认色：`var(--meta)`，激活色：`var(--accent)` + `font-weight: 500`

### 页面切换
- 所有 screen 默认 `display: none`
- 当前 screen：`display: flex; flex-direction: column`
- 切换动画：`screenIn`（opacity + translateY）

---

## 八、组件库

### 8.1 按钮

#### 主按钮 `.btn-primary`
```css
background: linear-gradient(180deg, var(--accent), var(--accent-deep));
color: var(--surface);
width: 100%;
min-height: 48px;
border-radius: var(--radius-pill);
font-size: 16px; font-weight: 500;
box-shadow: 0 0 0 1px var(--accent-deep);
/* active: scale(0.98) */
/* disabled: opacity 0.45, pointer-events: none */
/* hover: 渐变色各混入 15% surface */
```

#### 描边按钮 `.btn-outline`
```css
width: 100%;
border: 1px solid var(--border);
background: var(--surface);
color: var(--fg);
border-radius: var(--radius-md);
min-height: 44px;
font-size: 14px; font-weight: 500;
/* hover: background → var(--accent-soft) */
```

#### 幽灵按钮 `.btn-ghost`
```css
color: var(--muted);
font-size: 14px;
min-height: 40px;
/* hover: background → var(--accent-soft) */
```

#### 抢单按钮 `.btn-grab`
```css
background: var(--grab);
color: var(--surface);
width: 100%;
font-weight: 500;
box-shadow: 0 0 0 1px color-mix(in oklab, var(--grab) 70%, black);
animation: grabPulse 2s ease infinite; /* box-shadow 呼吸脉冲 */
```

#### 打卡按钮 `.check-btn`
```css
padding: 8px 16px;
border-radius: var(--radius-pill);
background: var(--accent); color: var(--surface);
font-size: 13px; font-weight: 500;
/* active: scale(0.95) */
/* 已完成态: background → var(--online) */
```

### 8.2 卡片 `.card`
```css
background: var(--surface);
border-radius: var(--radius-md);
box-shadow: var(--shadow-sm);
padding: 16px; /* 可调 14px */
```

### 8.3 输入框 `.field-row`
```css
display: flex; align-items: center; gap: 8px;
background: var(--input-bg);
border-radius: var(--radius-md);
padding: 0 14px; min-height: 48px;
border: 1px solid transparent;
/* focus-within: border → var(--accent); background → var(--surface); box-shadow: 0 0 0 3px accent-20% */
```
- 内部 `<input>`：`flex: 1; border: 0; background: transparent; font-size: 16px`
- placeholder 色：`var(--meta)`
- 验证码按钮 `.code-btn`：右对齐，`font-size: 13px; font-weight: 500; color: var(--accent)`，disabled 时 `color: var(--meta)`

### 8.4 Toggle 开关 `.toggle-sw`
```css
width: 62px; height: 32px; border-radius: 16px;
background: var(--rest); /* 关闭态 */
/* 开启态 .is-on: background → var(--online) */
/* 滑块 ::after: 26×26px 白色圆，left 3px，开启态 translateX(30px) */
/* transition: background var(--motion) */
```

### 8.5 Chip / 筛选标签 `.flt-chip`
```css
padding: 6px 14px;
border-radius: var(--radius-pill);
border: 1px solid var(--border);
background: var(--surface);
font-size: 13px; color: var(--muted);
/* 选中态 .is-on: background → var(--accent-soft); border → var(--accent); color → var(--accent-deep); font-weight: 500 */
/* 容器: flex row, gap 8px, overflow-x auto, 隐藏滚动条 */
```

### 8.6 Tab 栏 `.tab`
```css
display: flex; flex-direction: column; align-items: center;
gap: 2px; color: var(--meta); font-size: 10px;
min-height: 44px;
/* SVG: 22×22px */
/* 激活态 .is-on: color → var(--accent); font-weight: 500 */
```

### 8.7 弹层 / Sheet `.overlay` + `.sheet-panel`
```css
/* overlay: position absolute, inset 0, z-index 30, background rgba(17,17,17,0.4) */
/* 默认 display: none; 打开 .is-open: display: flex; align-items: flex-end */
/* sheet-panel: 上圆角 16px, max-height 70%, 底部 padding 含 safe-b */
/* 顶部 drag handle: 40×4px, border-radius 2px, background var(--border), 居中 */
/* sheet-head: flex space-between, h3 17px font-weight 500 */
```

### 8.8 Toast `.toast`
```css
position: absolute; left: 50%; bottom: 100px;
transform: translateX(-50%);
background: rgba(31,41,55,0.92); color: var(--surface);
padding: 10px 16px; border-radius: var(--radius);
font-size: 13px; white-space: nowrap;
z-index: 50;
/* 默认 opacity: 0; 显示 .is-show: opacity: 1 */
```

### 8.9 骨架屏 `.skel`
```css
background: linear-gradient(90deg, var(--input-bg) 25%, mixed 50%, var(--input-bg) 75%);
background-size: 800px 100%;
animation: shimmer 1.6s ease infinite;
border-radius: var(--radius-sm);
```

### 8.10 空状态 `.empty-wrap`
```css
display: flex; flex-direction: column; align-items: center;
justify-content: center; padding: 48px 24px;
text-align: center; min-height: 200px;
```
- 圆形图标容器：`72×72px`, `border-radius: 50%`, `background: var(--input-bg)`, `color: var(--meta)`
- 标题：`15px, font-weight: 500`
- 描述：`13px, color: var(--meta)`

### 8.11 头像
```css
width: 44px; height: 44px; /* 或 64px 用于个人中心 */
border-radius: 50%;
display: grid; place-items: center;
/* 系统消息类: background: var(--accent-soft); color: var(--accent-deep); */
/* 订单类: background: color-mix(in oklab, var(--online) 15%, var(--surface)); color: var(--online); */
/* 活动类: background: color-mix(in oklab, var(--dest) 15%, var(--surface)); */
/* 个人中心大头像: 64px, border: 2px solid rgba(255,255,255,0.3), background: rgba(255,255,255,0.2) */
```

---

## 九、数据展示模式

### 9.1 订单卡片（工作台当前订单）`.order-card`
```
┌─────────────────────────────────────┐
│ 当前订单                    [状态标签] │
│ ● 装货地址              装货点      │
│ │                                │
│ ● 卸货地址              卸货点      │
│ [导航]  [联系货主]  [执行打卡]       │
└─────────────────────────────────────┘
```
- 蓝色/绿色圆点连接竖线表示路线
- 路线点：起点 `--origin`（绿），终点 `--dest`（黄）
- 底部按钮：`btn-outline`，flex row gap 8px

### 9.2 货源列表项 `.pool-item`
```
┌─────────────────────────────────────┐
│ #订单号 · 时间          [标签] [标签] │
│ 装货地址 → 卸货地址                  │
│ X 公里 · 车型                       │
│ ¥价格               [抢单 →]        │
└─────────────────────────────────────┘
```
- 价格：`18px`, `font-weight: 500`, `color: var(--grab)`, `font-family: var(--font-mono)`
- 标签：`10px`, 圆角 `4px`。加急 = 红底浅红字，搬家 = 黄系，预约 = 蓝系
- 新订单：左边框 3px `var(--grab)` 高亮 + 红色背景渐隐动画

### 9.3 收入明细
```
┌──────┬──────┬──────┐
│ ¥8560│ ¥320 │  ¥0  │
│ 本月  │ 今日  │ 今日  │
│ 收入  │ 收入  │ 支出  │
└──────┴──────┴──────┘
```
- 三列均分，`border-left` 分隔
- 收入：`color: var(--online)`，支出：`color: var(--grab)`
- 列表项：左侧标题+副标题，右侧金额（收入绿/支出默认）

### 9.4 统计面板 `.stats-row`
```
┌─────────┬─────────┬─────────┐
│   0.0   │    0    │   ¥0    │
│ 在线时长  │ 今日接单  │ 今日收入  │
└─────────┴─────────┴─────────┘
```
- 3 列 grid，数字 `26px mono 500`，标签 `11px 0.75 opacity`

### 9.5 步骤条 `.steps`
```
●────●────●────●
前往  到达  开始  到达
装货  装货  运输  卸货
```
- 横线连接（`::before` 伪元素），圆点 18px
- 当前步：`var(--accent)` + `box-shadow: 0 0 0 4px var(--accent-soft)`
- 已完成：`var(--accent)`，待执行：`var(--border)`

### 9.6 菜单列表 `.menu-item`
```
┌──────────────────────────────┐
│ [图标]  菜单项    [角标]  [>] │
├──────────────────────────────┤
│ [图标]  菜单项           [>] │
└──────────────────────────────┘
```
- 图标容器：`32×32px`, `border-radius: 8px`, `color: var(--muted)`
- 文字：`15px`
- 角标：`11px, color: var(--meta)`
- 分隔线：`border-bottom: 1px solid var(--border)`
- 分组标题：`12px, color: var(--meta), font-weight: 500`

### 9.7 消息列表 `.msg-item`
```
┌─────────────────────────────────────┐
│ [头像]  标题               时间      │
│         预览文字...          [角标]  │
└─────────────────────────────────────┘
```
- 未读态：背景 `var(--accent-soft)` 30% 混合
- 角标：`min-width: 18px, height: 18px, border-radius: 9px, background: var(--grab), color: white`
- 预览文字：单行溢出省略号

---

## 十、屏幕清单

### 已实现屏幕（`driver-core-flow.html`）

| 屏幕 ID | 名称 | 导航方式 | 关键交互 |
|---------|------|----------|----------|
| `screen-login` | 登录/注册 | 默认首屏 | 手机号+验证码登录，协议勾选 |
| `screen-dashboard` | 工作台 | Tab 1 | 在线/休息开关，当前订单卡片，统计面板 |
| `screen-pool` | 货源大厅 | Tab 2 | 多条件筛选，列表浏览，底部弹层抢单 |
| `screen-exec` | 订单执行 | 卡片"执行打卡" | 地图+路线，四步打卡流程，货主信息 |
| `screen-profile` | 我的 | Tab 4 | 个人信息，收入卡片，菜单列表，退出登录 |
| `screen-income` | 收入明细 | "我的"→收入 | 收入汇总+流水列表 |
| `screen-messages` | 消息 | Tab 3 | 消息列表，已读/未读切换 |

### 页面间导航流

```
登录 ──→ 工作台 ──┬──→ 货源大厅 ──→ 抢单弹层 ──→ 工作台
                  ├──→ 订单执行（四步打卡）
                  ├──→ 消息
                  └──→ 我的 ──→ 收入明细
```

---

## 十一、状态规范

每个涉及数据加载/操作的组件必须覆盖以下状态：

| 状态 | 实现方式 |
|------|----------|
| **默认** | 正常渲染数据 |
| **加载中** | 骨架屏 `.skel` 占位（500ms 模拟延迟后替换真实数据） |
| **空状态** | `.empty-wrap`：圆形图标 + 标题 + 描述 |
| **错误** | Toast 提示错误信息 |
| **成功** | Toast 提示成功 + 状态更新 |
| **禁用** | `opacity: 0.45; pointer-events: none`（按钮）/ `background: var(--border); color: var(--muted)`（打卡按钮不可点击态） |
| **按压** | `scale(0.98)` 或 `scale(0.95)` |
| **聚焦** | `box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 20%, transparent)` |

---

## 十二、交互模式摘要

1. **Toast 通知**：所有操作反馈用底部 Toast，1.8s 自动消失
2. **弹层确认**：抢单等需要确认的操作用底部 Sheet（上滑出现+半透明遮罩）
3. **页面切换**：通过 `setScreen()` 切换 `display:none/flex` + `screenIn` 动画
4. **数据刷新**：先展示骨架屏 → 延迟模拟 → 替换真实数据
5. **状态保持**：执行进度写入 `localStorage`，刷新后可恢复
6. **在线状态**：Toggle 开关联动整个工作台 UI 变化（数据、文案、订单卡片）
7. **Tab 导航**：每个 Tab Screen 自带完整 TabBar，激活态蓝色高亮

---

## 十三、生成新页面时的检查清单

- [ ] 所有颜色使用 `var(--xxx)` 引用，不引入裸 hex
- [ ] 数字/金额使用 `--font-mono` + `.num` class
- [ ] 卡片使用 `.card` 类或等价样式
- [ ] 按钮区分主/描边/幽灵/抢单四种语义
- [ ] 包含加载骨架屏状态
- [ ] 包含空状态占位
- [ ] Toast 反馈所有用户操作
- [ ] 触控区 ≥ 44px
- [ ] 底部 Tab 栏保持一致
- [ ] NavBar 标题居中、左侧返回、右侧操作
- [ ] 页面切换动画 220ms ease-standard
- [ ] 手机框内布局：flex column, min-height: 0, overflow 正确处理
- [ ] `data-od-id` 标注在关键区域
- [ ] 响应式：920px 以下单列居中
