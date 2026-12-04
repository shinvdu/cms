const service = require('./service');
const { ok } = require('../../utils/response');

async function stats(req, res) {
  return ok(res, await service.stats());
}

module.exports = { stats };