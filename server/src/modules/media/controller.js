const service = require('./service');
const { ok, created } = require('../../utils/response');

async function upload(req, res) {
  const result = await service.upload(req.file, req.user.id);
  return created(res, result, '上传成功');
}

async function list(req, res) {
  return ok(res, await service.list(req.validated.query));
}

async function remove(req, res) {
  await service.remove(req.validated.params.id);
  return ok(res, null, '删除成功');
}

module.exports = { upload, list, remove };