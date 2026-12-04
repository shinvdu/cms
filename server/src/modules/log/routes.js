const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('log:list'), validate(schema.listQuery, 'query'), controller.list);

module.exports = router;