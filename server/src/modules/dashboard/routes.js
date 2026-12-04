const express = require('express');
const controller = require('./controller');
const { requirePerm } = require('../../middlewares/permission');

const router = express.Router();

router.get('/stats', requirePerm('dashboard:view'), controller.stats);

module.exports = router;