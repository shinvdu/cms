const knex = require('../../db/knex');
const { getPagination, pageResult } = require('../../utils/pagination');
const { conflict, notFound } = require('../../utils/errors');

async function list(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('tags');
  if (query.keyword) base.where('name', 'like', `%${query.keyword}%`);

  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'id' }).first();
  const rows = await base.clone().select('*').orderBy('id', 'desc').limit(pageSize).offset(offset);

  const ids = rows.map((r) => r.id);
  const counts = ids.length
    ? await knex('article_tags as at')
      .join('articles as a', 'a.id', 'at.article_id')
      .whereNull('a.deleted_at')
      .whereIn('at.tag_id', ids)
      .groupBy('at.tag_id')
      .select('at.tag_id')
      .count({ total: 'at.article_id' })
    : [];
  const countByTag = Object.fromEntries(counts.map((c) => [c.tag_id, Number(c.total)]));

  return pageResult(rows.map((r) => ({
    id: r.id,
    name: r.name,
    createdAt: r.created_at,
    count: countByTag[r.id] || 0,
  })), countRow.total, page, pageSize);
}

async function create(name) {
  const exists = await knex('tags').where('name', name).first();
  if (exists) throw conflict('标签已存在');
  const inserted = await knex('tags').insert({ name });
  return { id: Array.isArray(inserted) ? inserted[0] : inserted, name };
}

async function update(id, name) {
  const tag = await knex('tags').where('id', id).first();
  if (!tag) throw notFound('标签不存在');
  const exists = await knex('tags').where('name', name).whereNot('id', id).first();
  if (exists) throw conflict('标签已存在');
  await knex('tags').where('id', id).update({ name });
  return { id, name };
}

async function remove(id) {
  const tag = await knex('tags').where('id', id).first();
  if (!tag) throw notFound('标签不存在');
  await knex('tags').where('id', id).del();
  return { id };
}

module.exports = { list, create, update, remove };