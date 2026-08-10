// utils/request.js - 云函数请求封装

const app = getApp()

// 响应格式检测
const isV2Format = (res) => res.result && typeof res.result.code !== 'undefined'
const isV1Format = (res) => res.result && typeof res.result.errCode !== 'undefined'

// 错误码定义
const ERROR_CODES = {
  NETWORK_ERROR: { code: -1, message: '网络连接失败，请检查网络' },
  SERVER_ERROR: { code: 500, message: '服务器繁忙，请稍后重试' },
  TIMEOUT: { code: 408, message: '请求超时，请重试' },
  NOT_LOGGED_IN: { code: 401, message: '请先登录' },
  ORDER_NOT_FOUND: { code: 2002, message: '订单不存在' },
  ORDER_CANNOT_CANCEL: { code: 2003, message: '当前状态无法取消订单' },
  INVALID_PARAMS: { code: 400, message: '参数错误' }
}

function getErrorInfo(code) {
  const entry = Object.values(ERROR_CODES).find(e => e.code === code)
  return entry || { code, message: '操作失败' }
}

function cloudCall(name, params, options) {
  params = params || {}
  options = options || {}
  var action = params.action || 'default'
  var rest = {}
  for (var key in params) {
    if (key !== 'action') {
      rest[key] = params[key]
    }
  }
  var requestData = params.data !== undefined
    ? { action: action, data: params.data }
    : { action: action, data: rest }

  console.log('[cloudCall] 调用 ' + name + ':', JSON.stringify(requestData))

  // 获取云环境ID
  var envId = app.globalData.env

  return new Promise(function(resolve, reject) {
    if (options.showLoading !== false) {
      wx.showLoading({ title: '加载中...', mask: true })
    }

    wx.cloud.callFunction({
      name: name,
      data: requestData,
      config: {
        env: envId
      },
      success: function(res) {
        if (options.showLoading !== false) {
          wx.hideLoading()
        }
        console.log('[cloudCall] ' + name + ' 返回:', JSON.stringify(res.result))

        if (isV2Format(res)) {
          if (res.result.code === 0) {
            resolve(res.result.data)
          } else {
            if (options.showError !== false) {
              wx.showToast({
                title: res.result.message || '操作失败',
                icon: 'none',
                duration: 2500
              })
            }
            reject(res.result)
          }
        } else if (isV1Format(res)) {
          resolve(res.result)
        } else {
          resolve(res.result)
        }
      },
      fail: function(err) {
        if (options.showLoading !== false) {
          wx.hideLoading()
        }
        console.error('cloudCall error:', err)
        if (options.showError !== false) {
          wx.showToast({
            title: '网络请求失败',
            icon: 'none'
          })
        }
        reject(err)
      }
    })
  })
}

function authCloudCall(name, params, options) {
  if (!app.globalData.openid) {
    wx.showToast({ title: '请先登录', icon: 'none' })
    return Promise.reject({ code: 401, message: '请先登录' })
  }
  params = params || {}
  params.openid = app.globalData.openid
  return cloudCall(name, params, options)
}

module.exports = {
  cloudCall: cloudCall,
  authCloudCall: authCloudCall,
  ERROR_CODES: ERROR_CODES,
  getErrorInfo: getErrorInfo
}
