const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { AppError } = require('../utils/errors');

const ALLOWED = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/gif': ['.gif'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/zip': ['.zip'],
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const now = new Date();
    const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const dir = path.join(config.uploadDir, rel);
    try {
      ensureDir(dir);
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = ALLOWED[file.mimetype] || [];
    // 一旦进入这里，扩展名已在 fileFilter 校验；兜底使用 mimetype 对应扩展名。
    const safeExt = allowedExts.includes(ext) ? ext : allowedExts[0] || '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter(req, file, cb) {
    const allowedExts = ALLOWED[file.mimetype];
    if (!allowedExts) {
      return cb(new AppError('不支持的文件类型', 41501, 415));
    }
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowedExts.includes(ext)) {
      return cb(new AppError('文件扩展名与类型不匹配', 41501, 415));
    }
    cb(null, true);
  },
});

function relativeUploadPath(absPath) {
  return path.relative(config.uploadDir, absPath).split(path.sep).join('/');
}

function publicUploadUrl(absPath) {
  return `/uploads/${relativeUploadPath(absPath)}`;
}

module.exports = {
  uploadSingle: upload.single('file'),
  ALLOWED,
  MAX_FILE_SIZE,
  relativeUploadPath,
  publicUploadUrl,
};