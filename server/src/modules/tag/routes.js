const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('tag:list'), validate(schema.listQuery, 'query'), controller.list);
router.post('/', requirePerm('tag:create'), validate(schema.createBody), controller.create);
router.put('/:id', requirePerm('tag:update'), validate(schema.idParam, 'params'), validate(schema.updateBody), controller.update);
router.delete('/:id', requirePerm('tag:delete'), validate(schema.idParam, 'params'), controller.remove);

module.exports = router;