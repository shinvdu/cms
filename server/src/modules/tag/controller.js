const service = require('./service');
const { ok, created } = require('../../utils/response');

async function list(req, res) {
  return ok(res, await service.list(req.validated.query));
}

async function create(req, res) {
  return created(res, await service.create(req.validated.body.name), '创建成功');
}

async function update(req, res) {
  return ok(res, await service.update(req.validated.params.id, req.validated.body.name), '更新成功');
}

async function remove(req, res) {
  await service.remove(req.validated.params.id);
  return ok(res, null, '删除成功');
}

module.exports = { list, create, update, remove };