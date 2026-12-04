const { getPermsOfUser } = require('../utils/perms');
const { forbidden } = require('../utils/errors');

function requirePerm(code) {
  return async function requirePermMiddleware(req, res, next) {
    try {
      if (!req.user) return next(forbidden());
      const perms = await getPermsOfUser(req.user.id);
      if (!perms.includes('*') && !perms.includes(code)) {
        return next(forbidden(`无权限：${code}`));
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { requirePerm };