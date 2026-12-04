const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('user:list'), validate(schema.listQuery, 'query'), controller.list);
router.get('/roles/options', requirePerm('user:list'), controller.roleOptions);
router.post('/', requirePerm('user:create'), validate(schema.createBody), controller.create);
router.put('/:id', requirePerm('user:update'), validate(schema.idParam, 'params'), validate(schema.updateBody), controller.update);
router.put('/:id/status', requirePerm('user:update'), validate(schema.idParam, 'params'), validate(schema.statusBody), controller.setStatus);
router.put('/:id/password', requirePerm('user:reset-password'), validate(schema.idParam, 'params'), validate(schema.resetPasswordBody), controller.resetPassword);

module.exports = router;