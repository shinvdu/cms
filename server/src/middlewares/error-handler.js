const multer = require('multer');
const { AppError } = require('../utils/errors');
const { fail } = require('../utils/response');
const logger = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return fail(res, 41301, '上传文件过大（单文件上限 10MB）', 413);
    }
    return fail(res, 40001, `上传失败：${err.message}`, 400);
  }

  if (err instanceof AppError) {
    return fail(res, err.code, err.message, err.status, err.data);
  }

  if (err.type === 'entity.parse.failed') {
    return fail(res, 40001, '请求体不是合法的 JSON', 400);
  }

  if (err.type === 'entity.too.large') {
    return fail(res, 41301, '请求体过大', 413);
  }

  const sqliteCode = String(err.code || '');
  if (sqliteCode.startsWith('SQLITE_CONSTRAINT')) {
    const message = /UNIQUE/.test(err.message || '') ? '数据已存在（唯一性冲突）' : '数据约束冲突';
    return fail(res, 40901, message, 409);
  }

  logger.error({ err, method: req.method, url: req.originalUrl }, '未处理的服务端错误');
  return fail(res, 50000, '服务器内部错误', 500);
}

module.exports = errorHandler;