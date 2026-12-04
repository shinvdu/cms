const knex = require('../db/knex');
const logger = require('../utils/logger');

const SENSITIVE_KEYS = /pass(word)?|token|authorization|secret/i;

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEYS.test(k) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return value;
}

function resolveModule(pathname) {
  const clean = pathname.replace(/^\/api\/v1\/?/, '');
  return (clean.split('/')[0] || 'unknown').replace(/[^a-z0-9_-]/gi, '');
}

function resolveAction(req, segments) {
  const last = segments[segments.length - 1] || '';
  if (req.method === 'POST' && req.path.endsWith('/login')) return 'login';
  if (req.method === 'POST' && req.path.endsWith('/logout')) return 'logout';
  if (req.method === 'POST' && req.path.endsWith('/refresh')) return 'refresh';
  if (last === 'upload') return 'upload';
  if (last === 'status') return resolveModule(req.originalUrl) === 'articles' ? 'publish' : 'status';
  if (last === 'top') return 'top';
  if (last === 'password') {
    return resolveModule(req.originalUrl) === 'users' ? 'reset-password' : 'change-password';
  }
  if (req.method === 'POST') return 'create';
  if (req.method === 'PUT' || req.method === 'PATCH') return 'update';
  if (req.method === 'DELETE') return 'delete';
  return req.method.toLowerCase();
}

function audit(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

  const originalJson = res.json.bind(res);
  let responseBody;
  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    const pathname = req.originalUrl.split('?')[0];
    const segments = pathname.replace(/^\/api\/v1\/?/, '').split('/').filter(Boolean);
    const module = resolveModule(pathname);
    const action = resolveAction(req, segments);
    const targetId = req.params?.id
      || (responseBody?.data && (responseBody.data.id || responseBody.data.slug))
      || null;

    let detail = '';
    if (req.body && Object.keys(req.body).length) {
      try {
        detail = JSON.stringify(redact(req.body));
      } catch {
        detail = '';
      }
      if (detail.length > 2000) detail = `${detail.slice(0, 2000)}…`;
    }

    knex('audit_logs')
      .insert({
        user_id: req.user?.id || req.auditUserId || null,
        action,
        module,
        target_id: targetId === null ? null : String(targetId),
        ip: req.ip,
        user_agent: String(req.headers['user-agent'] || '').slice(0, 500),
        detail,
      })
      .catch((err) => logger.error({ err }, '写入审计日志失败'));
  });

  next();
}

module.exports = { audit, redact };