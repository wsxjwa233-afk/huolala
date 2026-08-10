/**
 * EventBus - 事件总线
 * 提供事件发布/订阅能力，用于页面间通信
 */

const EVENTS = {
  // 订单相关
  ORDER_STATUS_CHANGED: 'order:statusChanged',
  ORDER_CREATED: 'order:created',
  ORDER_CANCELLED: 'order:cancelled',
  ORDER_COMPLETED: 'order:completed',

  // 用户相关
  USER_LOGIN: 'user:login',
  USER_LOGOUT: 'user:logout',
  USER_INFO_UPDATED: 'user:infoUpdated',

  // 钱包相关
  WALLET_BALANCE_CHANGED: 'wallet:balanceChanged',
  WITHDRAW_SUCCESS: 'wallet:withdrawSuccess',

  // 通用
  STORE_UPDATED: 'store:updated',
  REQUEST_ERROR: 'app:requestError'
};

// 全局事件处理器实例
let eventBus = null;

class EventBus {
  constructor() {
    this.listeners = new Map(); // eventName -> Set<{ callback, context }>
  }

  /**
   * 订阅事件
   * @param {string} eventName 事件名称
   * @param {Function} callback 回调函数
   * @param {object} context 上下文（用于取消订阅）
   * @returns {Function} 取消订阅函数
   */
  on(eventName, callback, context) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }

    const handler = { callback, context };

    // 移除旧订阅（相同 callback）
    const handlers = this.listeners.get(eventName);
    for (const h of handlers) {
      if (h.callback === callback) {
        handlers.delete(h);
        break;
      }
    }

    handlers.add(handler);

    // 返回取消订阅函数
    return () => {
      this.off(eventName, callback);
    };
  }

  /**
   * 订阅一次性事件
   * @param {string} eventName 事件名称
   * @param {Function} callback 回调函数
   * @param {object} context 上下文
   */
  once(eventName, callback, context) {
    const wrapper = (data) => {
      this.off(eventName, wrapper);
      callback(data);
    };
    this.on(eventName, wrapper, context);
  }

  /**
   * 取消订阅
   * @param {string} eventName 事件名称
   * @param {Function} callback 回调函数
   */
  off(eventName, callback) {
    if (!this.listeners.has(eventName)) return;

    const handlers = this.listeners.get(eventName);
    for (const handler of handlers) {
      if (handler.callback === callback) {
        handlers.delete(handler);
        break;
      }
    }

    // 清理空的事件
    if (handlers.size === 0) {
      this.listeners.delete(eventName);
    }
  }

  /**
   * 取消订阅所有事件（带 context）
   * @param {object} context 上下文
   */
  offAll(context) {
    for (const [eventName, handlers] of this.listeners) {
      for (const handler of handlers) {
        if (handler.context === context) {
          handlers.delete(handler);
        }
      }
      if (handlers.size === 0) {
        this.listeners.delete(eventName);
      }
    }
  }

  /**
   * 发布事件
   * @param {string} eventName 事件名称
   * @param {any} data 事件数据
   */
  emit(eventName, data) {
    if (!this.listeners.has(eventName)) return;

    const handlers = this.listeners.get(eventName);
    const deadHandlers = [];

    for (const handler of handlers) {
      try {
        handler.callback(data);
      } catch (err) {
        console.error(`[EventBus] Event "${eventName}" handler error:`, err);
        deadHandlers.push(handler);
      }
    }

    // 清理失败的处理器
    for (const handler of deadHandlers) {
      handlers.delete(handler);
    }
  }

  /**
   * 清除所有事件订阅
   */
  clear() {
    this.listeners.clear();
  }

  /**
   * 获取事件订阅数量
   * @param {string} eventName 事件名称
   */
  listenerCount(eventName) {
    if (!this.listeners.has(eventName)) return 0;
    return this.listeners.get(eventName).size;
  }
}

// 获取全局 EventBus 实例
function getEventBus() {
  if (!eventBus) {
    eventBus = new EventBus();
  }
  return eventBus;
}

// 快捷方法
function on(eventName, callback, context) {
  return getEventBus().on(eventName, callback, context);
}

function once(eventName, callback, context) {
  return getEventBus().once(eventName, callback, context);
}

function off(eventName, callback) {
  return getEventBus().off(eventName, callback);
}

function emit(eventName, data) {
  return getEventBus().emit(eventName, data);
}

function offAll(context) {
  return getEventBus().offAll(context);
}

module.exports = {
  EventBus,
  getEventBus,
  EVENTS,
  on,
  once,
  off,
  emit,
  offAll
};
