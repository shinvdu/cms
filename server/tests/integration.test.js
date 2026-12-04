const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');

const app = require('../src/app');
const knex = require('../src/db/knex');
const config = require('../src/config');
const { seedDatabase } = require('../src/db/seed-data');
const { clearPermCache } = require('../src/utils/perms');
const { closeSlugWorker } = require('../src/utils/slug');
const { publishDueArticles } = require('../src/modules/article/service');

let adminToken;
let adminRefresh;
let viewerToken;
let viewerUserId;
let viewerRoleId;
let editorUserId;
let articleA;
let articleB;
let media;

const auth = (req, token = adminToken) => req.set('Authorization', `Bearer ${token}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, timeout = 3000) {
  const start = Date.now();
  for (;;) {
    const result = await check();
    if (result) return result;
    if (Date.now() - start > timeout) throw new Error('waitFor timeout');
    await sleep(50);
  }
}

beforeAll(async () => {
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });
  await knex.migrate.latest();
  await seedDatabase(knex, { password: 'admin123' });
  clearPermCache();

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'admin123' });
  adminToken = res.body.data.accessToken;
  adminRefresh = res.body.data.refreshToken;
});

afterAll(async () => {
  closeSlugWorker();
  await knex.destroy();
  fs.rmSync(config.uploadDir, { recursive: true, force: true });
});

describe('健康检查与认证', () => {
  test('healthz 返回数据库状态', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe('up');
  });

  test('未登录访问受保护接口返回 401', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe(40101);
  });

  test('错误密码登录失败且信息统一', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ username: 'admin', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('用户名或密码错误');
  });

  test('登录成功并获取当前用户与权限', async () => {
    const res = await auth(request(app).get('/api/v1/auth/me'));
    expect(res.status).toBe(200);
    expect(res.body.data.username).toBe('admin');
    expect(res.body.data.permissions).toEqual(['*']);
    expect(res.body.data.mustChangePassword).toBe(true);
  });

  test('refresh token 轮换，旧 token 立即失效', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({ username: 'admin', password: 'admin123' });
    const oldRefresh = login.body.data.refreshToken;
    const oldAccess = login.body.data.accessToken;

    const refreshed = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: oldRefresh });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.refreshToken).not.toBe(oldRefresh);

    const reused = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: oldRefresh });
    expect(reused.status).toBe(401);
    expect(reused.body.code).toBe(40102);

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${oldAccess}`)
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(logout.status).toBe(200);

    const afterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  test('参数校验失败返回字段级错误', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ username: '', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe(40001);
    expect(res.body.data.username).toBeDefined();
  });
});

