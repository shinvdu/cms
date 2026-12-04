const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('category:list'), controller.list);
router.post('/', requirePerm('category:create'), validate(schema.createBody), controller.create);
router.put('/:id', requirePerm('category:update'), validate(schema.idParam, 'params'), validate(schema.updateBody), controller.update);
router.delete('/:id', requirePerm('category:delete'), validate(schema.idParam, 'params'), controller.remove);

module.exports = router;