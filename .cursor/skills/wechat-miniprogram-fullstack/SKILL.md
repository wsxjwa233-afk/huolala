---
name: wechat-miniprogram-fullstack
description: 微信小程序全栈开发技能，用于创建小程序项目、从 HTML/React/Vue 转换页面、处理 app.json 配置、遵守小程序平台规范。**注意：图标资源需用户手动下载，不涉及图标生成**。当用户提到小程序、微信、货拉拉、tabBar、页面转换或小程序开发时使用此技能。
---

# 微信小程序全栈开发

将 Web 原型转换为微信小程序。本技能处理页面转换与配置，但不生成图标资源。

## 必读规则

创建或编辑小程序文件前，必须阅读以下参考文档：

- `references/conversion-rules.md` — 页面拆分、app.json、原生导航、跳转 API、安全区、资源和验收清单
- `references/tabbar-icon-rules.md` — tabBar 图标规范（图标需用户手动下载）

## 核心工作流

### 阶段一：架构设计

1. 识别原型来源（HTML、React、Vue、静态截图或已有 Web App）
2. 将原型 screen/route 映射为真实小程序页面
3. 设计 `app.json`：`pages`、`window`、`tabBar`
4. 在 `miniprogram/pages/**` 下为每个页面创建独立目录

### 阶段二：页面实现

1. 使用 `conversion-rules.md` 的规则转换每个页面
2. 默认使用小程序原生导航栏，页面标题写入 `.json`
3. 实现页面内容和本地 mock 数据
4. 使用正确的微信小程序 API 进行页面跳转

### 阶段三：tabBar 图标

**注意：图标由用户手动下载，AI 不生成图标**

1. 在 `tabbar-icon-rules.md` 中查找需要的图标名称
2. 提示用户下载图标到 `miniprogram/assets/tab/` 目录
3. 更新 `app.json` 的 `tabBar.list` 配置

### 阶段四：验证

1. 运行静态检查
2. 条件允许时用微信开发者工具验证导航和 UI 交互

## 菜单名称输入

用户可直接提供 tabBar 菜单名称，支持多种格式：

```text
菜单名称：首页、订单、消息、我的
```

```text
底部导航：主页=home，订单=orders，我的=profile
```

```json
{
  "menus": [
    { "text": "首页", "name": "home", "icon": "house" },
    { "text": "订单", "name": "orders", "icon": "document" },
    { "text": "我的", "name": "profile", "icon": "user" }
  ]
}
```

处理规则：

- `text` 用作 `app.json` tabBar 的菜单文案
- `name` 用作文件名和图标文件名
- **图标由用户根据 `tabbar-icon-rules.md` 规范手动下载**

## 强制规则

### 页面转换

- 不要为多页面应用构建单页状态机
- 不要把 Web `Header` 复制到每个页面做假顶部导航
- 不要把 Web `BottomNav` 复制进 WXML
- 不要遗漏每个页面 `.json` 的 `navigationBarTitleText`

### 页面跳转

- 使用 `wx.navigateTo` 打开普通页面
- 使用 `wx.switchTab` 打开 tabBar 页面
- 不要用 `wx.navigateTo` 打开 tabBar 页面
- 不要通过 `wx.switchTab` 传 query 参数

### 图标资源

- **禁止 AI 生成图标或使用 emoji 替代**
- 遇到缺失图标时，在代码中添加 `<!-- TODO: 用户需下载 xxx.png 图标 -->` 注释
- 告知用户需要下载的具体图标名称和位置
- 图标统一存放在 `miniprogram/assets/icons/` 目录

### 安全区

- 为 tab 页面添加安全区 padding：`calc(156rpx + env(safe-area-inset-bottom))`
- 有固定底部操作栏时：`calc(176rpx + env(safe-area-inset-bottom))`

## 交付内容

- `miniprogram/` 或现有小程序项目结构下的文件
- 原型 screen 到小程序 page 的映射说明
- 因微信平台规范导致的有意差异
- 验证结果（TypeScript/build 检查 + 开发者工具交互检查）
- 需要用户下载的图标清单

## 配套资源

- `references/conversion-rules.md` — 转换规则详细文档
- `references/tabbar-icon-rules.md` — tabBar 图标规范（需用户下载）
- `agents/openai.yaml` — Agent 接口配置

## 快捷调用

当用户明确要求转换页面时：

```
使用 $wechat-miniprogram-fullstack 将 HTML 原型转换为小程序
```

当用户只需要了解图标规范时：

```
使用 $wechat-miniprogram-fullstack 查看图标下载规范
```
