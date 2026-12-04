const knex = require('../../db/knex');
const articleService = require('../article/service');

const STATUS_META = {
  published: { label: '已发布', color: '#22c55e' },
  draft: { label: '草稿', color: '#94a3b8' },
  scheduled: { label: '定时发布', color: '#f59e0b' },
  archived: { label: '已归档', color: '#cbd5e1' },
};

async function stats() {
  const articleBase = knex('articles').whereNull('deleted_at');
  const [total, grouped, userTotal, mediaTotal] = await Promise.all([
    articleBase.clone().count({ total: 'id' }).first(),
    articleBase.clone().groupBy('status').select('status').count({ total: 'id' }),
    knex('users').where('status', 1).count({ total: 'id' }).first(),
    knex('media').count({ total: 'id' }).first(),
  ]);

  const counts = { published: 0, draft: 0, scheduled: 0, archived: 0 };
  for (const row of grouped) counts[row.status] = Number(row.total);

  const now = new Date();
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    days.push(d.toISOString().slice(0, 10));
  }
  const trendRows = await articleBase.clone()
    .where('status', 'published')
    .whereNotNull('published_at')
    .where('published_at', '>=', `${days[0]}T00:00:00.000Z`)
    .groupByRaw("substr(published_at, 1, 10)")
    .select(knex.raw("substr(published_at, 1, 10) as date"))
    .count({ total: 'id' });
  const trendMap = Object.fromEntries(trendRows.map((r) => [r.date, Number(r.total)]));
  const trend = days.map((date) => ({
    date: date.slice(5).replace('-', '-'),
    count: trendMap[date] || 0,
  }));

  const totalCount = Number(total.total);
  const distribution = Object.entries(STATUS_META).map(([status, meta]) => ({
    status,
    label: meta.label,
    value: counts[status],
    pct: totalCount ? Math.round((counts[status] / totalCount) * 100) : 0,
    color: meta.color,
  }));

  const recent = await articleService.list({
    page: 1,
    pageSize: 5,
    keyword: '',
    sortBy: 'updated_at',
    order: 'desc',
  });

  return {
    articleTotal: totalCount,
    publishedCount: counts.published,
    draftCount: counts.draft,
    scheduledCount: counts.scheduled,
    archivedCount: counts.archived,
    userCount: Number(userTotal.total),
    mediaCount: Number(mediaTotal.total),
    trend,
    distribution,
    recent: recent.list,
  };
}

module.exports = { stats };