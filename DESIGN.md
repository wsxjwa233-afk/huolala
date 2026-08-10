# 货拉拉小程序 - 设计规范 v2.0

> 项目：仿货拉拉小程序
> 版本：2.0（高级感重塑版）
> 更新日期：2026-08-01
>
> ⚠️ **已升级至 v3.0（Material Design 3）**：本文档为历史版本，最新规范请见 `docs/DESIGN-MD3.md`。
> v3.0 保留了本文档的品牌气质与信息密度原则，将视觉系统整体迁移至 MD3 tonal 体系。

---

# 第一部分：什么是「好看的设计」

## 1.1 核心定义

好看的设计不是「漂亮」，而是**「恰到好处」**。

| 维度 | 差的设计 | 好看的设计 |
|------|----------|------------|
| 色彩 | 滥用渐变、五彩斑斓 | 克制的1-2个主色+中性灰 |
| 间距 | 要么挤成一团，要么到处留白 | 呼吸感均匀，节奏稳定 |
| 层次 | 到处都是边框和阴影 | 用留白和字号区分主次 |
| 图标 | emoji、拟物、参差不齐 | 统一线宽、统一风格 |
| 动效 | 花哨弹跳、生硬闪烁 | 克制、流畅、有意义 |
| 信息 | 塞满、堆叠、看不过来 | 突出核心、次要折叠 |

**一句话总结**：好看的设计 = **克制 + 一致 + 呼吸感 + 细节打磨**

---

## 1.2 受众分析

| 角色 | 画像 | 核心诉求 |
|------|------|----------|
| **货主** | 30-50岁，实用主义，焦虑型用户 | 快速下单、安心跟踪、随时联系 |
| **司机** | 25-45岁，效率型工作者 | 多接单、收入清晰、操作极简 |

**设计原则**：两者都追求「用完即走」，不恋战。

---

## 1.3 业务目标

```
下单转化率 ↑    =  3步内完成下单
司机接单率 ↑    =  货源大厅一目了然
客诉率 ↓        =  状态透明、预期一致
品牌信任感 ↑    =  视觉专业、细节精致
```

---

## 1.4 品牌气质

```
关键词：专业 · 高效 · 可靠 · 克制

气质画像：
- 像一位穿深色西装的商务人士
- 不张扬，但每一处细节都讲究
- 说话简洁有力，不废话
- 眼神坚定，让你觉得「交给他没问题」
```

**风格参考**：
- Apple Health / Apple Wallet（留白+精致卡片）
- 滴滴司机端 / 高德地图（工具型产品典范）
- Linear / Notion（扁平+呼吸感）

---

## 1.5 信息密度哲学

```
「少即是多」原则：

页面内同时出现的操作按钮 ≤ 3个
每个卡片的核心信息 ≤ 3条
每个区域的视觉层次 ≤ 2层

如果觉得信息不够：
- 先问：这个真的需要吗？
- 再问：能否折叠或归类？
- 最后才加
```

---

## 1.6 AI 味 / 模板感 排雷清单

❌ 这些会让人感觉廉价、模板化：

| 问题 | 症状 | 解决方案 |
|------|------|----------|
| 渐变滥用 | 到处都是渐变背景、渐变按钮 | 最多1处渐变，背景纯色 |
| 彩虹配色 | 彩色标签、彩色图标 | 同色系标签，不同灰度区分 |
| 阴影过重 | 卡片都是「大黑盒」阴影 | 极轻阴影或无阴影 |
| 圆角过大 | 16px、20px、24px都用 | 统一8px或12px |
| 边框描边 | 到处 1px border | 用留白代替边框 |
| 填充色块 | 小图标加背景色块 | 去掉背景，直接用图标 |
| 文字过小 | 12px正文、10px注释 | 最小14px正文 |
| 对齐混乱 | 这里居中、那里左对齐 | 严格网格对齐 |
| 动效花哨 | 弹跳、旋转、闪烁 | 简单fade+slide即可 |
| 图标不统一 | 有的描边、有的填充 | 统一使用一种风格 |

✅ 高级感的特征：

| 特征 | 体现 |
|------|------|
| 克制的配色 | 主色+白+灰，无其他杂色 |
| 呼吸感 | 大量留白，信息不拥挤 |
| 精致的细节 | 0.5px边框、精调的padding |
| 一致性 | 全局统一的设计语言 |
| 质感 | 微妙阴影、圆角统一、字号讲究 |

---

# 第二部分：视觉设计系统

