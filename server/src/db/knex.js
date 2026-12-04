const fs = require('fs');
const path = require('path');
const knexLib = require('knex');
const config = require('../config');

if (config.dbFile !== ':memory:') {
  fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
}

const knex = knexLib({
  client: 'better-sqlite3',
  connection: { filename: config.dbFile },
  useNullAsDefault: true,
  // SQLite 单写者：连接池保持单连接，避免锁竞争。
  pool: {
    min: 1,
    max: 1,
    afterCreate(conn, done) {
      try {
        if (config.dbFile !== ':memory:') conn.pragma('journal_mode = WAL');
        conn.pragma('synchronous = NORMAL');
        conn.pragma('foreign_keys = ON');
        conn.pragma('busy_timeout = 5000');
        done(null, conn);
      } catch (err) {
        done(err, conn);
      }
    },
  },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
  },
});

module.exports = knex;