const express = require('express');
const service = require('./service');
const { ok } = require('../../utils/response');

const router = express.Router();

router.get('/categories', async (req, res) => {
  return ok(res, await service.publicTree());
});

module.exports = router;