const cron = require('node-cron');
const logger = require('../utils/logger');
const articleService = require('../modules/article/service');

let task = null;

async function catchUp() {
  try {
    const count = await articleService.publishDueArticles();
    if (count) logger.info({ count }, '[scheduler] 启动补偿：已发布到期文章');
  } catch (err) {
    logger.error({ err }, '[scheduler] 启动补偿失败');
  }
}

function startPublishScheduler() {
  if (task) return task;
  task = cron.schedule('* * * * *', async () => {
    try {
      const count = await articleService.publishDueArticles();
      if (count) logger.info({ count }, '[scheduler] 定时发布文章');
    } catch (err) {
      logger.error({ err }, '[scheduler] 定时发布失败');
    }
  });
  return task;
}

function stopPublishScheduler() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startPublishScheduler, stopPublishScheduler, catchUp };