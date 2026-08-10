// 云函数响应封装
function SuccessModel(data, message) {
  if (typeof data === 'string') {
    message = data;
    data = null;
  }
  return {
    code: 0,
    message: message || '操作成功',
    data: data,
    timestamp: Date.now()
  };
}

function ErrorModel(code, message, data) {
  if (typeof code === 'string') {
    message = code;
    code = 500;
  }
  return {
    code: code,
    message: message || '操作失败',
    data: data || null,
    timestamp: Date.now()
  };
}

module.exports = {
  SuccessModel,
  ErrorModel
};
