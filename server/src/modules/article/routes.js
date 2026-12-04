const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('article:list'), validate(schema.listQuery, 'query'), controller.list);
router.get('/:id', requirePerm('article:list'), validate(schema.idParam, 'params'), controller.detail);
router.post('/', requirePerm('article:create'), validate(schema.createBody), controller.create);
router.put('/:id', requirePerm('article:update'), validate(schema.idParam, 'params'), validate(schema.updateBody), controller.update);
router.put('/:id/status', requirePerm('article:publish'), validate(schema.idParam, 'params'), validate(schema.statusBody), controller.setStatus);
router.put('/:id/top', requirePerm('article:update'), validate(schema.idParam, 'params'), validate(schema.topBody), controller.setTop);
router.delete('/:id', requirePerm('article:delete'), validate(schema.idParam, 'params'), controller.remove);

module.exports = router;