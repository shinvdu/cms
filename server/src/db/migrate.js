const knex = require('./knex');
const logger = require('../utils/logger');

(async () => {
  try {
    const [batch, list] = await knex.migrate.latest();
    logger.info({ batch, migrations: list }, '数据库迁移完成');
  } catch (err) {
    logger.error({ err }, '数据库迁移失败');
    process.exitCode = 1;
  } finally {
    await knex.destroy();
  }
})();