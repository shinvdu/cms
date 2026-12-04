const service = require('./service');
const { ok, created } = require('../../utils/response');

async function list(req, res) {
  return ok(res, await service.list(req.validated.query));
}

async function detail(req, res) {
  return ok(res, await service.detail(req.validated.params.id));
}

async function create(req, res) {
  return created(res, await service.create(req.validated.body, req.user.id), '草稿已创建');
}

async function update(req, res) {
  return ok(res, await service.update(req.validated.params.id, req.validated.body), '保存成功');
}

async function setStatus(req, res) {
  return ok(res, await service.setStatus(req.validated.params.id, req.validated.body), '状态已更新');
}

async function setTop(req, res) {
  return ok(res, await service.setTop(req.validated.params.id, req.validated.body.isTop), '置顶已更新');
}

async function remove(req, res) {
  await service.remove(req.validated.params.id);
  return ok(res, null, '文章已删除');
}

async function publicList(req, res) {
  return ok(res, await service.publicList(req.validated.query));
}

async function publicDetail(req, res) {
  return ok(res, await service.publicDetail(req.validated.params.slug));
}

module.exports = { list, detail, create, update, setStatus, setTop, remove, publicList, publicDetail };