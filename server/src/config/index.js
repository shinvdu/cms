const path = require('path');
const dotenv = require('dotenv');

const rootDir = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'server', '.env') });

const bool = (v, fallback = false) => {
  if (v === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

const env = process.env.NODE_ENV || 'development';
const isTest = env === 'test';

const serverRoot = path.resolve(__dirname, '../..');
const resolvePath = (p) => (path.isAbsolute(p) ? p : path.resolve(serverRoot, p));

const config = {
  env,
  isTest,
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me-please',
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || '2h',
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL || '7d',
  dbFile: isTest ? ':memory:' : resolvePath(process.env.DB_FILE || './data/cms.db'),
  uploadDir: isTest
    ? path.resolve(serverRoot, 'data/test-uploads')
    : resolvePath(process.env.UPLOAD_DIR || './uploads'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  logLevel: process.env.LOG_LEVEL || (isTest ? 'silent' : 'info'),
  trustProxy: Number(process.env.TRUST_PROXY || 1),
  serverRoot,
  webDistDir: path.resolve(serverRoot, '../web/dist'),
  serveWeb: bool(process.env.SERVE_WEB, !isTest && env === 'production'),
  adminInitialPassword: process.env.ADMIN_INITIAL_PASSWORD || '',
};

module.exports = config;