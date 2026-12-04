const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('setting:view'), controller.getSettings);
router.put('/', requirePerm('setting:update'), validate(schema.updateBody), controller.updateSettings);

module.exports = router;