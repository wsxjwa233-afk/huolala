# HTML/Web 原型转微信小程序通用规则

本参考文档描述通用转换规范，重点约束大模型容易忽略的微信小程序平台规则。

## 1. 先定架构

将 Web 原型中的页面级 screen/route 转换成真实小程序页面，不要做单页状态机。

推荐结构：

```text
miniprogram/
  app.json
  app.ts
  app.wxss
  pages/
    home/
    list/
    detail/
    profile/
  components/
  utils/
  assets/
    tab/
    icons/
    images/
```

禁止用一个 `pages/index/index` 加本地状态模拟整个 App。

## 2. app.json 是导航契约

必须先设计 `app.json`，再写页面实现。

通用示例：

```json
{
  "pages": [
    "pages/home/home",
    "pages/list/list",
    "pages/detail/detail",
    "pages/profile/profile"
  ],
  "window": {
    "navigationBarTextStyle": "black",
    "navigationBarTitleText": "应用名称",
    "navigationBarBackgroundColor": "#ffffff",
    "backgroundColor": "#ffffff"
  },
  "tabBar": {
    "color": "#666666",
    "selectedColor": "#111111",
    "backgroundColor": "#ffffff",
    "borderStyle": "white",
    "list": [
      {
        "pagePath": "pages/home/home",
        "text": "首页",
        "iconPath": "assets/tab/home.png",
        "selectedIconPath": "assets/tab/home-active.png"
      }
    ]
  }
}
```

规则：

- `pages` 必须声明所有页面
- `tabBar` 只放主入口页面（2-5 项）
- 生产级 UI 必须提供本地 `iconPath` 和 `selectedIconPath`

## 3. 页面拆分规则

Web 原型中常见的结构：

```text
App
  Header
  CurrentScreen
  BottomNav
```

转换后应该变成：

```text
app.json
  window
  tabBar

pages/
  page-a/
  page-b/
  page-c/
```

拆分判断：

- Web router 中的一级 route 通常是小程序页面
- 可被分享、回退、直接进入的 screen 应该是小程序页面
- 仅在当前页面内部切换的小块内容，可以保留为组件或局部状态

## 4. 顶部导航转换规则

不要直接把 Web Header 复制进 WXML 做假顶部导航。

默认做法：

- 使用小程序原生导航栏
- 页面标题写入每个页面的 `.json`

```json
{
  "navigationBarTitleText": "页面标题"
}
```

只有用户明确要求完全自定义顶部视觉时，才使用自定义导航（需设置 `"navigationStyle": "custom"` 并处理状态栏高度）。

## 5. 底部导航转换规则

Web 原型中的底部主导航组件必须转换成 `app.json tabBar`。

不要创建：

```text
components/bottom-nav
pages/* 里的全局底部导航 WXML
每个页面里 position: fixed 的底部主导航
```

## 6. 页面跳转 API 规则

```ts
// 普通页面
wx.navigateTo({ url: '/pages/detail/detail?id=123' })

// tabBar 页面
wx.switchTab({ url: '/pages/home/home' })

// 提交完成后替换当前页
wx.redirectTo({ url: '/pages/result/result?id=123' })

// 原生返回
wx.navigateBack()
```

重点：

- `wx.switchTab` 不能携带 query 参数
- 如果需要切到 tab 页并带参数，用小型本地 store 或 `wx.setStorageSync` 暂存
- 不要用 `wx.navigateTo` 打开 tabBar 页面

## 7. 跨 tab 状态传递

推荐模式：

```ts
// utils/navigation-state.ts
let pendingState: Record<string, unknown> | null = null

export function setPendingState(value: Record<string, unknown>) {
  pendingState = value
}

export function popPendingState() {
  const value = pendingState
  pendingState = null
  return value
}
```

使用：

```ts
setPendingState({ keyword: 'abc' })
wx.switchTab({ url: '/pages/list/list' })
```

在目标 tab 页：

```ts
onShow() {
  const pending = popPendingState()
  if (pending) {
    this.setData({ ...pending })
  }
}
```

## 8. 无后端时的数据状态

如果后端暂不在范围内：

- 将本地 mock 数据和状态放在 `utils/`
- 使用 `wx.setStorageSync` 和 `wx.getStorageSync` 持久化需要保留的本地状态
- 数据结构尽量接近未来后端 DTO

## 9. 固定底部栏和安全区

有原生 tabBar 的页面需要底部 padding：

```css
.tab-page {
  padding-bottom: calc(156rpx + env(safe-area-inset-bottom));
}
```

有固定底部操作栏的页面需要给内容区留足空间：

```css
.with-fixed-action {
  padding-bottom: calc(176rpx + env(safe-area-inset-bottom));
}
```

固定底部栏示例：

```css
.fixed-action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 22rpx 30rpx calc(22rpx + env(safe-area-inset-bottom));
}
```

## 10. 资源规范

- `tabBar` 图标必须是本地文件
- 搜索、菜单、操作图标应使用本地资源
- 远程业务图片只适合原型/测试

## 11. 验收清单

交付前检查：

```text
[ ] app.json 声明了所有页面
[ ] app.json tabBar 只包含主入口页面
[ ] 每个页面都有独立目录和 .json 标题
[ ] WXML 中不存在假的全局底部导航
[ ] 不存在重复的假顶部导航，除非明确使用自定义导航
[ ] tab 页面使用 wx.switchTab
[ ] 非 tab 页面使用 wx.navigateTo / wx.redirectTo / wx.navigateBack
[ ] switchTab 的临时状态通过 store/storage 传递
[ ] tabBar 图标是本地资源，或明确列为缺失资产
[ ] 固定底部栏不遮挡内容
[ ] tab 页面和底部操作页有安全区 padding
[ ] TypeScript/build 检查通过
[ ] 微信开发者工具能编译并跑通主流程
```
