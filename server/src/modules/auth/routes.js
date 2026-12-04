const express = require('express');
const rateLimit = require('express-rate-limit');
const controller = require('./controller');
const validate = require('../../middlewares/validate');
const auth = require('../../middlewares/auth');
const config = require('../../config');
const { loginSchema, refreshSchema, logoutSchema, changePasswordSchema } = require('./schema');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.isTest ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => `${req.ip}:${(req.body && req.body.username) || ''}`,
  handler: (req, res) => res.status(429).json({
    code: 42901,
    message: '登录尝试过于频繁，请稍后再试',
    data: null,
  }),
});

router.post('/login', loginLimiter, validate(loginSchema), controller.login);
router.post('/refresh', validate(refreshSchema), controller.refresh);
router.post('/logout', auth, validate(logoutSchema), controller.logout);
router.get('/me', auth, controller.me);
router.put('/password', auth, validate(changePasswordSchema), controller.changePassword);

module.exports = router;