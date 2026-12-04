const MAX_PAGE_SIZE = 100;

function getPagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(query.pageSize, 10) || 10));
  return { page, pageSize, offset: (page - 1) * pageSize, limit: pageSize };
}

function pageResult(list, total, page, pageSize) {
  return { list, page, pageSize, total: Number(total) || 0 };
}

module.exports = { getPagination, pageResult, MAX_PAGE_SIZE };