describe('RBAC 用户与角色', () => {
  test('创建只读角色与用户，无权限接口返回 403', async () => {
    const role = await auth(request(app).post('/api/v1/roles'))
      .send({ code: 'viewer', name: '只读', description: '仅查看文章', permissionCodes: ['article:list'] });
    expect(role.status).toBe(201);
    viewerRoleId = role.body.data.id;

    const user = await auth(request(app).post('/api/v1/users'))
      .send({
        username: 'viewer_test',
        password: 'viewer123',
        nickname: '只读访客',
        email: 'viewer@example.com',
        roleIds: [viewerRoleId],
      });
    expect(user.status).toBe(201);
    viewerUserId = user.body.data.id;

    const login = await request(app).post('/api/v1/auth/login').send({ username: 'viewer_test', password: 'viewer123' });
    expect(login.status).toBe(200);
    viewerToken = login.body.data.accessToken;

    const forbidden = await auth(request(app).get('/api/v1/users'), viewerToken);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe(40301);

    const allowed = await auth(request(app).get('/api/v1/articles'), viewerToken);
    expect(allowed.status).toBe(200);
  });

  test('修改角色权限后立即生效（60s 缓存被清空）', async () => {
    const before = await auth(request(app).get('/api/v1/categories'), viewerToken);
    expect(before.status).toBe(403);

    const updated = await auth(request(app).put(`/api/v1/roles/${viewerRoleId}`))
      .send({ permissionCodes: ['article:list', 'category:list'] });
    expect(updated.status).toBe(200);

    const after = await auth(request(app).get('/api/v1/categories'), viewerToken);
    expect(after.status).toBe(200);
  });

  test('角色列表包含权限与用户数，内置角色不可删除', async () => {
    const list = await auth(request(app).get('/api/v1/roles'));
    expect(list.status).toBe(200);
    const superAdmin = list.body.data.find((r) => r.code === 'super_admin');
    expect(superAdmin.permissions).toContain('article:list');
    const editor = list.body.data.find((r) => r.code === 'editor');
    expect(editor.isBuiltin).toBe(true);

    const del = await auth(request(app).delete(`/api/v1/roles/${editor.id}`));
    expect(del.status).toBe(400);
    expect(del.body.message).toContain('内置角色');

    const bound = await auth(request(app).delete(`/api/v1/roles/${viewerRoleId}`));
    expect(bound.status).toBe(409);
  });

  test('创建用户、编辑资料不误清空邮箱、禁用/重置密码/改密', async () => {
    const roles = await auth(request(app).get('/api/v1/roles'));
    const editorRole = roles.body.data.find((r) => r.code === 'editor');

    const created = await auth(request(app).post('/api/v1/users'))
      .send({
        username: 'editor_test',
        password: 'editor123',
        nickname: '测试编辑',
        email: 'editor@example.com',
        roleIds: [editorRole.id],
      });
    expect(created.status).toBe(201);
    editorUserId = created.body.data.id;

    const renamed = await auth(request(app).put(`/api/v1/users/${editorUserId}`))
      .send({ nickname: '编辑改名' });
    expect(renamed.status).toBe(200);

    const list = await auth(request(app).get('/api/v1/users?keyword=editor_test'));
    const editor = list.body.data.list[0];
    expect(editor.nickname).toBe('编辑改名');
    expect(editor.email).toBe('editor@example.com');

    const disabled = await auth(request(app).put(`/api/v1/users/${editorUserId}/status`)).send({ status: 0 });
    expect(disabled.status).toBe(200);
    const disabledLogin = await request(app).post('/api/v1/auth/login').send({ username: 'editor_test', password: 'editor123' });
    expect(disabledLogin.status).toBe(401);

    await auth(request(app).put(`/api/v1/users/${editorUserId}/status`)).send({ status: 1 });

    const reset = await auth(request(app).put(`/api/v1/users/${editorUserId}/password`)).send({ password: 'reset1234' });
    expect(reset.status).toBe(200);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({ username: 'editor_test', password: 'editor123' });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post('/api/v1/auth/login').send({ username: 'editor_test', password: 'reset1234' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.user.mustChangePassword).toBe(true);

    const editorToken = newLogin.body.data.accessToken;
    const wrongOld = await auth(request(app).put('/api/v1/auth/password'), editorToken)
      .send({ oldPassword: 'nope', newPassword: 'editor5678' });
    expect(wrongOld.status).toBe(400);

    const changed = await auth(request(app).put('/api/v1/auth/password'), editorToken)
      .send({ oldPassword: 'reset1234', newPassword: 'editor5678' });
    expect(changed.status).toBe(200);

    const finalLogin = await request(app).post('/api/v1/auth/login').send({ username: 'editor_test', password: 'editor5678' });
    expect(finalLogin.status).toBe(200);
    expect(finalLogin.body.data.user.mustChangePassword).toBe(false);
  });
});

describe('分类与标签', () => {
  let parentId;
  let childId;

  test('创建分类树，拒绝循环父子关系', async () => {
    const parent = await auth(request(app).post('/api/v1/categories')).send({ name: '测试分类父', sort: 10 });
    expect(parent.status).toBe(201);
    parentId = parent.body.data.id;
    expect(parent.body.data.slug).toBe('ce-shi-fen-lei-fu');

    const child = await auth(request(app).post('/api/v1/categories')).send({ name: '测试分类子', parentId, sort: 1 });
    expect(child.status).toBe(201);
    childId = child.body.data.id;

    const tree = await auth(request(app).get('/api/v1/categories'));
    const parentNode = tree.body.data.find((c) => c.id === parentId);
    expect(parentNode.children.map((c) => c.id)).toContain(childId);

    const cycle = await auth(request(app).put(`/api/v1/categories/${parentId}`)).send({ parentId: childId });
    expect(cycle.status).toBe(400);

    const badParent = await auth(request(app).post('/api/v1/categories')).send({ name: '坏父级', parentId: 99999 });
    expect(badParent.status).toBe(400);

    const withChildren = await auth(request(app).delete(`/api/v1/categories/${parentId}`));
    expect(withChildren.status).toBe(409);
  });

  test('标签 CRUD 与唯一性约束', async () => {
    const created = await auth(request(app).post('/api/v1/tags')).send({ name: '标签甲' });
    expect(created.status).toBe(201);
    const tagId = created.body.data.id;

    const duplicate = await auth(request(app).post('/api/v1/tags')).send({ name: '标签甲' });
    expect(duplicate.status).toBe(409);

    const updated = await auth(request(app).put(`/api/v1/tags/${tagId}`)).send({ name: '标签甲改' });
    expect(updated.status).toBe(200);

    const list = await auth(request(app).get('/api/v1/tags?keyword=标签甲'));
    expect(list.body.data.list[0].name).toBe('标签甲改');

    const second = await auth(request(app).post('/api/v1/tags')).send({ name: '标签乙' });
    expect(second.status).toBe(201);
    expect(second.body.data.id).toBeDefined();
  });
});

describe('文章状态机、软删除与公开接口', () => {
  test('创建文章：拼音 slug、服务端清洗、草稿状态', async () => {
    const res = await auth(request(app).post('/api/v1/articles')).send({
      title: '测试文章标题',
      summary: '摘要',
      content: '<h2>标题</h2><p onclick="x()">内容<script>alert(1)</script><a href="javascript:alert(1)">链接</a><img src="/uploads/x.png" onerror="alert(1)"></p>',
      tagIds: [],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.slug).toBe('ce-shi-wen-zhang-biao-ti');
    articleA = res.body.data;

    const detail = await auth(request(app).get(`/api/v1/articles/${articleA.id}`));
    expect(detail.status).toBe(200);
    expect(detail.body.data.status).toBe('draft');
    expect(detail.body.data.contentHtml).not.toContain('<script');
    expect(detail.body.data.contentHtml).not.toContain('onerror');
    expect(detail.body.data.contentHtml).not.toContain('javascript:');
    expect(detail.body.data.contentHtml).toContain('<h2>');
  });

  test('更新文章、置顶与列表筛选', async () => {
    const updated = await auth(request(app).put(`/api/v1/articles/${articleA.id}`)).send({
      summary: '更新后的摘要',
      isTop: 1,
    });
    expect(updated.status).toBe(200);

    const list = await auth(request(app).get('/api/v1/articles?status=draft&keyword=测试文章标题'));
    expect(list.status).toBe(200);
    const row = list.body.data.list.find((r) => r.id === articleA.id);
    expect(row.isTop).toBe(true);
    expect(row.summary).toBe('更新后的摘要');
  });

  test('发布文章并公开可见，公开详情累加浏览量', async () => {
    const published = await auth(request(app).put(`/api/v1/articles/${articleA.id}/status`))
      .send({ status: 'published' });
    expect(published.status).toBe(200);
    expect(published.body.data.publishedAt).toBeTruthy();

    const publicList = await request(app).get('/api/v1/public/articles?keyword=测试文章标题');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.list.map((a) => a.id)).toContain(articleA.id);

    const publicDetail = await request(app).get(`/api/v1/public/articles/${articleA.slug}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.data.contentHtml).toContain('<h2>');
    expect(publicDetail.body.data.viewCount).toBe(1);

    const again = await request(app).get(`/api/v1/public/articles/${articleA.slug}`);
    expect(again.body.data.viewCount).toBe(2);
  });

  test('非法状态流转被拒绝', async () => {
    const archived = await auth(request(app).put(`/api/v1/articles/${articleA.id}/status`)).send({ status: 'archived' });
    expect(archived.status).toBe(200);

    const invalid = await auth(request(app).put(`/api/v1/articles/${articleA.id}/status`)).send({ status: 'published' });
    expect(invalid.status).toBe(400);

    const backToDraft = await auth(request(app).put(`/api/v1/articles/${articleA.id}/status`)).send({ status: 'draft' });
    expect(backToDraft.status).toBe(200);
    expect(backToDraft.body.data.publishedAt).toBeNull();
  });

  test('定时发布校验与到期自动发布', async () => {
    const created = await auth(request(app).post('/api/v1/articles')).send({ title: '定时发布文章' });
    articleB = created.body.data;

    const past = await auth(request(app).put(`/api/v1/articles/${articleB.id}/status`))
      .send({ status: 'scheduled', publishedAt: new Date(Date.now() - 60 * 1000).toISOString() });
    expect(past.status).toBe(400);

    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const scheduled = await auth(request(app).put(`/api/v1/articles/${articleB.id}/status`))
      .send({ status: 'scheduled', publishedAt: future });
    expect(scheduled.status).toBe(200);
    expect(scheduled.body.data.status).toBe('scheduled');

    await knex('articles').where('id', articleB.id).update({ published_at: new Date(Date.now() - 1000).toISOString() });
    const count = await publishDueArticles(new Date().toISOString());
    expect(count).toBeGreaterThanOrEqual(1);

    const detail = await auth(request(app).get(`/api/v1/articles/${articleB.id}`));
    expect(detail.body.data.status).toBe('published');
  });

  test('文章软删除后列表、详情与公开接口均不可见', async () => {
    const removed = await auth(request(app).delete(`/api/v1/articles/${articleB.id}`));
    expect(removed.status).toBe(200);

    const list = await auth(request(app).get('/api/v1/articles?keyword=定时发布文章'));
    expect(list.body.data.list).toHaveLength(0);

    const detail = await auth(request(app).get(`/api/v1/articles/${articleB.id}`));
    expect(detail.status).toBe(404);

    const publicDetail = await request(app).get('/api/v1/public/articles/ding-shi-fa-bu-wen-zhang');
    expect(publicDetail.status).toBe(404);
  });
});

describe('媒体库', () => {
  test('上传真实图片成功，静态可访问', async () => {
    const png = await sharp({
      create: { width: 12, height: 8, channels: 3, background: { r: 20, g: 120, b: 220 } },
    }).png().toBuffer();

    const res = await auth(request(app).post('/api/v1/media/upload'))
      .attach('file', png, { filename: 'test.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    media = res.body.data;
    expect(media.width).toBe(12);
    expect(media.height).toBe(8);

    const file = await request(app).get(media.url);
    expect(file.status).toBe(200);
  });

  test('伪造图片类型被拒绝且文件被清理', async () => {
    const res = await auth(request(app).post('/api/v1/media/upload'))
      .attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.png', contentType: 'image/png' });
    expect(res.status).toBe(415);
    expect(res.body.code).toBe(41501);

    const files = fs.readdirSync(path.join(config.uploadDir, media.path.split('/').slice(1, 3).join('/')));
    expect(files.filter((f) => f.endsWith('.png')).length).toBe(1);
  });

  test('被文章引用的媒体不可删除', async () => {
    await auth(request(app).put(`/api/v1/articles/${articleA.id}`)).send({ cover: media.url });
    const blocked = await auth(request(app).delete(`/api/v1/media/${media.id}`));
    expect(blocked.status).toBe(409);
    expect(blocked.body.message).toContain('引用');

    await auth(request(app).put(`/api/v1/articles/${articleA.id}`)).send({ cover: null });
    const removed = await auth(request(app).delete(`/api/v1/media/${media.id}`));
    expect(removed.status).toBe(200);

    const relative = media.path.replace(/^uploads\//, '');
    expect(fs.existsSync(path.join(config.uploadDir, relative))).toBe(false);
  });
});

describe('系统设置、仪表盘与操作日志', () => {
  test('读取与更新系统设置，拒绝未知键', async () => {
    const initial = await auth(request(app).get('/api/v1/settings'));
    expect(initial.status).toBe(200);
    expect(initial.body.data.siteName).toBeTruthy();

    const updated = await auth(request(app).put('/api/v1/settings')).send({
      siteName: '测试 CMS 站点',
      siteDescription: '测试描述',
      icpNumber: '京ICP备00000000号',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.siteName).toBe('测试 CMS 站点');

    const reread = await auth(request(app).get('/api/v1/settings'));
    expect(reread.body.data.icpNumber).toBe('京ICP备00000000号');

    const invalid = await auth(request(app).put('/api/v1/settings')).send({ hackerKey: 'x' });
    expect(invalid.status).toBe(400);
  });

  test('仪表盘统计结构与近 7 日趋势', async () => {
    const res = await auth(request(app).get('/api/v1/dashboard/stats'));
    expect(res.status).toBe(200);
    expect(res.body.data.articleTotal).toBeGreaterThanOrEqual(1);
    expect(res.body.data.trend).toHaveLength(7);
    expect(res.body.data.distribution).toHaveLength(4);
    expect(Array.isArray(res.body.data.recent)).toBe(true);
  });

  test('操作日志记录写操作、筛选有效且敏感字段脱敏', async () => {
    const created = await waitFor(async () => {
      const res = await auth(request(app).get('/api/v1/logs?page=1&pageSize=50&module=articles&action=create'));
      return res.body.data.total > 0 ? res.body.data : null;
    });
    expect(created.list.some((log) => String(log.detail).includes('测试文章标题'))).toBe(true);

    const loginLogs = await waitFor(async () => {
      const res = await auth(request(app).get('/api/v1/logs?page=1&pageSize=50&module=auth&action=login'));
      return res.body.data.total > 0 ? res.body.data : null;
    });
    expect(loginLogs.list[0].detail).not.toContain('admin123');
    expect(loginLogs.list[0].detail).toContain('REDACTED');

    const today = new Date().toISOString().slice(0, 10);
    const ranged = await auth(request(app).get(`/api/v1/logs?page=1&pageSize=10&startDate=${today}&endDate=${today}`));
    expect(ranged.status).toBe(200);
    expect(ranged.body.data.total).toBeGreaterThan(0);
  });

  test('删除分类后文章 category_id 置空', async () => {
    const tree = await auth(request(app).get('/api/v1/categories'));
    const parent = tree.body.data.find((c) => c.name === '测试分类父');
    const child = parent.children.find((c) => c.name === '测试分类子');

    await auth(request(app).put(`/api/v1/articles/${articleA.id}`)).send({ categoryId: parent.id });
    const removeChild = await auth(request(app).delete(`/api/v1/categories/${child.id}`));
    expect(removeChild.status).toBe(200);

    const removeParent = await auth(request(app).delete(`/api/v1/categories/${parent.id}`));
    expect(removeParent.status).toBe(200);

    const detail = await auth(request(app).get(`/api/v1/articles/${articleA.id}`));
    expect(detail.body.data.categoryId).toBeNull();
  });
});