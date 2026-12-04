const { z, paginationFields } = require('../../utils/schemas');

const listQuery = z.object({
  ...paginationFields,
  userId: z.coerce.number().int().positive().optional(),
  module: z.string().trim().max(30).optional(),
  action: z.string().trim().max(30).optional(),
  startDate: z.string().trim().refine((v) => !v || !Number.isNaN(Date.parse(v)), '开始日期格式不正确').optional(),
  endDate: z.string().trim().refine((v) => !v || !Number.isNaN(Date.parse(v)), '结束日期格式不正确').optional(),
});

module.exports = { listQuery };