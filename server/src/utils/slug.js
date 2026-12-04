const path = require('path');
const { Worker } = require('worker_threads');

function cleanSlug(input, fallback = 'item') {
  const slug = String(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return slug || fallback;
}

/** 同步版：仅用于纯 ASCII 文本（无需拼音）。 */
function slugify(text, fallback = 'item') {
  if (!text) return fallback;
  return cleanSlug(text, fallback);
}

let worker = null;
let seq = 0;
const pending = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(path.join(__dirname, 'slug-worker.js'));
  worker.unref();
  worker.on('message', (msg) => {
    const job = pending.get(msg.id);
    if (!job) return;
    pending.delete(msg.id);
    worker.unref();
    job.resolve(msg.base || 'item');
  });
  worker.on('error', (err) => {
    for (const [, job] of pending) job.reject(err);
    pending.clear();
    worker = null;
  });
  worker.on('exit', () => {
    worker = null;
  });
  return worker;
}

/** 异步版：非 ASCII 文本通过 Worker 计算拼音 slug。 */
async function slugifyAsync(text, fallback = 'item') {
  if (!text) return fallback;
  if (/^[\x20-\x7e]*$/.test(String(text))) return cleanSlug(text, fallback);

  const w = getWorker();
  w.ref();
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    w.postMessage({ id, text: String(text) });
  });
}

async function ensureUniqueSlug(knex, table, desired, excludeId = null) {
  const base = await slugifyAsync(desired);
  let candidate = base;
  let n = 1;
  for (;;) {
    const q = knex(table).where('slug', candidate);
    if (excludeId) q.andWhereNot('id', excludeId);
    const exists = await q.first();
    if (!exists) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

function closeSlugWorker() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  pending.clear();
}

module.exports = {
  slugify, slugifyAsync, ensureUniqueSlug, closeSlugWorker, cleanSlug,
};