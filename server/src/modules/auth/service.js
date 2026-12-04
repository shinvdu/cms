const knex = require('../../db/knex');
const { AppError, unauthorized } = require('../../utils/errors');
const { verifyPassword, hashPassword, isStrongPassword } = require('../../utils/password');
const {
  signAccessToken, createRefreshToken, hashToken, refreshExpiryDate,
} = require('../../utils/jwt');

function serializeUser(user) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    email: user.email,
    avatar: user.avatar,
    status: user.status,
    mustChangePassword: Boolean(user.must_change_password),
    lastLoginAt: user.last_login_at,
  };
}

async function getUserRoles(userId) {
  return knex('user_roles as ur')
    .join('roles as r', 'r.id', 'ur.role_id')
    .where('ur.user_id', userId)
    .select('r.id', 'r.code', 'r.name');
}

async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = createRefreshToken();
  await knex('refresh_tokens').insert({
    user_id: user.id,
    token_hash: hashToken(refreshToken),
    expires_at: refreshExpiryDate().toISOString(),
  });
  return { accessToken, refreshToken };
}

async function login({ username, password }) {
  const user = await knex('users').where('username', username).first();
  const matched = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !matched) throw unauthorized('用户名或密码错误', 40101);
  if (user.status !== 1) throw unauthorized('账号已被禁用', 40101);

  const now = new Date().toISOString();
  await knex('users').where('id', user.id).update({ last_login_at: now, updated_at: now });
  const tokens = await issueTokens(user);
  return { ...tokens, user: serializeUser(user) };
}

async function refresh(refreshToken) {
  const tokenHash = hashToken(refreshToken);
  const row = await knex('refresh_tokens').where('token_hash', tokenHash).first();
  if (!row || row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
    throw unauthorized('刷新令牌无效或已过期', 40102);
  }
  const user = await knex('users').where('id', row.user_id).first();
  if (!user || user.status !== 1) throw unauthorized('账号不存在或已被禁用', 40102);

  // 轮换：旧令牌立即吊销
  await knex('refresh_tokens').where('id', row.id).update({ revoked_at: new Date().toISOString() });
  const tokens = await issueTokens(user);
  return { ...tokens, user: serializeUser(user), userId: user.id };
}

async function logout(userId, refreshToken) {
  const now = new Date().toISOString();
  if (refreshToken) {
    await knex('refresh_tokens')
      .where({ user_id: userId, token_hash: hashToken(refreshToken) })
      .update({ revoked_at: now });
  } else {
    await knex('refresh_tokens').where({ user_id: userId }).whereNull('revoked_at').update({ revoked_at: now });
  }
}

async function me(userId) {
  const user = await knex('users').where('id', userId).first();
  if (!user) throw unauthorized();
  const roles = await getUserRoles(userId);
  const { getPermsOfUser } = require('../../utils/perms');
  const permissions = await getPermsOfUser(userId);
  return { ...serializeUser(user), roles, permissions };
}

async function changePassword(userId, { oldPassword, newPassword }) {
  const user = await knex('users').where('id', userId).first();
  if (!user) throw unauthorized();
  if (!(await verifyPassword(oldPassword, user.password_hash))) {
    throw new AppError('原密码错误', 40001, 400, { oldPassword: ['原密码错误'] });
  }
  if (!isStrongPassword(newPassword)) {
    throw new AppError('新密码需至少 8 位且包含字母和数字', 40001, 400, {
      newPassword: ['新密码需至少 8 位且包含字母和数字'],
    });
  }
  const now = new Date().toISOString();
  await knex('users').where('id', userId).update({
    password_hash: await hashPassword(newPassword),
    must_change_password: 0,
    updated_at: now,
  });
  // 修改密码后吊销全部刷新令牌，其他会话需重新登录
  await knex('refresh_tokens').where('user_id', userId).whereNull('revoked_at').update({ revoked_at: now });
}

module.exports = { login, refresh, logout, me, changePassword, serializeUser, getUserRoles };