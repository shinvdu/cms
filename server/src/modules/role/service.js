const knex = require('../../db/knex');
const { conflict, notFound, badRequest } = require('../../utils/errors');
const { clearPermCache } = require('../../utils/perms');

function serializeRole(row, { permissions = [], userCount = 0 } = {}) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    isBuiltin: Boolean(row.is_builtin),
    status: row.status,
    createdAt: row.created_at,
    permissions,
    userCount,
  };
}

async function list() {
  const roles = await knex('roles').orderBy('id', 'asc');
  const roleIds = roles.map((r) => r.id);
  const permRows = roleIds.length
    ? await knex('role_permissions as rp')
      .join('permissions as p', 'p.id', 'rp.permission_id')
      .whereIn('rp.role_id', roleIds)
      .select('rp.role_id', 'p.code')
    : [];
  const counts = roleIds.length
    ? await knex('user_roles').whereIn('role_id', roleIds).groupBy('role_id').select('role_id').count({ total: 'user_id' })
    : [];
  const allPerms = roles.some((r) => r.code === 'super_admin')
    ? (await knex('permissions').select('code')).map((p) => p.code)
    : [];

  const permsByRole = {};
  for (const p of permRows) {
    permsByRole[p.role_id] = permsByRole[p.role_id] || [];
    permsByRole[p.role_id].push(p.code);
  }
  const countByRole = Object.fromEntries(counts.map((c) => [c.role_id, Number(c.total)]));

  return roles.map((r) => serializeRole(r, {
    permissions: r.code === 'super_admin' ? allPerms : permsByRole[r.id] || [],
    userCount: countByRole[r.id] || 0,
  }));
}

async function permissionRowsByCodes(codes, db = knex) {
  if (!codes.length) return [];
  const rows = await db('permissions').whereIn('code', codes);
  if (rows.length !== new Set(codes).size) throw badRequest('包含不存在的权限点');
  return rows;
}

async function syncPermissions(trx, roleId, permissionCodes) {
  const rows = await permissionRowsByCodes(permissionCodes, trx);
  await trx('role_permissions').where('role_id', roleId).del();
  if (rows.length) {
    await trx('role_permissions').insert(rows.map((p) => ({ role_id: roleId, permission_id: p.id })));
  }
}

async function create(data) {
  const exists = await knex('roles').where('code', data.code).first();
  if (exists) throw conflict('角色编码已存在');
  let roleId;
  await knex.transaction(async (trx) => {
    const inserted = await trx('roles').insert({
      code: data.code,
      name: data.name,
      description: data.description,
    });
    roleId = Array.isArray(inserted) ? inserted[0] : inserted;
    if (data.permissionCodes.length) await syncPermissions(trx, roleId, data.permissionCodes);
  });
  clearPermCache();
  return { id: roleId };
}

async function update(id, data) {
  const role = await knex('roles').where('id', id).first();
  if (!role) throw notFound('角色不存在');

  const patch = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.description !== undefined) patch.description = data.description;

  await knex.transaction(async (trx) => {
    if (Object.keys(patch).length) await trx('roles').where('id', id).update(patch);
    if (data.permissionCodes !== undefined && role.code !== 'super_admin') {
      await syncPermissions(trx, id, data.permissionCodes);
    }
  });
  clearPermCache();
  return { id };
}

async function remove(id) {
  const role = await knex('roles').where('id', id).first();
  if (!role) throw notFound('角色不存在');
  if (role.is_builtin) throw badRequest('内置角色不可删除');
  const bound = await knex('user_roles').where('role_id', id).first();
  if (bound) throw conflict('该角色下仍有用户，无法删除');
  await knex('roles').where('id', id).del();
  clearPermCache();
  return { id };
}

async function permissions() {
  return knex('permissions').orderBy('sort', 'asc').select('id', 'code', 'name', 'type', 'parent_id as parentId', 'sort');
}

module.exports = { list, create, update, remove, permissions, serializeRole };