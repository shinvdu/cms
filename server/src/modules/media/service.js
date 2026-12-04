const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const knex = require('../../db/knex');
const config = require('../../config');
const { detectFileType } = require('../../utils/file-signature');
const { ALLOWED } = require('../../middlewares/upload');
const { getPagination, pageResult } = require('../../utils/pagination');
const { AppError, conflict, notFound } = require('../../utils/errors');

function serializeMedia(row) {
  return {
    id: row.id,
    originalName: row.original_name,
    filename: row.filename,
    mime: row.mime,
    size: row.size,
    path: row.path,
    url: row.url,
    width: row.width,
    height: row.height,
    uploadedBy: row.uploaded_by,
    createdAt: row.created_at,
  };
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // 忽略清理失败
  }
}

async function upload(file, userId) {
  if (!file) throw new AppError('请选择要上传的文件', 40001, 400);
  const declaredMime = file.mimetype;
  const detected = detectFileType(file.path);
  const allowedExts = ALLOWED[declaredMime] || [];
  const originalExt = path.extname(file.originalname || '').toLowerCase().replace('.jpeg', '.jpg');
  const actualExt = detected ? `.${detected.ext === 'jpg' ? 'jpg' : detected.ext}` : '';

  if (!detected || detected.mime !== declaredMime
    || !allowedExts.map((e) => e.replace('.jpeg', '.jpg')).includes(actualExt)
    || (originalExt && !allowedExts.map((e) => e.replace('.jpeg', '.jpg')).includes(originalExt))) {
    safeUnlink(file.path);
    throw new AppError('文件内容与类型不匹配', 41501, 415);
  }

  let width = null;
  let height = null;
  if (declaredMime.startsWith('image/')) {
    try {
      const meta = await sharp(file.path).metadata();
      width = meta.width || null;
      height = meta.height || null;
    } catch {
      safeUnlink(file.path);
      throw new AppError('图片文件已损坏或无法识别', 41501, 415);
    }
  }

  const relative = path.relative(config.uploadDir, file.path).split(path.sep).join('/');
  const storedPath = `uploads/${relative}`;
  const url = `/uploads/${relative}`;

  try {
    const inserted = await knex('media').insert({
      original_name: path.basename(file.originalname || file.filename),
      filename: file.filename,
      mime: declaredMime,
      size: file.size,
      path: storedPath,
      url,
      width,
      height,
      uploaded_by: userId,
    });
    const id = Array.isArray(inserted) ? inserted[0] : inserted;
    const row = await knex('media').where('id', id).first();
    return serializeMedia(row);
  } catch (err) {
    safeUnlink(file.path);
    throw err;
  }
}

async function list(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('media');
  if (query.keyword) base.where('original_name', 'like', `%${query.keyword}%`);
  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'id' }).first();
  const rows = await base.clone().select('*').orderBy('id', 'desc').limit(pageSize).offset(offset);
  return pageResult(rows.map(serializeMedia), countRow.total, page, pageSize);
}

async function remove(id) {
  const media = await knex('media').where('id', id).first();
  if (!media) throw notFound('媒体文件不存在');

  const referenced = await knex('articles')
    .where((b) => b.where('cover', media.url)
      .orWhere('content', 'like', `%${media.url}%`)
      .orWhere('content_html', 'like', `%${media.url}%`))
    .first();
  if (referenced) throw conflict('该文件已被文章引用，无法删除');

  const relative = media.path.replace(/^uploads\//, '');
  safeUnlink(path.join(config.uploadDir, relative));
  await knex('media').where('id', id).del();
  return { id };
}

module.exports = { upload, list, remove, serializeMedia };