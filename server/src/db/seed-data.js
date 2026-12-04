const crypto = require('crypto');
const bcrypt = require('bcrypt');
const config = require('../config');

const PERMISSIONS = [
  ['dashboard:view', '查看仪表盘', 'menu'],
  ['article:list', '查看文章', 'menu'],
  ['article:create', '新建文章', 'button'],
  ['article:update', '编辑文章', 'button'],
  ['article:delete', '删除文章', 'button'],
  ['article:publish', '发布/撤回文章', 'button'],
  ['category:list', '查看分类', 'menu'],
  ['category:create', '新建分类', 'button'],
  ['category:update', '编辑分类', 'button'],
  ['category:delete', '删除分类', 'button'],
  ['tag:list', '查看标签', 'menu'],
  ['tag:create', '新建标签', 'button'],
  ['tag:update', '编辑标签', 'button'],
  ['tag:delete', '删除标签', 'button'],
  ['media:list', '查看媒体库', 'menu'],
  ['media:upload', '上传媒体', 'button'],
  ['media:delete', '删除媒体', 'button'],
  ['user:list', '查看用户', 'menu'],
  ['user:create', '新建用户', 'button'],
  ['user:update', '编辑用户', 'button'],
  ['user:delete', '删除用户', 'button'],
  ['user:reset-password', '重置密码', 'button'],
  ['role:list', '查看角色', 'menu'],
  ['role:create', '新建角色', 'button'],
  ['role:update', '编辑角色', 'button'],
  ['role:delete', '删除角色', 'button'],
  ['setting:view', '查看系统设置', 'menu'],
  ['setting:update', '修改系统设置', 'button'],
  ['log:list', '查看操作日志', 'menu'],
];

const EDITOR_PERMISSIONS = [
  'dashboard:view',
  'article:list', 'article:create', 'article:update', 'article:delete', 'article:publish',
  'category:list', 'category:create', 'category:update', 'category:delete',
  'tag:list', 'tag:create', 'tag:update', 'tag:delete',
  'media:list', 'media:upload', 'media:delete',
];

const DEFAULT_SETTINGS = {
  site_name: 'CMS 内容管理系统',
  site_logo: '',
  site_description: '专注内容生产与运营的一体化平台，支持文章撰写、审核、发布与数据统计。',
  icp_number: '京ICP备2026000000号-1',
};

const DEFAULT_CATEGORIES = [
  { name: '新闻动态', slug: 'news', parent: null, sort: 1 },
  { name: '产品资讯', slug: 'products', parent: null, sort: 2 },
  { name: '版本发布', slug: 'releases', parent: 'products', sort: 1 },
];

function randomPassword(length = 14) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i += 1) out += alphabet[bytes[i] % alphabet.length];
  // 保证同时包含字母和数字
  return `${out}7a`;
}

async function seedDatabase(knex, options = {}) {
  const log = options.log || (() => {});
  const initialPassword = options.password || config.adminInitialPassword || randomPassword();

  // 权限点
  for (let i = 0; i < PERMISSIONS.length; i += 1) {
    const [code, name, type] = PERMISSIONS[i];
    await knex('permissions')
      .insert({ code, name, type, sort: i })
      .onConflict('code')
      .merge(['name', 'type', 'sort']);
  }

  // 角色
  await knex('roles')
    .insert({
      code: 'super_admin',
      name: '超级管理员',
      description: '拥有系统全部权限，可管理用户与角色',
      is_builtin: 1,
    })
    .onConflict('code')
    .merge(['name', 'description', 'is_builtin']);

  await knex('roles')
    .insert({
      code: 'editor',
      name: '内容编辑',
      description: '文章、分类、标签与媒体库的完整管理权限',
      is_builtin: 1,
    })
    .onConflict('code')
    .merge(['name', 'description', 'is_builtin']);

  const roles = await knex('roles').whereIn('code', ['super_admin', 'editor']);
  const roleByCode = Object.fromEntries(roles.map((r) => [r.code, r]));

  // editor 角色权限
  const permRows = await knex('permissions').whereIn('code', EDITOR_PERMISSIONS);
  await knex('role_permissions').where('role_id', roleByCode.editor.id).del();
  await knex('role_permissions').insert(
    permRows.map((p) => ({ role_id: roleByCode.editor.id, permission_id: p.id })),
  );

  // 管理员
  let admin = await knex('users').where('username', 'admin').first();
  let createdAdmin = false;
  if (!admin) {
    const passwordHash = await bcrypt.hash(initialPassword, 12);
    const inserted = await knex('users').insert({
      username: 'admin',
      password_hash: passwordHash,
      nickname: '超级管理员',
      email: 'admin@example.com',
      status: 1,
      must_change_password: 1,
    });
    const id = Array.isArray(inserted) ? inserted[0] : inserted;
    admin = await knex('users').where('id', id).first();
    await knex('user_roles')
      .insert({ user_id: admin.id, role_id: roleByCode.super_admin.id })
      .onConflict(['user_id', 'role_id'])
      .ignore();
    createdAdmin = true;
  }

  // 系统设置
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await knex('settings').insert({ key, value }).onConflict('key').ignore();
  }

  // 示例分类
  const categoryIds = {};
  for (const cat of DEFAULT_CATEGORIES) {
    let row = await knex('categories').where('slug', cat.slug).first();
    if (!row) {
      const parentId = cat.parent ? categoryIds[cat.parent] : null;
      const inserted = await knex('categories').insert({
        name: cat.name,
        slug: cat.slug,
        parent_id: parentId,
        sort: cat.sort,
      });
      const id = Array.isArray(inserted) ? inserted[0] : inserted;
      row = await knex('categories').where('id', id).first();
    }
    categoryIds[cat.slug] = row.id;
  }

  if (createdAdmin) {
    log(`[seed] 已创建超级管理员 admin，初始密码：${initialPassword}`);
  }

  return { admin, createdAdmin, initialPassword };
}

module.exports = { seedDatabase, randomPassword, PERMISSIONS, EDITOR_PERMISSIONS, DEFAULT_SETTINGS };