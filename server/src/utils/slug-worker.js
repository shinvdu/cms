/**
 * 拼音转换放在独立 Worker 中执行。
 *
 * 原因：在 Node 24 + better-sqlite3 12 的环境下，pinyin-pro 首次执行时的大量
 * 内存分配会触发一次 V8 GC，而该 GC 恰好在 SQLite Statement 析构时进入
 * Node 的 cleanup hook，导致进程级断言崩溃（RemoveEnvironmentCleanupHook）。
 * 将拼音计算隔离到不加载 better-sqlite3 的 Worker 后，主线程不再出现该 GC 时机。
 */
const { parentPort } = require('worker_threads');
const { pinyin } = require('pinyin-pro');

function clean(parts) {
  return parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

parentPort.on('message', (msg) => {
  const { id, text } = msg || {};
  try {
    const parts = pinyin(String(text || ''), {
      toneType: 'none',
      type: 'array',
      nonZh: 'consecutive',
    });
    parentPort.postMessage({ id, base: clean(parts) || 'item' });
  } catch (err) {
    parentPort.postMessage({ id, base: 'item', error: String(err && err.message) });
  }
});