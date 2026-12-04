const { ZodError } = require('zod');
const { AppError } = require('../utils/errors');

/**
 * Zod 校验中间件。Express 5 的 req.query 为只读 getter，
 * 因此校验结果统一放到 req.validated[source]，控制器从此读取。
 */
function validate(schema, source = 'body') {
  return async function validateMiddleware(req, res, next) {
    try {
      const result = schema.parse(req[source]);
      req.validated = req.validated || {};
      req.validated[source] = result;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const data = {};
        for (const issue of err.issues) {
          const key = issue.path.length ? issue.path.join('.') : '_';
          data[key] = data[key] || [];
          data[key].push(issue.message);
        }
        return next(new AppError('参数校验失败', 40001, 400, data));
      }
      next(err);
    }
  };
}

module.exports = validate;