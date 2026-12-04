const service = require('./service');
const { ok } = require('../../utils/response');

async function getSettings(req, res) {
  return ok(res, await service.get());
}

async function updateSettings(req, res) {
  return ok(res, await service.update(req.validated.body), '设置已保存');
}

module.exports = { getSettings, updateSettings };