## 2.1 色彩系统（克制版）

### 主色：深空蓝
```
品牌蓝不是「亮蓝」「天蓝」，而是「深空蓝」：
- 更沉稳、更专业、更有信任感
- 避免廉价感，保持高级感
```

| Token | Hex | RGB | 用途 |
|-------|-----|-----|------|
| `--primary` | `#1E3A5F` | 30,58,95 | 品牌主色、标题 |
| `--primary-dark` | `#152B47` | 21,43,71 | 按下态、主色变深 |
| `--primary-light` | `#2D5A8A` | 45,90,138 | 悬停态、次要主色 |
| `--primary-soft` | `#EBF2F9` | 235,242,249 | 主色背景（极少用） |

### 辅助色：精准克制
```
辅助色只用于「状态提示」，不用于装饰
```

| Token | Hex | 用途 | 使用场景 |
|-------|-----|------|----------|
| `--success` | `#059669` | 成功绿 | 完成状态 |
| `--warning` | `#D97706` | 警告橙 | 待处理、进行中 |
| `--danger` | `#DC2626` | 危险红 | 错误、取消 |
| `--info` | `#0891B2` | 信息青 | 提示性信息 |

### 中性色：高级灰
```
中性色是高级感的基础
不要用纯黑(#000)，不要用纯白(#FFF)
```

| Token | Hex | 用途 |
|-------|-----|------|
| `--bg` | `#F8FAFB` | 页面背景（极浅灰） |
| `--surface` | `#FFFFFF` | 卡片、弹窗 |
| `--surface-alt` | `#F1F5F9` | 次级背景 |
| `--border` | `#E2E8F0` | 边框、分割线 |
| `--border-light` | `#F1F5F9` | 极淡边框 |
| `--text-primary` | `#0F172A` | 标题、重要文字（不用纯黑） |
| `--text-secondary` | `#475569` | 正文、次要文字 |
| `--text-muted` | `#94A3B8` | 辅助文字、占位符 |
| `--text-disabled` | `#CBD5E1` | 禁用文字 |

### 司机端专用色
```
司机端需要快速识别状态，用色要「醒目但克制」
```

| Token | Hex | 用途 |
|-------|-----|------|
| `--online` | `#059669` | 在线状态 |
| `--offline` | `#64748B` | 离线状态 |
| `--order-urgent` | `#DC2626` | 抢单、紧急状态 |
| `--order-active` | `#1E3A5F` | 进行中订单 |

---

## 2.2 字体系统

### 字体族
```
iOS：-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display"
Android：-apple-system, "PingFang SC", "Noto Sans SC", "Droid Sans", sans-serif
```

### 字号规范（高级感版）
```
关键原则：
1. 最小字号 13px，注释文字不要小于 12px
2. 标题用 medium/bold，正文用 regular
3. 行高 1.4-1.6，不要太密
```

| Token | rpx | px | 用途 | 字重 |
|-------|-----|-----|------|------|
| `--text-xs` | 24rpx | 12px | 极小注释（不推荐） | 400 |
| `--text-sm` | 26rpx | 13px | 注释、标签 | 400 |
| `--text-base` | 28rpx | 14px | 正文（最小） | 400 |
| `--text-md` | 30rpx | 15px | 重要正文 | 400 |
| `--text-lg` | 32rpx | 16px | 卡片标题 | 500 |
| `--text-xl` | 36rpx | 18px | 模块标题 | 600 |
| `--text-2xl` | 40rpx | 20px | 页面标题 | 600 |
| `--text-3xl` | 48rpx | 24px | 大数字展示 | 700 |

### 价格/数字字体
```
价格、金额、距离等数字使用等宽或 tabular 字体
```

```css
.price {
  font-family: -apple-system, BlinkMacSystemFont, "SF Mono", monospace;
  font-variant-numeric: tabular-nums;
}
```

---

## 2.3 间距系统（呼吸感版）

### 基础间距单位
```
8px 网格系统（不是4px，更简洁）
间距 = 8 * n（n = 1, 2, 3, 4, 6, 8, 12）
```

| Token | rpx | px | 用途 |
|-------|-----|-----|------|
| `--space-1` | 8rpx | 4px | 微调（极少用） |
| `--space-2` | 16rpx | 8px | 紧凑间距 |
| `--space-3` | 24rpx | 12px | 元素内间距 |
| `--space-4` | 32rpx | 16px | 页面边距、卡片内边距 |
| `--space-5` | 40rpx | 20px | 分组间距 |
| `--space-6` | 48rpx | 24px | 区块间距 |
| `--space-8` | 64rpx | 32px | 大区块间距 |
| `--space-12` | 96rpx | 48px | 页面顶部/底部间距 |

