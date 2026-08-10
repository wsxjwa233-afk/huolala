/**
 * 云函数调用工具（通过环境共享跨账号调用）
 */
const app = getApp();

const RESOURCE_APPID = 'wxc58e12c804b8411f';
const RESOURCE_ENV = 'cloud1-d7gd75mqs954fdf5b';

let cloudInstance = null;

async function getCloud() {
  if (cloudInstance) return cloudInstance;
  const c1 = new wx.cloud.Cloud({
    resourceAppid: RESOURCE_APPID,
    resourceEnv: RESOURCE_ENV,
  })
  await c1.init()
  cloudInstance = c1
  return c1
}

/**
 * 调用云函数（带登录态检查）
 */
async function callCloud(name, data = {}) {
  try {
    const c1 = await getCloud()
    const res = await c1.callFunction({ name, data })
    console.log(`[${name}] 响应:`, res);
    if (res.result && res.result.code === 0) {
      return res.result.data;
    } else {
      const msg = res.result?.message || '请求失败';
      wx.showToast({ title: msg, icon: 'none' });
      throw new Error(msg);
    }
  } catch (err) {
    console.error(`[${name}] 错误:`, err);
    if (!err.message || err.message === '请求失败') {
      wx.showToast({ title: '网络错误', icon: 'none' });
    }
    throw err;
  }
}

/**
 * 调用云函数（简化版，不处理错误）
 */
async function callCloudSimple(name, data = {}) {
  const c1 = await getCloud()
  return c1.callFunction({ name, data })
}

module.exports = {
  callCloud,
  callCloudSimple
};
