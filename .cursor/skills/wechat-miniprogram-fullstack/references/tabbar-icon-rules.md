# 微信小程序图标资源规范

## 重要提示

**图标资源需要用户手动下载，AI 不生成图标。**

遇到缺失图标时：
1. 在代码中添加 `<!-- TODO: 用户需下载 xxx.png 图标 -->` 注释
2. 告知用户需要下载的具体图标名称

---

## 图标目录结构

```
miniprogram/assets/
├── icons/          # 功能图标
│   ├── phone-blue.png       # 拨号图标
│   ├── headset.png          # 客服图标
│   ├── package.png          # 空状态图标
│   ├── origin-marker.png    # 起点标记（绿色）
│   ├── dest-marker.png      # 终点标记（红色）
│   └── car-marker.png       # 车辆标记（蓝色）
│
└── tab/            # tabBar 图标
    ├── home.png             # 首页
    ├── home-active.png
    ├── orders.png           # 订单
    ├── orders-active.png
    ├── messages.png         # 消息
    ├── messages-active.png
    ├── profile.png          # 我的
    └── profile-active.png
```

---

## 图标尺寸规范

| 图标类型 | 建议尺寸 |
|---------|---------|
| tabBar 图标 | 81x81 像素（小程序要求） |
| 服务类型图标 | 56rpx（约 28-32px） |
| 车型图标 | 56rpx |
| 功能入口图标 | 40-48rpx |
| 操作按钮图标 | 24-32rpx |

---

## 用户端 tabBar 图标

从 `app.json` 配置：

```json
{
  "tabBar": {
    "color": "#9CA3AF",
    "selectedColor": "#3B82F6",
    "list": [
      { "pagePath": "pages/home/home", "text": "首页" },
      { "pagePath": "pages/orderList/orderList", "text": "订单" },
      { "pagePath": "pages/messages/messages", "text": "消息" },
      { "pagePath": "pages/profile/profile", "text": "我的" }
    ]
  }
}
```

**需要下载的图标**：

| 文件名 | 用途 |
|--------|------|
| `home.png` / `home-active.png` | 首页 |
| `orders.png` / `orders-active.png` | 订单 |
| `messages.png` / `messages-active.png` | 消息 |
| `profile.png` / `profile-active.png` | 我的 |

---

## 功能图标清单

| 文件名 | 用途 | 推荐颜色 |
|--------|------|---------|
| `phone-blue.png` | 联系司机拨号 | 蓝色 #3B82F6 |
| `headset.png` | 客服中心 | 橙色 #F59E0B |
| `package.png` | 空状态/包裹 | 灰色 |
| `origin-marker.png` | 地图起点标记 | 绿色 #10B981 |
| `dest-marker.png` | 地图终点标记 | 红色/橙色 |
| `car-marker.png` | 车辆位置标记 | 蓝色 #3B82F6 |

---

## 下载来源建议

推荐图标网站：
- [Iconify](https://icon-sets.iconify.design/) - 开源图标库
- [阿里巴巴矢量图标库](https://www.iconfont.cn/) - 中文界面
- [Flaticon](https://www.flaticon.com/) - 免费图标

要求：
- 透明背景 PNG
- 纯色图标，无渐变
- 无文字、角标