### 布局间距规范

```css
/* 页面边距（统一16px） */
page-padding: 32rpx;

/* 卡片内边距（统一16px） */
card-padding: 32rpx;

/* 卡片间距（统一16px） */
card-gap: 24rpx;

/* 区块间距（统一32px） */
section-gap: 48rpx;

/* 安全区域 */
safe-area-bottom: env(safe-area-inset-bottom);
```

---

## 2.4 圆角与阴影（克制版）

### 圆角规范
```
高级感的圆角要「小而统一」
不要混用：所有地方都用同一个圆角值
```

| Token | rpx | px | 用途 |
|-------|-----|-----|------|
| `--radius-sm` | 8rpx | 4px | 标签、徽章（不推荐） |
| `--radius-md` | 12rpx | 6px | 按钮、输入框 |
| `--radius-lg` | 16rpx | 8px | 卡片、弹窗 |
| `--radius-xl` | 20rpx | 10px | 大卡片（可选） |
| `--radius-full` | 9999rpx | 9999px | 胶囊按钮、头像 |

### 阴影规范
```
高级感的阴影要「轻而模糊」
不要用实线边框，用阴影代替
```

| Token | 值 | 用途 |
|-------|-----|------|
| `--shadow-none` | none | 扁平元素（默认） |
| `--shadow-sm` | `0 1px 2px rgba(15, 23, 42, 0.04)` | 轻微层次 |
| `--shadow-md` | `0 2px 4px rgba(15, 23, 42, 0.06)` | 卡片默认 |
| `--shadow-lg` | `0 4px 12px rgba(15, 23, 42, 0.08)` | 弹窗、下拉 |

### 高级感卡片写法
```css
/* 正确的卡片：轻阴影 + 统一圆角 */
.card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: var(--card-padding);
  box-shadow: var(--shadow-md);
}

/* 错误：重阴影 + 大圆角 + 边框 */
.card-bad {
  border-radius: 20rpx;
  box-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.15);
  border: 1rpx solid #E5E7EB;
}
```

---

## 2.5 动效规范

### 时长规范
```
动效要「快而不急」
太慢显得迟钝，太快显得突兀
```

| Token | 值 | 用途 |
|-------|-----|------|
| `--duration-instant` | 0ms | 无动画（立即响应） |
| `--duration-fast` | 150ms | 微交互、hover |
| `--duration-normal` | 250ms | 页面过渡、展开 |
| `--duration-slow` | 350ms | 复杂动画（慎用） |

### 缓动曲线
```css
/* 标准曲线（进入） */
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);

/* 标准曲线（退出） */
--ease-in: cubic-bezier(0.7, 0, 0.84, 0);

/* 弹性（极少用，如开关） */
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

### 动效场景
| 场景 | 效果 | 时长 |
|------|------|------|
| 点击反馈 | scale(0.97) + opacity 0.8 | 150ms |
| 页面进入 | fade-in + slide-up 20px | 250ms |
| Toast出现 | fade-in + slide-down | 200ms |
| Toast消失 | fade-out | 150ms |
| 弹窗出现 | fade-in + scale(0.95→1) | 250ms |
| 列表加载 | fade-in，stagger 50ms | 200ms/item |

### 不要做的动效
```
❌ 弹跳效果（bounce）
❌ 旋转（rotate）
❌ 闪烁（blink）
❌ 颜色闪烁
❌ 大幅度位移（超过屏幕20%）
❌ 持续循环动画（loading除外）
```

---

# 第三部分：组件设计系统

## 3.1 按钮

### 主按钮
```css
.btn-primary {
  height: 88rpx;           /* 44px，最小触控高度 */
  padding: 0 48rpx;
  background: var(--primary);
  color: #FFFFFF;
  font-size: var(--text-md);
  font-weight: 500;
  border-radius: var(--radius-md);
  border: none;
  transition: all var(--duration-fast) var(--ease-out);
}

.btn-primary:active {
  background: var(--primary-dark);
  transform: scale(0.97);
  opacity: 0.9;
}
```

### 次要按钮
```css
.btn-secondary {
  height: 88rpx;
  padding: 0 48rpx;
  background: var(--surface);
  color: var(--primary);
  font-size: var(--text-md);
  font-weight: 500;
  border-radius: var(--radius-md);
  border: 1rpx solid var(--border);
  transition: all var(--duration-fast) var(--ease-out);
}

