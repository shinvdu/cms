const service = require('./service');
const { ok, created } = require('../../utils/response');

async function list(req, res) {
  return ok(res, await service.list(req.validated.query));
}

async function create(req, res) {
  const result = await service.create(req.validated.body);
  return created(res, result, '创建成功');
}

async function update(req, res) {
  const result = await service.update(req.validated.params.id, req.validated.body);
  return ok(res, result, '更新成功');
}

async function setStatus(req, res) {
  const result = await service.setStatus(req.validated.params.id, req.validated.body.status, req.user.id);
  return ok(res, result, '状态已更新');
}

async function resetPassword(req, res) {
  const result = await service.resetPassword(req.validated.params.id, req.validated.body.password);
  return ok(res, result, '密码已重置');
}

async function roleOptions(req, res) {
  return ok(res, await service.roleOptions());
}

module.exports = { list, create, update, setStatus, resetPassword, roleOptions };