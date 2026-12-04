const knex = require('../../db/knex');
const { getPagination, pageResult } = require('../../utils/pagination');

function normalizeEndDate(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T23:59:59.999Z`;
  return new Date(value).toISOString();
}

function serializeLog(row) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    action: row.action,
    module: row.module,
    targetId: row.target_id,
    ip: row.ip,
    userAgent: row.user_agent,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

async function list(query) {
  const { page, pageSize, offset } = getPagination(query);
  const base = knex('audit_logs as l').leftJoin('users as u', 'u.id', 'l.user_id');
  if (query.userId) base.where('l.user_id', query.userId);
  if (query.module) base.where('l.module', query.module);
  if (query.action) base.where('l.action', query.action);
  if (query.startDate) base.where('l.created_at', '>=', new Date(query.startDate).toISOString());
  const end = normalizeEndDate(query.endDate);
  if (end) base.where('l.created_at', '<=', end);

  const countRow = await base.clone().clearSelect().clearOrder().count({ total: 'l.id' }).first();
  const rows = await base.clone()
    .select('l.*', 'u.username')
    .orderBy('l.id', 'desc')
    .limit(pageSize)
    .offset(offset);
  return pageResult(rows.map(serializeLog), countRow.total, page, pageSize);
}

module.exports = { list };