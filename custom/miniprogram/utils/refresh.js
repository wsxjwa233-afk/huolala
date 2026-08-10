// utils/refresh.js - 智能刷新策略

/**
 * 刷新策略管理
 * 根据页面状态智能判断是否需要刷新数据
 */

/**
 * 刷新策略配置
 */
const STRATEGIES = {
  // 订单列表：离开超过5分钟需要刷新
  ORDER_LIST: {
    staleTime: 5 * 60 * 1000, // 5分钟
    forceRefresh: true // 强制刷新
  },

  // 订单详情：离开超过2分钟需要刷新
  ORDER_DETAIL: {
    staleTime: 2 * 60 * 1000, // 2分钟
    forceRefresh: false
  },

  // 消息列表：离开超过1分钟需要刷新
  MESSAGE_LIST: {
    staleTime: 1 * 60 * 1000, // 1分钟
    forceRefresh: true
  },

  // 钱包：离开超过30秒需要刷新
  WALLET: {
    staleTime: 30 * 1000, // 30秒
    forceRefresh: true
  }
};

// 页面最后访问时间记录
const lastVisitTimes = new Map();

/**
 * 记录页面访问时间
 * @param {string} pageName 页面名称
 */
function recordVisit(pageName) {
  lastVisitTimes.set(pageName, Date.now());
}

/**
 * 检查是否需要刷新
 * @param {string} pageName 页面名称
 * @param {string} strategyName 策略名称
 * @returns {boolean} 是否需要刷新
 */
function shouldRefresh(pageName, strategyName = pageName) {
  const strategy = STRATEGIES[strategyName];
  if (!strategy) {
    // 没有配置策略，默认需要刷新
    return true;
  }

  const lastVisit = lastVisitTimes.get(pageName);
  if (!lastVisit) {
    // 首次访问，需要刷新
    return true;
  }

  const elapsed = Date.now() - lastVisit;
  return elapsed > strategy.staleTime;
}

/**
 * 判断是否应该显示"刷新成功"提示
 * @param {string} pageName 页面名称
 * @returns {boolean}
 */
function shouldShowRefreshTip(pageName) {
  // 仅在从后台切回前台时显示
  const lastVisit = lastVisitTimes.get(pageName);
  if (!lastVisit) return false;

  const elapsed = Date.now() - lastVisit;
  // 离开超过10秒才显示
  return elapsed > 10 * 1000;
}

/**
 * 获取页面新鲜度状态
 * @param {string} pageName 页面名称
 * @returns {object} { isStale, elapsed, strategy }
 */
function getFreshness(pageName) {
  const strategyName = pageName;
  const strategy = STRATEGIES[strategyName];
  const lastVisit = lastVisitTimes.get(pageName);

  if (!lastVisit) {
    return { isStale: true, elapsed: null, strategy };
  }

  const elapsed = Date.now() - lastVisit;
  const isStale = strategy ? elapsed > strategy.staleTime : true;

  return { isStale, elapsed, strategy };
}

/**
 * 下拉刷新配置工厂
 * @param {string} pageName 页面名称
 * @param {Function} refreshFn 刷新函数
 * @returns {object} Page 配置对象
 */
function createRefreshConfig(pageName, refreshFn) {
  return {
    onPullDownRefresh() {
      recordVisit(pageName);
      Promise.resolve(refreshFn())
        .finally(() => {
          wx.stopPullDownRefresh();
        });
    },

    onShow() {
      recordVisit(pageName);

      // 检查是否需要自动刷新
      if (shouldRefresh(pageName)) {
        Promise.resolve(refreshFn())
          .then(() => {
            // 如果离开时间较长，显示刷新成功
            if (shouldShowRefreshTip(pageName)) {
              wx.showToast({
                title: '已刷新',
                icon: 'success',
                duration: 1000
              });
            }
          });
      }
    },

    onHide() {
      recordVisit(pageName);
    }
  };
}

/**
 * 监听 App 后台切换
 */
function initAppRefreshListener() {
  if (wx.onAppShow) {
    wx.onAppShow((res) => {
      // 从后台恢复时，触发所有页面的刷新检查
      lastVisitTimes.forEach((_, pageName) => {
        // 通知页面刷新
        const eventChannel = getCurrentPages().find(
          p => p.route === pageName
        );
        if (eventChannel && eventChannel.checkAndRefresh) {
          eventChannel.checkAndRefresh();
        }
      });
    });
  }
}

/**
 * 防抖刷新
 * @param {Function} fn 要执行的刷新函数
 * @param {number} delay 防抖延迟（毫秒）
 * @returns {Function}
 */
function debounceRefresh(fn, delay = 300) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
}

/**
 * 节流刷新
 * @param {Function} fn 要执行的刷新函数
 * @param {number} limit 最小间隔（毫秒）
 * @returns {Function}
 */
function throttleRefresh(fn, limit = 1000) {
  let lastRun = 0;
  return function (...args) {
    const now = Date.now();
    if (now - lastRun >= limit) {
      lastRun = now;
      fn.apply(this, args);
    }
  };
}

module.exports = {
  STRATEGIES,
  recordVisit,
  shouldRefresh,
  shouldShowRefreshTip,
  getFreshness,
  createRefreshConfig,
  initAppRefreshListener,
  debounceRefresh,
  throttleRefresh
};
