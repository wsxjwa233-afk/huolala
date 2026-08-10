// 云函数响应封装
class ResponseModel {
  constructor(code, message, data = null) {
    this.code = code;
    this.message = message;
    this.data = data;
    this.timestamp = Date.now();
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      data: this.data,
      timestamp: this.timestamp
    };
  }
}

class SuccessModel extends ResponseModel {
  constructor(data, message = '操作成功') {
    super(0, message, data);
  }
}

class ErrorModel extends ResponseModel {
  constructor(code, message = '操作失败', data = null) {
    super(code, message, data);
  }
}

module.exports = {
  SuccessModel,
  ErrorModel
};
