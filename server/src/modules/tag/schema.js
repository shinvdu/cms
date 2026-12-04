const { z, idParam, paginationFields } = require('../../utils/schemas');

const listQuery = z.object({ ...paginationFields });

const createBody = z.object({
  name: z.string().trim().min(1, '请输入标签名称').max(50),
});

const updateBody = z.object({
  name: z.string().trim().min(1).max(50),
});

module.exports = { listQuery, createBody, updateBody, idParam };