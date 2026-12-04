const service = require('./service');
const { ok, created } = require('../../utils/response');

async function list(req, res) {
  return ok(res, await service.list());
}

async function create(req, res) {
  const result = await service.create(req.validated.body);
  return created(res, result, '创建成功');
}

async function update(req, res) {
  const result = await service.update(req.validated.params.id, req.validated.body);
  return ok(res, result, '更新成功');
}

async function remove(req, res) {
  await service.remove(req.validated.params.id);
  return ok(res, null, '删除成功');
}

async function permissions(req, res) {
  return ok(res, await service.permissions());
}

module.exports = { list, create, update, remove, permissions };