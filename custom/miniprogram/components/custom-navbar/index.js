// components/custom-navbar/index.js
// MD3 自定义导航栏：适配状态栏 + 胶囊按钮，支持沉浸式/实心/渐变模式
Component({
  options: {
    multipleSlots: true
  },

  properties: {
    // 标题文字
    title: { type: String, value: '' },
    // 是否显示返回按钮
    showBack: { type: Boolean, value: true },
    // 返回后跳转的页面（可选，默认 navigateBack）
    backTo: { type: String, value: '' },
    // 背景模式: transparent(透明) | solid(实心白) | gradient(品牌渐变)
    mode: { type: String, value: 'solid' },
    // 文字颜色 light(白) | dark(深)
    textColor: { type: String, value: 'dark' },
    // 透明模式下内容区占位高度（避免内容顶到导航栏）
    placeholder: { type: Boolean, value: true }
  },

  data: {
    statusBarHeight: 20,
    navBarHeight: 44,
    totalHeight: 64
  },

  lifetimes: {
    attached() {
      this.initNav();
    }
  },

  methods: {
    initNav() {
      try {
        const winInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const menuRect = wx.getMenuButtonBoundingClientRect();
        const statusBarHeight = winInfo.statusBarHeight || 20;
        // 导航栏高度 = (胶囊top - 状态栏top) * 2 + 胶囊高度
        let navBarHeight = (menuRect.top - statusBarHeight) * 2 + menuRect.height;
        if (!navBarHeight || navBarHeight < 40) {
          navBarHeight = statusBarHeight * 2;
        }
        this.setData({
          statusBarHeight,
          navBarHeight,
          totalHeight: statusBarHeight + navBarHeight
        });
      } catch (e) {
        this.setData({ statusBarHeight: 20, navBarHeight: 44, totalHeight: 64 });
      }
    },

    onBack() {
      if (this.data.backTo) {
        wx.navigateTo({ url: this.data.backTo });
        return;
      }
      const pages = getCurrentPages();
      if (pages.length > 1) {
        wx.navigateBack();
      } else {
        wx.switchTab({ url: '/pages/home/home' });
      }
    }
  }
});
