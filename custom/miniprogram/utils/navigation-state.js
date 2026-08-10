// utils/navigation-state.js - 跨 tab 状态传递

let pendingState = null;

function setPendingState(value) {
  pendingState = value;
  try {
    wx.setStorageSync('nav_state', value);
  } catch (e) {}
}

function popPendingState() {
  let value = pendingState;
  if (!value) {
    try {
      value = wx.getStorageSync('nav_state');
      if (value) {
        wx.removeStorageSync('nav_state');
      }
    } catch (e) {}
  }
  pendingState = null;
  return value;
}

function clearPendingState() {
  pendingState = null;
  try {
    wx.removeStorageSync('nav_state');
  } catch (e) {}
}

module.exports = {
  setPendingState,
  popPendingState,
  clearPendingState
};
