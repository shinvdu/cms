# 贡献指南

感谢你愿意参与改进 CMS。

## 开发流程

1. Fork 本仓库并克隆到本地。
2. 创建分支：`git checkout -b feat/your-feature`。
3. 安装依赖：`npm install`。
4. 初始化本地数据库：
   ```bash
   npm run db:migrate
   ADMIN_INITIAL_PASSWORD=admin123 npm run db:seed
   ```
5. 启动开发环境：`npm run dev`。
6. 提交前必须通过：
   ```bash
   npm test
   npm run build
   ```
7. 提交 PR，描述改动内容、动机与验证方式。

## 约定

- 后端按 `modules/<module>/{routes,controller,service,schema}.js` 四文件切分。
- 所有接口必须服务端校验权限；前端隐藏按钮只作体验优化。
- 数据库变更必须新增 Knex migration，不要直接改已有 migration。
- 用户输入统一 Zod 校验；SQL 统一通过 Knex 参数化查询。
- 富文本只渲染服务端清洗后的 `content_html`。
- 新增敏感配置写入 `.env.example`，不得提交真实密钥。
- 提交信息建议使用 Conventional Commits，例如 `feat(article): 支持定时发布`。

## 安全问题

请勿通过公开 Issue 提交安全漏洞，参见 [SECURITY.md](SECURITY.md)。