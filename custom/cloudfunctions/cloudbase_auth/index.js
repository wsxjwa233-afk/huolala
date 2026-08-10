const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  console.log('cloudbase_auth event:', event)
  console.log('FROM_APPID:', wxContext.FROM_APPID)
  console.log('FROM_OPENID:', wxContext.FROM_OPENID)

  return {
    errCode: 0,
    errMsg: '',
    auth: JSON.stringify({})
  }
}