/**
 * UserStore - 用户状态管理
 * 管理用户信息，支持订阅和持久化
 */

const Store = require('./index');

const store = new Store('user', {
  persistent: true
});

// 预定义的状态键
const KEYS = {
  USER_INFO: 'userInfo',
  OPENID: 'openid',
  IS_LOGGED_IN: 'isLoggedIn',
  TOKEN: 'token'
};

/**
 * 获取用户信息
 */
function getUserInfo() {
  return store.get(KEYS.USER_INFO);
}

/**
 * 设置用户信息
 * @param {object} user 用户信息对象
 */
function setUserInfo(user) {
  store.set(KEYS.USER_INFO, user);
  store.set(KEYS.IS_LOGGED_IN, !!user);
}

/**
 * 获取 OpenID
 */
function getOpenid() {
  return store.get(KEYS.OPENID);
}

/**
 * 设置 OpenID
 * @param {string} openid
 */
function setOpenid(openid) {
  store.set(KEYS.OPENID, openid);
}

/**
 * 检查是否已登录
 */
function isLoggedIn() {
  return !!store.get(KEYS.IS_LOGGED_IN);
}

/**
 * 清除用户信息（退出登录）
 */
function clearUserInfo() {
  store.set({
    [KEYS.USER_INFO]: null,
    [KEYS.OPENID]: null,
    [KEYS.IS_LOGGED_IN]: false,
    [KEYS.TOKEN]: null
  });
}

/**
 * 获取 Token
 */
function getToken() {
  return store.get(KEYS.TOKEN);
}

/**
 * 设置 Token
 * @param {string} token
 */
function setToken(token) {
  store.set(KEYS.TOKEN, token);
}

/**
 * 订阅用户信息变更
 * @param {Function} callback (newUser, oldUser) => void
 * @returns {string} 订阅ID
 */
function subscribeUser(callback) {
  return store.subscribe(KEYS.USER_INFO, callback);
}

/**
 * 订阅登录状态变更
 * @param {Function} callback (isLoggedIn) => void
 * @returns {string} 订阅ID
 */
function subscribeLoginStatus(callback) {
  return store.subscribe(KEYS.IS_LOGGED_IN, callback);
}

module.exports = {
  store,
  KEYS,

  // 用户信息
  getUserInfo,
  setUserInfo,
  clearUserInfo,

  // OpenID
  getOpenid,
  setOpenid,

  // 登录状态
  isLoggedIn,

  // Token
  getToken,
  setToken,

  // 订阅
  subscribeUser,
  subscribeLoginStatus
};
