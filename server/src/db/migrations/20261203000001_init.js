/**
 * 初始表结构。使用原始 SQL 以便完整表达 SQLite 的约束、默认值与 CHECK。
 * 时间统一为 UTC ISO 字符串（strftime 生成，如 2026-12-04T14:39:58.989Z）。
 */
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

exports.up = async function up(knex) {
  await knex.raw(`
    CREATE TABLE users (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      username            TEXT    NOT NULL UNIQUE,
      password_hash       TEXT    NOT NULL,
      nickname            TEXT    NOT NULL DEFAULT '',
      email               TEXT    UNIQUE,
      avatar              TEXT,
      status              INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      last_login_at       TEXT,
      created_at          TEXT    NOT NULL DEFAULT (${NOW}),
      updated_at          TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE roles (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      code        TEXT    NOT NULL UNIQUE,
      name        TEXT    NOT NULL,
      description TEXT    NOT NULL DEFAULT '',
      is_builtin  INTEGER NOT NULL DEFAULT 0,
      status      INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE permissions (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      code      TEXT    NOT NULL UNIQUE,
      name      TEXT    NOT NULL,
      type      TEXT    NOT NULL DEFAULT 'api',
      parent_id INTEGER,
      sort      INTEGER NOT NULL DEFAULT 0
    );
  `);

  await knex.raw(`
    CREATE TABLE user_roles (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, role_id)
    );
  `);

  await knex.raw(`
    CREATE TABLE role_permissions (
      role_id       INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
      PRIMARY KEY (role_id, permission_id)
    );
  `);

  await knex.raw(`
    CREATE TABLE refresh_tokens (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT    NOT NULL UNIQUE,
      expires_at TEXT    NOT NULL,
      revoked_at TEXT,
      created_at TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE categories (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      slug       TEXT    NOT NULL UNIQUE,
      parent_id  INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      sort       INTEGER NOT NULL DEFAULT 0,
      status     INTEGER NOT NULL DEFAULT 1,
      created_at TEXT    NOT NULL DEFAULT (${NOW}),
      updated_at TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE tags (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL UNIQUE,
      created_at TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE articles (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      title        TEXT    NOT NULL,
      slug         TEXT    UNIQUE,
      summary      TEXT    NOT NULL DEFAULT '',
      cover        TEXT,
      content      TEXT    NOT NULL DEFAULT '',
      content_html TEXT    NOT NULL DEFAULT '',
      status       TEXT    NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft','scheduled','published','archived')),
      category_id  INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      author_id    INTEGER NOT NULL REFERENCES users(id),
      is_top       INTEGER NOT NULL DEFAULT 0,
      view_count   INTEGER NOT NULL DEFAULT 0,
      published_at TEXT,
      created_at   TEXT    NOT NULL DEFAULT (${NOW}),
      updated_at   TEXT    NOT NULL DEFAULT (${NOW}),
      deleted_at   TEXT
    );
  `);

  await knex.raw(`
    CREATE TABLE article_tags (
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      tag_id     INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (article_id, tag_id)
    );
  `);

  await knex.raw(`
    CREATE TABLE media (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      original_name TEXT    NOT NULL,
      filename      TEXT    NOT NULL UNIQUE,
      mime          TEXT    NOT NULL,
      size          INTEGER NOT NULL,
      path          TEXT    NOT NULL,
      url           TEXT    NOT NULL,
      width         INTEGER,
      height        INTEGER,
      uploaded_by   INTEGER NOT NULL REFERENCES users(id),
      created_at    TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE settings (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw(`
    CREATE TABLE audit_logs (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action     TEXT    NOT NULL,
      module     TEXT    NOT NULL,
      target_id  TEXT,
      ip         TEXT,
      user_agent TEXT,
      detail     TEXT,
      created_at TEXT    NOT NULL DEFAULT (${NOW})
    );
  `);

  await knex.raw('CREATE INDEX idx_articles_status ON articles(status);');
  await knex.raw('CREATE INDEX idx_articles_category ON articles(category_id);');
  await knex.raw('CREATE INDEX idx_articles_published ON articles(published_at);');
  await knex.raw('CREATE INDEX idx_articles_author ON articles(author_id);');
  await knex.raw('CREATE INDEX idx_article_tags_tag ON article_tags(tag_id);');
  await knex.raw('CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);');
  await knex.raw('CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);');
  await knex.raw('CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);');
  await knex.raw('CREATE INDEX idx_categories_parent ON categories(parent_id);');
  await knex.raw('CREATE INDEX idx_media_created ON media(created_at);');
};

exports.down = async function down(knex) {
  const tables = [
    'audit_logs', 'settings', 'media', 'article_tags', 'articles', 'tags',
    'categories', 'refresh_tokens', 'role_permissions', 'user_roles',
    'permissions', 'roles', 'users',
  ];
  for (const table of tables) {
    await knex.raw(`DROP TABLE IF EXISTS ${table};`);
  }
};