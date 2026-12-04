const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const { requirePerm } = require('../../middlewares/permission');
const { uploadSingle } = require('../../middlewares/upload');
const schema = require('./schema');

const router = express.Router();

router.get('/', requirePerm('media:list'), validate(schema.listQuery, 'query'), controller.list);
router.post('/upload', requirePerm('media:upload'), uploadSingle, controller.upload);
router.delete('/:id', requirePerm('media:delete'), validate(schema.idParam, 'params'), controller.remove);

module.exports = router;