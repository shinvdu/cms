# CMS 内容管理系统

[![CI](https://github.com/shinvdu/cms/actions/workflows/ci.yml/badge.svg)](https://github.com/shinvdu/cms/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org/)

面向内部运营团队的内容管理系统，按《技术设计方案.md》实现。前后端分离：Express 5 REST API + Vue 2.7 / Element UI 单页应用，SQLite（WAL）单机部署。

> 开源地址：<https://github.com/shinvdu/cms> · 欢迎提交 Issue / PR，参见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 功能

- **认证**：账号密码登录、JWT Access Token、Refresh Token 入库可吊销与轮换、退出登录、首次登录强制改密。
- **RBAC**：用户 / 角色 / 权限点管理，接口级 `requirePerm()` + 前端按钮级 `v-perm`，菜单由路由表与权限过滤生成。
- **内容**：文章富文本编辑（wangEditor 5）、草稿 / 定时 / 发布 / 归档状态机、置顶、软删除、服务端 HTML 清洗、拼音 slug。
- **分类 / 标签**：无限级树形分类、标签 CRUD、文章关联与聚合计数。
- **媒体库**：图片 / PDF / ZIP 上传、MIME + 魔数校验、图片宽高入库、引用检测后删除、URL 复制。
- **系统**：键值系统设置、操作日志审计（敏感字段脱敏）、仪表盘统计、公开只读内容 API。
- **安全**：helmet、CORS、全局与登录限流、bcrypt(cost 12)、SQLite 参数化查询、禁止 SVG、上传目录不可执行。
- **任务**：node-cron 每分钟发布到期文章，服务启动时补偿执行。

## 目录

```text
cms/
├── server/                 # Express API
│   ├── src/
│   │   ├── modules/        # auth/user/role/category/tag/article/media/setting/log/dashboard
│   │   ├── middlewares/    # auth/permission/validate/upload/audit/error-handler
│   │   ├── db/             # knex、migrations、seed
│   │   ├── jobs/           # 定时发布
│   │   ├── utils/          # 响应、错误、JWT、slug、清洗、文件魔数、权限缓存
│   │   ├── app.js          # Express 装配
│   │   └── server.js       # 启动与优雅退出
│   └── tests/              # Jest + Supertest
├── web/                    # Vue 2 SPA（Vite）
│   └── src/{api,components,layouts,router,store,styles,views}
├── deploy/                 # PM2 / Nginx / 备份脚本
├── web-demo/               # 静态高保真原型（保留参考）
└── 技术设计方案.md
```

## 快速开始（开发）

环境要求：Node.js ≥ 20（已在 Node 24 验证），npm ≥ 9，构建原生依赖需要 gcc/make/python3。

```bash
git clone https://github.com/shinvdu/cms.git
cd cms
npm install

# 建表
npm run db:migrate

# 初始化权限/角色/站点配置/示例分类与管理员
# 不设置 ADMIN_INITIAL_PASSWORD 时随机生成初始密码并打印到终端
ADMIN_INITIAL_PASSWORD=admin123 npm run db:seed

# 并行启动 API(3000) 与 Vite(5173)
npm run dev
```

打开 http://localhost:5173/login ，账号 `admin`，密码为 seed 输出（上例为 `admin123`），首次登录会强制修改密码。

> `npm run db:seed` 是幂等的，可重复执行以同步内置权限与角色；不会覆盖已存在的管理员密码。

## 生产部署

```bash
cp server/.env.example server/.env
# 编辑 server/.env：JWT_SECRET 至少 32 位随机字符串；生产 SQLite 路径、CORS、上传目录等

npm ci
npm run build                              # web → web/dist
npm run db:migrate
npm run db:seed                            # 仅首次；记录终端输出的初始密码

pm2 start deploy/ecosystem.config.js       # 单实例 fork 模式
pm2 save
```

- `deploy/ecosystem.config.js` 设置 `SERVE_WEB=1`，由 Express 直接托管 `web/dist`；也可按 `deploy/nginx.conf.example` 用 Nginx 直出静态资源并反代 `/api`、`/uploads`。
- Nginx 必须为 history 路由配置 `try_files ... /index.html`，并禁止上传目录执行脚本。
- 每日备份：`deploy/backup.sh`（SQLite `.backup` 热备 + uploads 打包，保留 14 天）。建议加入 crontab：

```cron
0 3 * * * /var/www/cms/deploy/backup.sh >> /var/log/cms-backup.log 2>&1
```

## 测试与验证

```bash
npm test          # 33 个用例：Jest + Supertest（SQLite :memory:，每轮迁移 + seed）
npm run build     # 前端生产构建
```

覆盖内容：登录/刷新轮换/退出、未登录 401、无权限 403、权限缓存失效、用户编辑不误清空邮箱、禁用/重置密码/改密、分类树与环检测、删除分类后文章置空、标签唯一性、文章状态机与非法流转、定时发布补偿、软删除、公开 API 浏览量累加、HTML 清洗、上传魔数校验与引用保护、系统设置、日志脱敏、仪表盘结构等。

手工验证路径：

1. 登录后强制修改密码；
2. 新建文章 → 富文本输入 → 保存/发布 → 公开 API 可见；
3. 分类/标签增删改、媒体上传与引用保护；
4. 用户/角色权限配置、按钮级权限；
5. 操作日志查看脱敏详情。

## 关键约定

- 统一响应：`{ code, message, data }`；分页：`{ list, page, pageSize, total }`。
- 时间存 UTC ISO 字符串，前端用 dayjs 转本地时区。
- 权限码 `模块:动作`；超级管理员返回 `['*']`；角色权限 60s 进程内缓存，角色/用户变更时主动失效。
- 所有列表过滤软删除文章；文章删除只写 `deleted_at`。
- 上传白名单：JPG/PNG/GIF/WEBP/PDF/ZIP，单文件 10MB；禁止 SVG；服务端校验文件魔数与扩展名一致。
- 富文本只渲染服务端 `content_html`（`sanitize-html` 白名单清洗）。
- 审计中间件记录所有 `POST/PUT/PATCH/DELETE`，自动脱敏 `password/token/authorization/secret`。

## 环境变量（`server/.env`）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | 3000 | API 端口 |
| `JWT_SECRET` | 开发占位值 | 生产必须 ≥32 位随机，否则令牌可被伪造 |
| `JWT_ACCESS_TTL` | 2h | Access Token 有效期 |
| `JWT_REFRESH_TTL` | 7d | Refresh Token 有效期 |
| `DB_FILE` | ./data/cms.db | SQLite 文件（相对 server/） |
| `UPLOAD_DIR` | ./uploads | 上传目录（相对 server/） |
| `CORS_ORIGIN` | http://localhost:5173 | 允许来源，逗号分隔，`*` 允许全部 |
| `LOG_LEVEL` | info | pino 日志级别 |
| `SERVE_WEB` | 生产 true | 是否由 Express 托管 `web/dist` |
| `ADMIN_INITIAL_PASSWORD` | 随机 | 仅 seed 时使用 |

## Node 24 兼容说明

在 Node 24 + better-sqlite3 12 的实测环境中，`pinyin-pro` 在主线程首次计算中文 slug 时触发的大对象分配会在特定 GC 时机与 SQLite Statement 析构冲突，导致进程级断言崩溃。项目将拼音计算隔离到独立 Worker（`server/src/utils/slug-worker.js`），主线程不再触发该问题；中文 slug 生成仍保持同步语义（`ensureUniqueSlug` 为 async）。如后续升级 Node / better-sqlite3 已修复，可移回主线程。

## 后续演进

按设计文档：多站点、审批流、文章版本历史、对象存储、Redis、MySQL/PostgreSQL 迁移、前台门户。`media.url` 已抽象，切换 OSS/S3 只需替换上传适配层。