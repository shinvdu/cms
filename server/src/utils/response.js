const ok = (res, data = null, message = 'ok', status = 200) =>
  res.status(status).json({ code: 0, message, data });

const created = (res, data = null, message = 'created') => ok(res, data, message, 201);

const fail = (res, code, message, status = 400, data = null) =>
  res.status(status).json({ code, message, data });

module.exports = { ok, created, fail };