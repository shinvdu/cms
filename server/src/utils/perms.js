const knex = require('../db/knex');

const TTL = 60 * 1000;
const cache = new Map();

async function loadPerms(userId) {
  const roles = await knex('user_roles as ur')
    .join('roles as r', 'r.id', 'ur.role_id')
    .where('ur.user_id', userId)
    .andWhere('r.status', 1)
    .select('r.id', 'r.code');

  if (roles.some((r) => r.code === 'super_admin')) return ['*'];

  const roleIds = roles.map((r) => r.id);
  if (!roleIds.length) return [];

  const rows = await knex('role_permissions as rp')
    .join('permissions as p', 'p.id', 'rp.permission_id')
    .whereIn('rp.role_id', roleIds)
    .distinct('p.code')
    .orderBy('p.code');

  return rows.map((r) => r.code);
}

async function getPermsOfUser(userId) {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.ts < TTL) return hit.perms;
  const perms = await loadPerms(userId);
  cache.set(userId, { perms, ts: Date.now() });
  return perms;
}

function clearPermCache(userId) {
  if (userId === undefined) cache.clear();
  else cache.delete(Number(userId));
}

module.exports = { getPermsOfUser, clearPermCache };