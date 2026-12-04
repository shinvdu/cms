const knex = require('../../db/knex');
const { badRequest } = require('../../utils/errors');

const ALLOWED_KEYS = ['site_name', 'site_logo', 'site_description', 'icp_number'];

const snakeToCamel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const camelToSnake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

async function get() {
  const rows = await knex('settings').select('key', 'value');
  const out = {};
  for (const row of rows) out[snakeToCamel(row.key)] = row.value;
  return out;
}

async function update(data) {
  const entries = Object.entries(data).map(([k, v]) => [camelToSnake(k), v]);
  const invalid = entries.filter(([k]) => !ALLOWED_KEYS.includes(k));
  if (invalid.length) throw badRequest(`不支持的设置项：${invalid.map(([k]) => k).join(', ')}`);

  const now = new Date().toISOString();
  await knex.transaction(async (trx) => {
    for (const [key, value] of entries) {
      await trx('settings')
        .insert({ key, value: String(value), updated_at: now })
        .onConflict('key')
        .merge(['value', 'updated_at']);
    }
  });
  return get();
}

module.exports = { get, update, ALLOWED_KEYS };