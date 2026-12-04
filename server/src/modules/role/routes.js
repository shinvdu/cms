const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('role:list'), controller.list);
router.get('/permissions', requirePerm('role:list'), controller.permissions);
router.post('/', requirePerm('role:create'), validate(schema.createBody), controller.create);
router.put('/:id', requirePerm('role:update'), validate(schema.idParam, 'params'), validate(schema.updateBody), controller.update);
router.delete('/:id', requirePerm('role:delete'), validate(schema.idParam, 'params'), controller.remove);

module.exports = router;