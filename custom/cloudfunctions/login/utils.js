// 云函数响应封装
// 注意：使用普通函数而非 class，避免微信云函数环境的兼容性问题
function SuccessModel(data, message = '操作成功') {
  return {
    code: 0,
    message,
    data,
    timestamp: Date.now()
  };
}

function ErrorModel(code, message = '操作失败', data = null) {
  return {
    code,
    message,
    data,
    timestamp: Date.now()
  };
}

module.exports = {
  SuccessModel,
  ErrorModel
};
