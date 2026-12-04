const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');

const config = require('./config');
const logger = require('./utils/logger');
const knex = require('./db/knex');
const routes = require('./routes');
const audit = require('./middlewares/audit').audit;
const errorHandler = require('./middlewares/error-handler');
const { fail, ok } = require('./utils/response');

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

const allowedOrigins = String(config.corsOrigin || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: false,
}));

app.use(pinoHttp({ logger, autoLogging: !config.isTest }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: config.isTest ? 100000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  handler: (req, res) => fail(res, 42901, '请求过于频繁，请稍后再试', 429),
}));

app.use('/uploads', express.static(config.uploadDir, {
  index: false,
  maxAge: '7d',
  fallthrough: true,
}));

app.get('/healthz', async (req, res) => {
  try {
    await knex.raw('select 1');
    return ok(res, { status: 'ok', db: 'up', time: new Date().toISOString() });
  } catch (err) {
    return fail(res, 50000, '数据库不可用', 500);
  }
});

app.use('/api/v1', audit, routes);

app.use('/api', (req, res) => fail(res, 40401, '接口不存在', 404));

if (config.serveWeb && fs.existsSync(config.webDistDir)) {
  app.use(express.static(config.webDistDir, { index: false }));
  app.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(config.webDistDir, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;