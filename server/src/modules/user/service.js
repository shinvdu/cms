const knex = require('../../db/knex');
const { getPagination, pageResult } = require('../../utils/pagination');
const { conflict, notFound, badRequest } = require('../../utils/errors');
const { hashPassword } = require('../../utils/password');
const { clearPermCache } = require('../../utils/perms');

function serializeUser(row, roles = []) {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    email: row.email,
    avatar: row.avatar,
    status: row.status,
    mustChangePassword: Boolean(row.must_change_password),
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    roles,
  };
}

async function list(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('users');
  if (query.keyword) {
    const kw = `%${query.keyword}%`;
    base.where((b) => b.where('username', 'like', kw).orWhere('nickname', 'like', kw).orWhere('email', 'like', kw));
  }
  if (query.status !== undefined) base.where('status', query.status);

  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'id' }).first();
  const rows = await base.clone()
    .select('*')
    .orderBy('id', 'asc')
    .limit(pageSize)
    .offset(offset);

  const ids = rows.map((r) => r.id);
  const roleRows = ids.length
    ? await knex('user_roles as ur')
      .join('roles as r', 'r.id', 'ur.role_id')
      .whereIn('ur.user_id', ids)
      .select('ur.user_id', 'r.id', 'r.code', 'r.name')
    : [];
  const rolesByUser = {};
  for (const r of roleRows) {
    rolesByUser[r.user_id] = rolesByUser[r.user_id] || [];
    rolesByUser[r.user_id].push({ id: r.id, code: r.code, name: r.name });
  }
  return pageResult(rows.map((r) => serializeUser(r, rolesByUser[r.id] || [])), countRow.total, page, pageSize);
}

async function assertRoles(roleIds) {
  if (!roleIds || !roleIds.length) return [];
  const roles = await knex('roles').whereIn('id', roleIds).where('status', 1);
  if (roles.length !== new Set(roleIds).size) throw badRequest('包含不存在的角色');
  return roles;
}

async function create(data) {
  const exists = await knex('users').where('username', data.username).first();
  if (exists) throw conflict('用户名已存在');
  if (data.email) {
    const emailExists = await knex('users').where('email', data.email).first();
    if (emailExists) throw conflict('邮箱已被使用');
  }
  await assertRoles(data.roleIds);
  const passwordHash = await hashPassword(data.password);
  let userId;
  await knex.transaction(async (trx) => {
    const inserted = await trx('users').insert({
      username: data.username,
      password_hash: passwordHash,
      nickname: data.nickname || data.username,
      email: data.email,
      status: 1,
      must_change_password: 1,
    });
    userId = Array.isArray(inserted) ? inserted[0] : inserted;
    if (data.roleIds.length) {
      await trx('user_roles').insert(data.roleIds.map((roleId) => ({ user_id: userId, role_id: roleId })));
    }
  });
  return { id: userId };
}

async function update(id, data) {
  const user = await knex('users').where('id', id).first();
  if (!user) throw notFound('用户不存在');
  if (data.username && data.username !== user.username) {
    const exists = await knex('users').where('username', data.username).whereNot('id', id).first();
    if (exists) throw conflict('用户名已存在');
  }
  if (data.email && data.email !== user.email) {
    const exists = await knex('users').where('email', data.email).whereNot('id', id).first();
    if (exists) throw conflict('邮箱已被使用');
  }
  if (data.roleIds) await assertRoles(data.roleIds);

  const patch = { updated_at: new Date().toISOString() };
  if (data.username !== undefined) patch.username = data.username;
  if (data.nickname !== undefined) patch.nickname = data.nickname;
  if (data.email !== undefined) patch.email = data.email || null;

  await knex.transaction(async (trx) => {
    await trx('users').where('id', id).update(patch);
    if (data.roleIds) {
      await trx('user_roles').where('user_id', id).del();
      if (data.roleIds.length) {
        await trx('user_roles').insert(data.roleIds.map((roleId) => ({ user_id: id, role_id: roleId })));
      }
    }
  });
  clearPermCache(id);
  return { id };
}

async function setStatus(id, status, currentUserId) {
  if (id === currentUserId && status === 0) throw badRequest('不能禁用当前登录账号');
  const user = await knex('users').where('id', id).first();
  if (!user) throw notFound('用户不存在');
  await knex('users').where('id', id).update({ status, updated_at: new Date().toISOString() });
  clearPermCache(id);
  if (status === 0) {
    await knex('refresh_tokens').where('user_id', id).whereNull('revoked_at').update({ revoked_at: new Date().toISOString() });
  }
  return { id, status };
}

async function resetPassword(id, password) {
  const user = await knex('users').where('id', id).first();
  if (!user) throw notFound('用户不存在');
  const now = new Date().toISOString();
  await knex('users').where('id', id).update({
    password_hash: await hashPassword(password),
    must_change_password: 1,
    updated_at: now,
  });
  await knex('refresh_tokens').where('user_id', id).whereNull('revoked_at').update({ revoked_at: now });
  return { id };
}

async function roleOptions() {
  return knex('roles').where('status', 1).select('id', 'code', 'name');
}

module.exports = { list, create, update, setStatus, resetPassword, roleOptions, serializeUser };