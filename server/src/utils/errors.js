class AppError extends Error {
  constructor(message, code = 50000, status = 500, data = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

const badRequest = (message, code = 40001, data = null) => new AppError(message, code, 400, data);
const unauthorized = (message = '未登录或登录已过期', code = 40101) => new AppError(message, code, 401);
const forbidden = (message = '无权限', code = 40301) => new AppError(message, code, 403);
const notFound = (message = '资源不存在') => new AppError(message, 40401, 404);
const conflict = (message = '数据冲突', code = 40901) => new AppError(message, code, 409);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };