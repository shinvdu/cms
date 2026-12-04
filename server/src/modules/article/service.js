const knex = require('../../db/knex');
const { getPagination, pageResult } = require('../../utils/pagination');
const { notFound, badRequest } = require('../../utils/errors');
const { ensureUniqueSlug } = require('../../utils/slug');
const { sanitizeArticleHtml } = require('../../utils/sanitize');

async function fetchTags(articleIds) {
  if (!articleIds.length) return {};
  const rows = await knex('article_tags as at')
    .join('tags as t', 't.id', 'at.tag_id')
    .whereIn('at.article_id', articleIds)
    .select('at.article_id', 't.id', 't.name');
  const map = {};
  for (const r of rows) {
    map[r.article_id] = map[r.article_id] || [];
    map[r.article_id].push({ id: r.id, name: r.name });
  }
  return map;
}

function serializeArticle(row, tags = [], { withContent = false } = {}) {
  const data = {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    cover: row.cover,
    status: row.status,
    categoryId: row.category_id,
    authorId: row.author_id,
    isTop: Boolean(row.is_top),
    viewCount: row.view_count,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    category: row.category_id ? { id: row.category_id, name: row.category_name } : null,
    author: row.author_id ? {
      id: row.author_id,
      username: row.author_username,
      nickname: row.author_nickname,
    } : null,
    tags,
  };
  if (withContent) {
    data.content = row.content;
    data.contentHtml = row.content_html;
  }
  return data;
}

async function list(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('articles as a')
    .leftJoin('categories as c', 'c.id', 'a.category_id')
    .leftJoin('users as u', 'u.id', 'a.author_id')
    .whereNull('a.deleted_at');

  if (query.status) base.where('a.status', query.status);
  if (query.categoryId) base.where('a.category_id', query.categoryId);
  if (query.tagId) {
    base.whereExists(function exists() {
      this.select(knex.raw('1'))
        .from('article_tags as at')
        .whereRaw('at.article_id = a.id')
        .andWhere('at.tag_id', query.tagId);
    });
  }
  if (query.keyword) {
    const kw = `%${query.keyword}%`;
    base.where((b) => b.where('a.title', 'like', kw).orWhere('a.summary', 'like', kw));
  }

  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'a.id' }).first();
  const rows = await base.clone()
    .select(
      'a.id', 'a.title', 'a.slug', 'a.summary', 'a.cover', 'a.status',
      'a.category_id', 'a.author_id', 'a.is_top', 'a.view_count',
      'a.published_at', 'a.created_at', 'a.updated_at',
      'c.name as category_name', 'u.username as author_username', 'u.nickname as author_nickname',
    )
    .orderBy('a.is_top', 'desc')
    .orderBy(`a.${query.sortBy || 'updated_at'}`, query.order || 'desc')
    .orderBy('a.id', 'desc')
    .limit(pageSize)
    .offset(offset);

  const tagsByArticle = await fetchTags(rows.map((r) => r.id));
  return pageResult(
    rows.map((r) => serializeArticle(r, tagsByArticle[r.id] || [])),
    countRow.total,
    page,
    pageSize,
  );
}

async function detail(id) {
  const row = await knex('articles as a')
    .leftJoin('categories as c', 'c.id', 'a.category_id')
    .leftJoin('users as u', 'u.id', 'a.author_id')
    .where('a.id', id)
    .whereNull('a.deleted_at')
    .select('a.*', 'c.name as category_name', 'u.username as author_username', 'u.nickname as author_nickname')
    .first();
  if (!row) throw notFound('文章不存在');
  const tagsByArticle = await fetchTags([row.id]);
  return serializeArticle(row, tagsByArticle[row.id] || [], { withContent: true });
}

async function assertCategory(categoryId) {
  if (categoryId === null || categoryId === undefined) return;
  const category = await knex('categories').where('id', categoryId).first();
  if (!category) throw badRequest('分类不存在');
}

async function assertTags(tagIds) {
  if (!tagIds || !tagIds.length) return [];
  const unique = [...new Set(tagIds)];
  const rows = await knex('tags').whereIn('id', unique);
  if (rows.length !== unique.length) throw badRequest('包含不存在的标签');
  return rows;
}

async function syncTags(trx, articleId, tagIds) {
  await trx('article_tags').where('article_id', articleId).del();
  if (tagIds.length) {
    await trx('article_tags').insert(tagIds.map((tagId) => ({ article_id: articleId, tag_id: tagId })));
  }
}

async function create(data, authorId) {
  await assertCategory(data.categoryId);
  await assertTags(data.tagIds);
  const slug = await ensureUniqueSlug(knex, 'articles', data.slug || data.title);
  const contentHtml = sanitizeArticleHtml(data.content);
  const now = new Date().toISOString();
  let articleId;
  await knex.transaction(async (trx) => {
    const inserted = await trx('articles').insert({
      title: data.title,
      slug,
      summary: data.summary || '',
      cover: data.cover || null,
      content: data.content || '',
      content_html: contentHtml,
      status: 'draft',
      category_id: data.categoryId,
      author_id: authorId,
      is_top: data.isTop,
      created_at: now,
      updated_at: now,
    });
    articleId = Array.isArray(inserted) ? inserted[0] : inserted;
    await syncTags(trx, articleId, data.tagIds);
  });
  return { id: articleId, slug };
}

async function update(id, data) {
  const article = await knex('articles').where('id', id).whereNull('deleted_at').first();
  if (!article) throw notFound('文章不存在');
  if (data.categoryId !== undefined) await assertCategory(data.categoryId);
  if (data.tagIds !== undefined) await assertTags(data.tagIds);

  const patch = { updated_at: new Date().toISOString() };
  if (data.title !== undefined) patch.title = data.title;
  if (data.summary !== undefined) patch.summary = data.summary;
  if (data.cover !== undefined) patch.cover = data.cover;
  if (data.categoryId !== undefined) patch.category_id = data.categoryId;
  if (data.isTop !== undefined) patch.is_top = data.isTop;
  if (data.content !== undefined) {
    patch.content = data.content;
    patch.content_html = sanitizeArticleHtml(data.content);
  }
  if (data.slug !== undefined && data.slug !== article.slug) {
    patch.slug = await ensureUniqueSlug(knex, 'articles', data.slug, id);
  }

  await knex.transaction(async (trx) => {
    await trx('articles').where('id', id).update(patch);
    if (data.tagIds !== undefined) await syncTags(trx, id, data.tagIds);
  });
  return { id, slug: patch.slug || article.slug };
}

const TRANSITIONS = {
  draft: ['scheduled', 'published'],
  scheduled: ['published', 'draft'],
  published: ['draft', 'archived'],
  archived: ['draft'],
};

async function setStatus(id, { status, publishedAt }) {
  const article = await knex('articles').where('id', id).whereNull('deleted_at').first();
  if (!article) throw notFound('文章不存在');
  const current = article.status;
  if (status !== current && !TRANSITIONS[current].includes(status)) {
    throw badRequest(`不允许从 ${current} 变为 ${status}`);
  }

  let published = article.published_at;
  if (status === 'scheduled') {
    const when = publishedAt || article.published_at;
    if (!when || new Date(when).getTime() <= Date.now()) {
      throw badRequest('定时发布时间必须大于当前时间');
    }
    published = new Date(when).toISOString();
  } else if (status === 'published') {
    published = publishedAt ? new Date(publishedAt).toISOString() : (article.published_at || new Date().toISOString());
  } else if (status === 'draft') {
    published = null;
  }

  await knex('articles').where('id', id).update({
    status,
    published_at: published,
    updated_at: new Date().toISOString(),
  });
  return { id, status, publishedAt: published };
}

async function setTop(id, isTop) {
  const article = await knex('articles').where('id', id).whereNull('deleted_at').first();
  if (!article) throw notFound('文章不存在');
  await knex('articles').where('id', id).update({ is_top: isTop, updated_at: new Date().toISOString() });
  return { id, isTop };
}

async function remove(id) {
  const article = await knex('articles').where('id', id).whereNull('deleted_at').first();
  if (!article) throw notFound('文章不存在');
  await knex('articles').where('id', id).update({
    deleted_at: new Date().toISOString(),
    is_top: 0,
  });
  return { id };
}

async function publishDueArticles(now = new Date().toISOString()) {
  return knex('articles')
    .where('status', 'scheduled')
    .whereNull('deleted_at')
    .andWhere('published_at', '<=', now)
    .update({ status: 'published', updated_at: now });
}

async function publicList(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('articles as a')
    .leftJoin('categories as c', 'c.id', 'a.category_id')
    .leftJoin('users as u', 'u.id', 'a.author_id')
    .where('a.status', 'published')
    .whereNull('a.deleted_at');

  if (query.categoryId) base.where('a.category_id', query.categoryId);
  if (query.category) base.where('c.slug', query.category);
  if (query.tag) {
    base.whereExists(function exists() {
      this.select(knex.raw('1'))
        .from('article_tags as at')
        .join('tags as t', 't.id', 'at.tag_id')
        .whereRaw('at.article_id = a.id')
        .andWhere('t.name', query.tag);
    });
  }
  if (query.keyword) base.where('a.title', 'like', `%${query.keyword}%`);

  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'a.id' }).first();
  const rows = await base.clone()
    .select(
      'a.id', 'a.title', 'a.slug', 'a.summary', 'a.cover', 'a.status',
      'a.category_id', 'a.author_id', 'a.is_top', 'a.view_count', 'a.published_at',
      'a.created_at', 'a.updated_at',
      'c.name as category_name', 'u.username as author_username', 'u.nickname as author_nickname',
    )
    .orderBy('a.is_top', 'desc')
    .orderBy('a.published_at', 'desc')
    .limit(pageSize)
    .offset(offset);

  const tagsByArticle = await fetchTags(rows.map((r) => r.id));
  return pageResult(rows.map((r) => serializeArticle(r, tagsByArticle[r.id] || [])), countRow.total, page, pageSize);
}

async function publicDetail(identifier) {
  const query = knex('articles as a')
    .leftJoin('categories as c', 'c.id', 'a.category_id')
    .leftJoin('users as u', 'u.id', 'a.author_id')
    .where('a.status', 'published')
    .whereNull('a.deleted_at');

  if (/^\d+$/.test(identifier)) query.where('a.id', Number(identifier));
  else query.where('a.slug', identifier);

  const row = await query
    .select('a.*', 'c.name as category_name', 'u.username as author_username', 'u.nickname as author_nickname')
    .first();
  if (!row) throw notFound('文章不存在');

  await knex('articles').where('id', row.id).increment('view_count', 1);
  row.view_count += 1;
  const tagsByArticle = await fetchTags([row.id]);
  return serializeArticle(row, tagsByArticle[row.id] || [], { withContent: true });
}

module.exports = {
  list,
  detail,
  create,
  update,
  setStatus,
  setTop,
  remove,
  publishDueArticles,
  publicList,
  publicDetail,
  serializeArticle,
};