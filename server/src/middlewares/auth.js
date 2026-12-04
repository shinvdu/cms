const knex = require('../db/knex');
const { verifyAccessToken } = require('../utils/jwt');
const { AppError, unauthorized } = require('../utils/errors');

async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) throw unauthorized();
    let payload;
    try {
      payload = verifyAccessToken(match[1]);
    } catch {
      throw unauthorized('登录已过期，请重新登录');
    }
    const user = await knex('users').where('id', payload.sub).first();
    if (!user || user.status !== 1) throw unauthorized('账号不存在或已被禁用');
    req.user = {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      status: user.status,
      mustChangePassword: Boolean(user.must_change_password),
    };
    next();
  } catch (err) {
    next(err instanceof AppError ? err : unauthorized());
  }
}

module.exports = auth;