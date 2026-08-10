# 司机端图标下载清单

> 所有图标必须为 **PNG 透明底**，存放在 `driver/miniprogram/assets/` 目录。
> 图标由用户手动下载（AI 不生成图标）。尺寸参考下方建议。

---

## 一、tabBar 图标（4 个，分普通态 / 选中态，共 8 张）

| 图标名 | 文件名 | 尺寸建议 | 说明 |
|--------|--------|----------|------|
| 工作台-普通 | `workbench.png` | 81×81 | 面包车 / 货车图标 |
| 工作台-选中 | `workbench-active.png` | 81×81 | 同上，蓝色系 |
| 货源大厅-普通 | `pool.png` | 81×81 | 货物 / 包裹图标 |
| 货源大厅-选中 | `pool-active.png` | 81×81 | 同上，蓝色系 |
| 消息-普通 | `messages.png` | 81×81 | 消息气泡图标 |
| 消息-选中 | `messages-active.png` | 81×81 | 同上，蓝色系 |
| 我的-普通 | `profile.png` | 81×81 | 用户头像图标 |
| 我的-选中 | `profile-active.png` | 81×81 | 同上，蓝色系 |

> **tabBar 图标规范**：
> - 尺寸：81×81px PNG 透明底
> - 普通态：灰色 `#9CA3AF`
> - 选中态：品牌蓝 `#3B82F6`
> - 推荐下载源：[Tabler Icons](https://tabler-icons.io/) / [IconPark](https://iconpark.oceanengine.com/)
> - 关键字：truck, package, message, user

---

## 二、功能图标（页面内使用，共 11 张）

| 图标名 | 文件名 | 存放路径 | 尺寸建议 | 说明 |
|--------|--------|----------|----------|------|
| 司机 Logo | `logo-driver.png` | `assets/icons/` | 128×128 | 登录页品牌 Logo |
| 面包车 | `van.png` | `assets/icons/` | 56×56 | 空状态、订单卡片 |
| 导航 | `nav.png` | `assets/icons/` | 32×32 | 导航按钮 |
| 蓝色电话 | `phone-blue.png` | `assets/icons/` | 32×32 | 联系货主、拨打电话 |
| 返回 | `back.png` | `assets/icons/` | 44×44 | 导航栏返回按钮 |
| 收入 | `income.png` | `assets/icons/` | 40×40 | 菜单图标-收入明细 |
| 钱包 | `wallet.png` | `assets/icons/` | 40×40 | 菜单图标-钱包 |
| 设置 | `settings.png` | `assets/icons/` | 40×40 | 菜单图标-设置 |
| 学习 | `learn.png` | `assets/icons/` | 40×40 | 菜单图标-学习中心 |
| 帮助 | `help.png` | `assets/icons/` | 40×40 | 菜单图标-帮助与客服 |
| 消息气泡 | `msg.png` | `assets/icons/` | 56×56 | 消息空状态图标 |

---

## 三、图标下载建议

### 下载方式 1：IconPark（推荐）
1. 打开 https://iconpark.oceanengine.com/
2. 搜索关键词（truck, package, message, user）
3. 选择 PNG 导出，尺寸选 2x（对应小程序 2 倍屏）
4. 下载后放入对应目录

### 下载方式 2：Tabler Icons
1. 打开 https://tabler-icons.io/
2. 搜索关键词
3. Download as SVG → 转换为 PNG（可用在线工具）
4. 放入 `assets/` 目录

### 下载方式 3：自己截图
从原型 `driver/prototype/driver-core-flow.html` 中截图后，用 Photoshop/Figma 扣透明底导出 PNG。

---

## 四、验证清单

下载完成后，在微信开发者工具中确认：

- [ ] `assets/tab/workbench.png` 和 `workbench-active.png` 可见
- [ ] `assets/tab/pool.png` 和 `pool-active.png` 可见
- [ ] `assets/tab/messages.png` 和 `messages-active.png` 可见
- [ ] `assets/tab/profile.png` 和 `profile-active.png` 可见
- [ ] `assets/icons/` 下所有 11 张图标可见
- [ ] 编译后无"图片加载失败"报错

---

## 五、快速替换方案（临时）

在图标下载完成前，所有 `<image>` 标签可暂时用纯色圆形占位（替换 `src` 为空，或用 `text` 代替）。如：

```wxml
<!-- 临时占位 -->
<view class="empty-icon-wrap" style="background: var(--accent-soft);">
  <text style="font-size: 48rpx; color: var(--accent);">📦</text>
</view>
```

> ⚠️ 上线前必须替换为真实 PNG 图标！
