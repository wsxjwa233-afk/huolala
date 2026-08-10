// utils/pageState.js - 页面状态持久化管理

/**
 * 页面状态持久化管理
 * 用于保存和恢复页面的滚动位置、Tab状态等
 */

/**
 * 获取页面状态
 * @param {string} pageName 页面名称
 * @returns {object} 页面状态
 */
function getPageState(pageName) {
  try {
    const key = getStateKey(pageName);
    const state = wx.getStorageSync(key);
    return state || getDefaultState(pageName);
  } catch (err) {
    console.error('获取页面状态失败:', err);
    return getDefaultState(pageName);
  }
}

/**
 * 保存页面状态
 * @param {string} pageName 页面名称
 * @param {object} state 页面状态
 */
function savePageState(pageName, state) {
  try {
    const key = getStateKey(pageName);
    const fullState = {
      ...state,
      _updatedAt: Date.now()
    };
    wx.setStorageSync(key, fullState);
  } catch (err) {
    console.error('保存页面状态失败:', err);
  }
}

/**
 * 清除页面状态
 * @param {string} pageName 页面名称
 */
function clearPageState(pageName) {
  try {
    const key = getStateKey(pageName);
    wx.removeStorageSync(key);
  } catch (err) {
    console.error('清除页面状态失败:', err);
  }
}

/**
 * 获取状态存储键名
 * @param {string} pageName 页面名称
 * @returns {string}
 */
function getStateKey(pageName) {
  return `page_state_${pageName}`;
}

/**
 * 获取默认状态
 * @param {string} pageName 页面名称
 * @returns {object}
 */
function getDefaultState(pageName) {
  const defaults = {
    orderList: {
      currentTab: 'all',
      scrollTop: 0,
      lastUpdated: null
    },
    messages: {
      currentTab: 'all',
      scrollTop: 0
    }
  };

  return defaults[pageName] || {};
}

/**
 * 检查状态是否过期（超过30分钟）
 * @param {object} state 页面状态
 * @returns {boolean}
 */
function isStateExpired(state) {
  if (!state || !state._updatedAt) return true;
  const thirtyMinutes = 30 * 60 * 1000;
  return Date.now() - state._updatedAt > thirtyMinutes;
}

// 订单列表页面状态管理
const orderListState = {
  /**
   * 获取保存的状态
   */
  getState() {
    return getPageState('orderList');
  },

  /**
   * 保存当前状态
   * @param {object} data 状态数据
   */
  saveState(data) {
    const currentState = this.getState();
    savePageState('orderList', {
      ...currentState,
      ...data
    });
  },

  /**
   * 保存滚动位置
   * @param {number} scrollTop 滚动位置
   */
  saveScrollTop(scrollTop) {
    const currentState = this.getState();
    savePageState('orderList', {
      ...currentState,
      scrollTop
    });
  },

  /**
   * 保存当前Tab
   * @param {string} tab Tab键名
   */
  saveCurrentTab(tab) {
    const currentState = this.getState();
    savePageState('orderList', {
      ...currentState,
      currentTab: tab
    });
  },

  /**
   * 清除状态
   */
  clear() {
    clearPageState('orderList');
  },

  /**
   * 检查是否过期
   */
  isExpired() {
    const state = this.getState();
    return isStateExpired(state);
  }
};

// 消息列表状态管理
const messagesState = {
  getState() {
    return getPageState('messages');
  },

  saveState(data) {
    const currentState = this.getState();
    savePageState('messages', {
      ...currentState,
      ...data
    });
  },

  saveScrollTop(scrollTop) {
    const currentState = this.getState();
    savePageState('messages', {
      ...currentState,
      scrollTop
    });
  },

  saveCurrentTab(tab) {
    const currentState = this.getState();
    savePageState('messages', {
      ...currentState,
      currentTab: tab
    });
  },

  clear() {
    clearPageState('messages');
  }
};

module.exports = {
  getPageState,
  savePageState,
  clearPageState,
  isStateExpired,
  orderListState,
  messagesState
};
