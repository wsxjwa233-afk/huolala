/**
 * Store 基类
 * 提供统一的状态管理能力，支持订阅和持久化
 */

const STORAGE_KEY = 'app_store';
const SUBSCRIPTION_PREFIX = 'sub_';

// 全局订阅ID计数器
let subscriptionIdCounter = 0;

class Store {
  constructor(name, options = {}) {
    this.name = name;
    this.state = {};
    this.subscriptions = new Map(); // subscriptionId -> { key, callback }
    this.keySubscriptions = new Map(); // key -> Set<subscriptionId>
    this.persistent = options.persistent !== false; // 默认启用持久化
    this.listeners = []; // 通用监听器

    // 从持久化恢复状态
    this._restore();
  }

  /**
   * 从本地存储恢复状态
   */
  _restore() {
    if (!this.persistent) return;

    try {
      const stored = wx.getStorageSync(STORAGE_KEY);
      if (stored && stored[this.name]) {
        this.state = { ...this.state, ...stored[this.name] };
      }
    } catch (err) {
      console.error(`[Store:${this.name}] 恢复状态失败:`, err);
    }
  }

  /**
   * 保存状态到本地存储
   */
  _persist() {
    if (!this.persistent) return;

    try {
      const stored = wx.getStorageSync(STORAGE_KEY) || {};
      stored[this.name] = this.state;
      wx.setStorageSync(STORAGE_KEY, stored);
    } catch (err) {
      console.error(`[Store:${this.name}] 保存状态失败:`, err);
    }
  }

  /**
   * 获取状态值
   * @param {string} key 状态键
   * @returns {any} 状态值
   */
  get(key) {
    if (key) {
      return this.state[key];
    }
    return this.getState();
  }

  /**
   * 设置状态值
   * @param {string|object} key 状态键或包含多个键值对的对象
   * @param {any} value 状态值（当 key 为字符串时）
   */
  set(key, value) {
    const updates = typeof key === 'object' ? key : { [key]: value };

    // 记录旧值并更新状态
    const changes = {};
    for (const [k, v] of Object.entries(updates)) {
      const oldValue = this.state[k];
      if (oldValue !== v) {
        changes[k] = { oldValue, newValue: v };
        this.state[k] = v;
      }
    }

    // 触发订阅
    for (const [k, change] of Object.entries(changes)) {
      this._notifySubscribers(k, change.oldValue, change.newValue);
    }

    // 持久化
    this._persist();
  }

  /**
   * 获取完整状态快照
   * @returns {object} 状态对象
   */
  getState() {
    return { ...this.state };
  }

  /**
   * 重置状态
   */
  reset() {
    this.state = {};
    this._persist();
  }

  /**
   * 订阅状态变更
   * @param {string} key 状态键
   * @param {Function} callback 回调函数 (newValue, oldValue) => void
   * @returns {string} 订阅ID
   */
  subscribe(key, callback) {
    const subscriptionId = SUBSCRIPTION_PREFIX + (++subscriptionIdCounter);

    this.subscriptions.set(subscriptionId, { key, callback });

    if (!this.keySubscriptions.has(key)) {
      this.keySubscriptions.set(key, new Set());
    }
    this.keySubscriptions.get(key).add(subscriptionId);

    return subscriptionId;
  }

  /**
   * 取消订阅
   * @param {string} subscriptionId 订阅ID
   */
  unsubscribe(subscriptionId) {
    const subscription = this.subscriptions.get(subscriptionId);
    if (subscription) {
      const keySubs = this.keySubscriptions.get(subscription.key);
      if (keySubs) {
        keySubs.delete(subscriptionId);
        if (keySubs.size === 0) {
          this.keySubscriptions.delete(subscription.key);
        }
      }
      this.subscriptions.delete(subscriptionId);
    }
  }

  /**
   * 取消所有订阅
   */
  unsubscribeAll() {
    this.subscriptions.clear();
    this.keySubscriptions.clear();
  }

  /**
   * 通知订阅者
   */
  _notifySubscribers(key, oldValue, newValue) {
    const keySubs = this.keySubscriptions.get(key);
    if (keySubs) {
      for (const subId of keySubs) {
        const subscription = this.subscriptions.get(subId);
        if (subscription && subscription.callback) {
          try {
            subscription.callback(newValue, oldValue);
          } catch (err) {
            console.error(`[Store:${this.name}] 订阅回调执行失败:`, err);
          }
        }
      }
    }

    // 触发通用监听器
    for (const listener of this.listeners) {
      try {
        listener({ key, oldValue, newValue, store: this.name });
      } catch (err) {
        console.error(`[Store:${this.name}] 监听器执行失败:`, err);
      }
    }
  }

  /**
   * 添加通用监听器
   * @param {Function} listener (event) => void
   */
  addListener(listener) {
    this.listeners.push(listener);
  }

  /**
   * 移除通用监听器
   * @param {Function} listener
   */
  removeListener(listener) {
    const index = this.listeners.indexOf(listener);
    if (index > -1) {
      this.listeners.splice(index, 1);
    }
  }
}

module.exports = Store;
