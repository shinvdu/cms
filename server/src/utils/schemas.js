const { z } = require('zod');

const idParam = z.object({
  id: z.coerce.number().int().positive(),
});

const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().max(100).optional().default(''),
};

const email = z.union([z.string().trim().email('邮箱格式不正确'), z.literal('')])
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

// 更新场景必须保留“未提供”与“显式清空”的区别，不能把 undefined 变成 null。
const optionalEmail = z.union([z.string().trim().email('邮箱格式不正确'), z.literal('')])
  .optional()
  .nullable();

module.exports = { z, idParam, paginationFields, email, optionalEmail };