.btn-secondary:active {
  background: var(--surface-alt);
  border-color: var(--primary);
}
```

### 文字按钮
```css
.btn-text {
  height: auto;
  padding: 16rpx 24rpx;
  background: transparent;
  color: var(--primary);
  font-size: var(--text-md);
  font-weight: 500;
  border-radius: var(--radius-md);
  border: none;
}

.btn-text:active {
  opacity: 0.7;
}
```

---

## 3.2 输入框

```css
.input {
  height: 96rpx;             /* 48px */
  padding: 0 32rpx;
  background: var(--surface-alt);
  border: 2rpx solid transparent;
  border-radius: var(--radius-md);
  font-size: var(--text-md);
  color: var(--text-primary);
  transition: all var(--duration-fast) var(--ease-out);
}

.input::placeholder {
  color: var(--text-muted);
}

.input:focus {
  background: var(--surface);
  border-color: var(--primary);
  outline: none;
}

.input.error {
  border-color: var(--danger);
}
```

---

## 3.3 卡片

### 基础卡片
```css
.card {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: var(--card-padding);
  box-shadow: var(--shadow-md);
}

/* 无阴影卡片（推荐，更扁平） */
.card-flat {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: var(--card-padding);
  /* 无阴影 */
}
```

### 状态标签
```css
.tag {
  display: inline-flex;
  align-items: center;
  height: 40rpx;
  padding: 0 16rpx;
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 500;
}

.tag-success {
  background: rgba(5, 150, 105, 0.1);
  color: var(--success);
}

.tag-warning {
  background: rgba(217, 119, 6, 0.1);
  color: var(--warning);
}

.tag-danger {
  background: rgba(220, 38, 38, 0.1);
  color: var(--danger);
}

.tag-info {
  background: rgba(30, 58, 95, 0.1);
  color: var(--primary);
}
```

---

## 3.4 列表项

```css
.list-item {
  display: flex;
  align-items: center;
  padding: 32rpx 0;
  background: var(--surface);
  border-bottom: 1rpx solid var(--border-light);
}

.list-item:last-child {
  border-bottom: none;
}

.list-item:active {
  background: var(--surface-alt);
}
```

---

# 第四部分：页面布局模板

## 4.1 页面结构规范

```
┌─────────────────────────────────────┐
│          Status Bar (系统)            │  44rpx
├─────────────────────────────────────┤
│                                     │
│           顶部内容区                  │  内容区（非固定）
│         （非沉浸式页面）              │
│                                     │
├─────────────────────────────────────┤
│                                     │
│           主内容区                    │  scroll-y
│           (flex: 1)                 │
│                                     │
│                                     │
├─────────────────────────────────────┤
│           底部固定区                  │  安全区适配
│        （按钮/导航/输入）             │  + 底部导航
└─────────────────────────────────────┘
```

## 4.2 沉浸式页面（如地图）

```
┌─────────────────────────────────────┐
│          Status Bar (系统)            │  44rpx
├─────────────────────────────────────┤
│           顶部悬浮层                  │  固定定位
│         （半透明背景）                │
├─────────────────────────────────────┤
│                                     │
│                                     │
│           全屏地图                    │
│                                     │
│                                     │
├─────────────────────────────────────┤
│           底部操作面板                │  固定定位
│         （圆角卡片样式）              │
└─────────────────────────────────────┘
```

## 4.3 列表页布局

```
┌─────────────────────────────────────┐
│  搜索/筛选栏（可选）                 │  固定
├─────────────────────────────────────┤
│  Tab切换（可选）                     │  固定
├─────────────────────────────────────┤
│                                     │
│  内容列表（scroll）                   │
│  ┌─────────────────────────────────┐│
│  │  卡片/列表项                     ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │  卡片/列表项                     ││
│  └─────────────────────────────────┘│
│                                     │
│  空状态/加载骨架                     │
│                                     │
└─────────────────────────────────────┘
```

---

# 第五部分：骨架屏与空状态

## 5.1 骨架屏规范

```
骨架屏 = 内容加载前的占位
不是loading转圈，而是「提前展示结构」
```

```css
/* 骨架屏基础样式 */
.skeleton {
  background: linear-gradient(
    90deg,
    var(--surface-alt) 25%,
    var(--border-light) 50%,
    var(--surface-alt) 75%
  );
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s ease-in-out infinite;
  border-radius: var(--radius-sm);
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* 骨架屏元素 */
.skeleton-text {
  height: 32rpx;
  width: 60%;
}

.skeleton-title {
  height: 40rpx;
  width: 80%;
}

.skeleton-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
}

