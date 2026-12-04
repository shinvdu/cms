const service = require('./service');
const { ok } = require('../../utils/response');

async function login(req, res) {
  const result = await service.login(req.validated.body);
  req.auditUserId = result.user.id;
  return ok(res, result, '登录成功');
}

async function refresh(req, res) {
  const result = await service.refresh(req.validated.body.refreshToken);
  req.auditUserId = result.userId;
  const { userId, ...data } = result;
  return ok(res, data, 'ok');
}

async function logout(req, res) {
  await service.logout(req.user.id, req.validated.body.refreshToken);
  return ok(res, null, '已退出登录');
}

async function me(req, res) {
  return ok(res, await service.me(req.user.id));
}

async function changePassword(req, res) {
  await service.changePassword(req.user.id, req.validated.body);
  return ok(res, null, '密码已修改，请重新登录');
}

module.exports = { login, refresh, logout, me, changePassword };