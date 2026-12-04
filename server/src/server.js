const http = require('http');
const app = require('./app');
const config = require('./config');
const knex = require('./db/knex');
const logger = require('./utils/logger');
const { closeSlugWorker } = require('./utils/slug');
const {
  startPublishScheduler, stopPublishScheduler, catchUp,
} = require('./jobs/publish-scheduler');

const server = http.createServer(app);

server.listen(config.port, async () => {
  logger.info(`CMS API listening on http://localhost:${config.port} (${config.env})`);
  await catchUp();
  startPublishScheduler();
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, '正在优雅退出...');
  stopPublishScheduler();
  closeSlugWorker();

  const timer = setTimeout(() => {
    logger.error('优雅退出超时，强制结束');
    process.exit(1);
  }, 10000);
  timer.unref();

  server.close(async () => {
    try {
      if (config.dbFile !== ':memory:') {
        await knex.raw('PRAGMA wal_checkpoint(TRUNCATE)');
      }
      await knex.destroy();
      logger.info('已关闭数据库连接，退出');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, '退出时关闭数据库失败');
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => logger.error({ err }, 'Unhandled rejection'));