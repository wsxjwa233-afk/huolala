// utils/location.js - 位置服务工具

/**
 * 位置服务工具类
 * 用于司机位置上报、用户位置接收等功能
 */

const app = getApp();
const { cloudCall } = require('./request');

/**
 * 获取当前位置
 * @returns {Promise<object>} 位置信息
 */
function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        resolve({
          lat: res.latitude,
          lng: res.longitude,
          speed: res.speed,
          accuracy: res.accuracy,
          heading: res.heading
        });
      },
      fail: (err) => {
        console.error('获取位置失败:', err);
        reject(err);
      }
    });
  });
}

/**
 * 上报司机位置
 * @param {string} orderId 订单ID
 * @returns {Promise<boolean>}
 */
async function reportDriverLocation(orderId) {
  try {
    const location = await getCurrentLocation();
    
    await cloudCall('location', {
      action: 'updateLocation',
      orderId,
      ...location
    }, { showLoading: false, showError: false });

    return true;
  } catch (err) {
    console.error('上报位置失败:', err);
    return false;
  }
}

/**
 * 获取司机位置
 * @param {string} orderId 订单ID
 * @returns {Promise<object|null>}
 */
async function getDriverLocation(orderId) {
  try {
    const result = await cloudCall('location', {
      action: 'getDriverLocation',
      orderId
    }, { showLoading: false, showError: false });

    if (result && result.available) {
      return {
        lat: result.lat,
        lng: result.lng,
        heading: result.heading,
        speed: result.speed,
        timestamp: result.timestamp,
        isStale: result.isStale
      };
    }
    return null;
  } catch (err) {
    // 轮询场景高频调用，用 log 降噪（司机未上报位置属正常态）
    console.log('获取司机位置失败:', err);
    return null;
  }
}

/**
 * 开始位置共享
 * @param {string} orderId 订单ID
 * @returns {Promise<boolean>}
 */
async function startLocationSharing(orderId) {
  try {
    const result = await cloudCall('location', {
      action: 'startSharing',
      orderId
    }, { showLoading: false, showError: false });

    return !!result?.sessionId;
  } catch (err) {
    console.error('开始位置共享失败:', err);
    return false;
  }
}

/**
 * 停止位置共享
 * @returns {Promise<boolean>}
 */
async function stopLocationSharing() {
  try {
    await cloudCall('location', {
      action: 'stopSharing'
    }, { showLoading: false, showError: false });
    return true;
  } catch (err) {
    console.error('停止位置共享失败:', err);
    return false;
  }
}

/**
 * 位置上报管理器
 * 用于管理定时上报
 */
class LocationReporter {
  constructor(options = {}) {
    this.orderId = options.orderId || '';
    this.interval = options.interval || 10000; // 默认10秒
    this.timer = null;
    this.isRunning = false;
    this.onLocationUpdate = options.onLocationUpdate || null;
  }

  /**
   * 开始上报
   */
  start() {
    if (this.isRunning) return;
    if (!this.orderId) {
      console.error('LocationReporter: orderId is required');
      return;
    }

    this.isRunning = true;
    
    // 立即上报一次
    this.report();

    // 启动定时器
    this.timer = setInterval(() => {
      this.report();
    }, this.interval);

    console.log(`LocationReporter: started for order ${this.orderId}`);
  }

  /**
   * 停止上报
   */
  stop() {
    if (!this.isRunning) return;

    this.isRunning = false;
    
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    // 停止云端共享
    stopLocationSharing();

    console.log('LocationReporter: stopped');
  }

  /**
   * 执行单次上报
   */
  async report() {
    try {
      const location = await getCurrentLocation();
      
      await cloudCall('location', {
        action: 'updateLocation',
        orderId: this.orderId,
        ...location
      }, { showLoading: false, showError: false });

      // 触发回调
      if (this.onLocationUpdate) {
        this.onLocationUpdate(location);
      }
    } catch (err) {
      console.error('LocationReporter: report failed', err);
    }
  }

  /**
   * 更新订单ID
   */
  setOrderId(orderId) {
    this.orderId = orderId;
  }
}

/**
 * 位置轮询监听器
 * 用于用户端定时获取司机位置
 */
class LocationListener {
  constructor(options = {}) {
    this.orderId = options.orderId || '';
    this.interval = options.interval || 5000; // 默认5秒
    this.timer = null;
    this.isRunning = false;
    this.onLocationUpdate = options.onLocationUpdate || null;
    this.lastLocation = null;
  }

  /**
   * 开始监听
   */
  async start() {
    if (this.isRunning) return;
    if (!this.orderId) {
      console.error('LocationListener: orderId is required');
      return;
    }

    this.isRunning = true;
    
    // 立即获取一次
    await this.fetch();

    // 启动定时器
    this.timer = setInterval(() => {
      this.fetch();
    }, this.interval);

    console.log(`LocationListener: started for order ${this.orderId}`);
  }

  /**
   * 停止监听
   */
  stop() {
    if (!this.isRunning) return;

    this.isRunning = false;
    
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    console.log('LocationListener: stopped');
  }

  /**
   * 获取一次位置
   */
  async fetch() {
    try {
      const location = await getDriverLocation(this.orderId);
      
      if (location && location.lat && location.lng) {
        // 检查位置是否有变化
        const isChanged = !this.lastLocation || 
          Math.abs(location.lat - this.lastLocation.lat) > 0.0001 ||
          Math.abs(location.lng - this.lastLocation.lng) > 0.0001;

        if (isChanged || !this.lastLocation) {
          this.lastLocation = location;
          
          // 触发回调
          if (this.onLocationUpdate) {
            this.onLocationUpdate(location);
          }
        }
      }
    } catch (err) {
      console.error('LocationListener: fetch failed', err);
    }
  }

  /**
   * 更新订单ID
   */
  setOrderId(orderId) {
    this.orderId = orderId;
  }
}

module.exports = {
  getCurrentLocation,
  reportDriverLocation,
  getDriverLocation,
  startLocationSharing,
  stopLocationSharing,
  LocationReporter,
  LocationListener
};
