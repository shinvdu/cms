const knex = require('./knex');
const { seedDatabase } = require('./seed-data');
const logger = require('../utils/logger');

(async () => {
  try {
    const result = await seedDatabase(knex, { log: (msg) => logger.info(msg) });
    if (!result.createdAdmin) logger.info('[seed] 管理员已存在，跳过创建（其余配置已同步）');
    logger.info('[seed] 初始化数据完成');
  } catch (err) {
    logger.error({ err }, '初始化数据失败');
    process.exitCode = 1;
  } finally {
    await knex.destroy();
  }
})();