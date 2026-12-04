const { z, idParam } = require('../../utils/schemas');

const parentField = z.preprocess(
  (v) => (v === '' || v === 0 || v === '0' ? null : v),
  z.union([z.coerce.number().int().positive(), z.null()]).optional(),
);

const slugField = z.string().trim().max(80)
  .regex(/^[a-z0-9-]+$/, 'slug 只能包含小写字母、数字与连字符')
  .optional()
  .transform((v) => (v ? v : undefined));

const createBody = z.object({
  name: z.string().trim().min(1, '请输入分类名称').max(50),
  slug: slugField,
  parentId: parentField.default(null),
  sort: z.coerce.number().int().min(0).optional().default(0),
  status: z.coerce.number().int().min(0).max(1).optional().default(1),
});

const updateBody = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  slug: slugField,
  parentId: parentField,
  sort: z.coerce.number().int().min(0).optional(),
  status: z.coerce.number().int().min(0).max(1).optional(),
});

module.exports = { createBody, updateBody, idParam };