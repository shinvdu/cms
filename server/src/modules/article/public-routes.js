const express = require('express');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const schema = require('./schema');

const router = express.Router();

router.get('/articles', validate(schema.publicListQuery, 'query'), controller.publicList);
router.get('/articles/:slug', validate(schema.publicDetailParams, 'params'), controller.publicDetail);

module.exports = router;