.skeleton-button {
  height: 88rpx;
  width: 100%;
}
```

### 骨架屏示例（WXML）
```html
<view class="order-card">
  <view class="card-header">
    <view class="skeleton skeleton-title"></view>
    <view class="skeleton skeleton-text"></view>
  </view>
  <view class="card-body">
    <view class="skeleton skeleton-text" style="width: 40%"></view>
    <view class="skeleton skeleton-text" style="width: 70%"></view>
  </view>
</view>
```

## 5.2 空状态规范

```
空状态 = 没有数据时的界面
要有「说明文字」+「引导操作」
```

```css
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 96rpx 48rpx;
  text-align: center;
}

.empty-icon {
  width: 160rpx;
  height: 160rpx;
  margin-bottom: 32rpx;
  opacity: 0.4;  /* 图标要淡，不能抢眼 */
}

.empty-icon image {
  width: 100%;
  height: 100%;
}

.empty-title {
  font-size: var(--text-lg);
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 12rpx;
}

.empty-hint {
  font-size: var(--text-base);
  color: var(--text-muted);
  margin-bottom: 32rpx;
}

.empty-action {
  /* 可选的行动按钮 */
}
```

---

# 第六部分：图标与图片规范

## 6.1 图标规范

### 图标风格
```
统一使用「2px描边线性图标」
不混用填充/描边/拟物
```

### 图标尺寸
| 场景 | 尺寸 |
|------|------|
| TabBar图标 | 48rpx × 48rpx |
| 功能图标（大） | 40rpx × 40rpx |
| 功能图标（中） | 32rpx × 32rpx |
| 操作图标（小） | 24rpx × 24rpx |
| 内联图标 | 20rpx × 20rpx |

### 图标颜色
```
图标颜色跟随文字颜色，不需要单独定义
.icon { color: inherit; }
```

### 推荐图标
```
功能入口：
- 地图/位置：location, map-pin
- 订单/列表：list, clipboard
- 消息：message-circle
- 我的：user, user-circle
- 设置：settings, cog
- 搜索：search
- 筛选：filter, sliders
- 收藏：heart, star
- 分享：share, upload

操作：
- 添加：plus
- 删除：trash
- 编辑：edit, pencil
- 返回：arrow-left, chevron-left
- 更多：more-horizontal, ellipsis
- 关闭：x, close
- 勾选：check

状态：
- 成功：check-circle
- 警告：alert-triangle
- 错误：alert-circle
- 信息：info
```

---

## 6.2 图片规范

### 占位图
```
使用统一的占位图服务或本地占位图
```

### 用户头像
```
默认头像 = 纯色背景 + 首字母
不要用默认的人像图标
```

```css
.avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: var(--primary);
  color: #FFFFFF;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-lg);
  font-weight: 600;
}
```

---

# 第七部分：设计自检清单

## 发布前必查

```
□ 色彩：主色+白+灰，无杂色
□ 字号：正文最小14px
□ 间距：统一8px网格，无随机间距
□ 圆角：统一一个值（如8px）
□ 阴影：轻而模糊，无重阴影
□ 边框：能用留白就不用边框
□ 图标：统一线宽、统一风格
□ 动效：克制、流畅、有意义
□ 对齐：严格网格，无混乱对齐
□ 状态：空状态、骨架屏完备
□ 层级：主次分明，不堆叠
□ 品牌色：所有可点击元素用品牌蓝
□ 触控：所有按钮 ≥ 44px
□ 安全区：iPhone全面屏适配
□ 无AI味：无渐变滥用、无彩虹色、无花哨动效
```

---

# 附录：术语表

| 术语 | 解释 |
|------|------|
| 品牌蓝 | 主色调，即 `--primary` |
| 高级感 | 克制的设计、精致细节、呼吸感 |
| 骨架屏 | 内容加载前的占位结构 |
| 触控区 | 可点击的最小区域（44px） |
| 呼吸感 | 足够的留白，不过于拥挤 |
| AI味 | 模板化、花哨、廉价感 |
| 扁平化 | 少用阴影、追求简洁 |
| 安全区 | iPhone刘海/底部区域的适配 |

---

**文档版本**: 2.0
**维护者**: 开发团队
**下次review**: 每次UI迭代前
