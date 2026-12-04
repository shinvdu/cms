const service = require('./service');
const { ok } = require('../../utils/response');

async function list(req, res) {
  return ok(res, await service.list(req.validated.query));
}

module.exports = { list };