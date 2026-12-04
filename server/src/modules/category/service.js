const knex = require('../../db/knex');
const { conflict, notFound, badRequest } = require('../../utils/errors');
const { ensureUniqueSlug } = require('../../utils/slug');

async function countByCategory({ publishedOnly = false } = {}) {
  const query = knex('articles').whereNull('deleted_at');
  if (publishedOnly) query.where('status', 'published');
  const rows = await query
    .groupBy('category_id')
    .select('category_id')
    .count({ total: 'id' });
  return Object.fromEntries(rows.map((r) => [r.category_id, Number(r.total)]));
}

function buildTree(rows, counts) {
  const nodes = rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    parentId: r.parent_id,
    sort: r.sort,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    count: counts[r.id] || 0,
    children: [],
  }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const roots = [];
  for (const node of nodes) {
    if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId).children.push(node);
    else roots.push(node);
  }
  const sortNodes = (list) => {
    list.sort((a, b) => a.sort - b.sort || a.id - b.id);
    list.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

async function list() {
  const rows = await knex('categories').orderBy('sort', 'asc').orderBy('id', 'asc');
  return buildTree(rows, await countByCategory());
}

async function assertParent(parentId, selfId = null) {
  if (parentId === null || parentId === undefined) return;
  if (selfId && parentId === selfId) throw badRequest('不能将分类设为自己的子分类');
  const parent = await knex('categories').where('id', parentId).first();
  if (!parent) throw badRequest('父分类不存在');
  if (!selfId) return;
  // 向上追溯，防止把父级挂到自己的后代下形成环
  let current = parent;
  const seen = new Set();
  while (current && current.parent_id) {
    if (current.parent_id === selfId) throw badRequest('不能将分类移动到自己的子分类下');
    if (seen.has(current.parent_id)) break;
    seen.add(current.parent_id);
    current = await knex('categories').where('id', current.parent_id).first();
  }
}

async function create(data) {
  await assertParent(data.parentId);
  const slug = await ensureUniqueSlug(knex, 'categories', data.slug || data.name);
  const inserted = await knex('categories').insert({
    name: data.name,
    slug,
    parent_id: data.parentId,
    sort: data.sort,
    status: data.status,
  });
  const id = Array.isArray(inserted) ? inserted[0] : inserted;
  return { id, slug };
}

async function update(id, data) {
  const category = await knex('categories').where('id', id).first();
  if (!category) throw notFound('分类不存在');
  if (data.parentId !== undefined) await assertParent(data.parentId, id);

  const patch = { updated_at: new Date().toISOString() };
  if (data.name !== undefined) patch.name = data.name;
  if (data.parentId !== undefined) patch.parent_id = data.parentId;
  if (data.sort !== undefined) patch.sort = data.sort;
  if (data.status !== undefined) patch.status = data.status;
  if (data.slug !== undefined && data.slug !== category.slug) {
    patch.slug = await ensureUniqueSlug(knex, 'categories', data.slug, id);
  }
  await knex('categories').where('id', id).update(patch);
  return { id, slug: patch.slug || category.slug };
}

async function remove(id) {
  const category = await knex('categories').where('id', id).first();
  if (!category) throw notFound('分类不存在');
  const children = await knex('categories').where('parent_id', id).first();
  if (children) throw conflict('请先删除该分类下的子分类');
  await knex('categories').where('id', id).del();
  return { id };
}

async function publicTree() {
  const rows = await knex('categories').where('status', 1).orderBy('sort', 'asc').orderBy('id', 'asc');
  return buildTree(rows, await countByCategory({ publishedOnly: true }));
}

module.exports = { list, create, update, remove, publicTree };