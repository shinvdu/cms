const express = require('express');
const auth = require('../middlewares/auth');

const router = express.Router();

// 公开内容 API（v1.5 先落地只读接口）
router.use('/public', require('../modules/article/public-routes'));
router.use('/public', require('../modules/category/public-routes'));

// 认证
router.use('/auth', require('../modules/auth/routes'));

// 以下均需登录
router.use(auth);

router.use('/users', require('../modules/user/routes'));
router.use('/roles', require('../modules/role/routes'));
router.use('/categories', require('../modules/category/routes'));
router.use('/tags', require('../modules/tag/routes'));
router.use('/articles', require('../modules/article/routes'));
router.use('/media', require('../modules/media/routes'));
router.use('/settings', require('../modules/setting/routes'));
router.use('/logs', require('../modules/log/routes'));
router.use('/dashboard', require('../modules/dashboard/routes'));

module.exports = router;