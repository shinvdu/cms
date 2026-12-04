const { z, idParam, paginationFields } = require('../../utils/schemas');

const statusEnum = z.enum(['draft', 'scheduled', 'published', 'archived']);
const sortFields = ['created_at', 'updated_at', 'published_at', 'view_count', 'id'];

const optionalId = z.preprocess(
  (v) => (v === '' || v === 0 || v === '0' ? null : v),
  z.union([z.coerce.number().int().positive(), z.null()]).optional(),
);

const slugField = z.string().trim().max(120)
  .regex(/^[a-z0-9-]+$/, 'slug 只能包含小写字母、数字与连字符')
  .optional()
  .transform((v) => (v ? v : undefined));

const dateField = z.string().trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), '时间格式不正确')
  .optional();

const listQuery = z.object({
  ...paginationFields,
  status: statusEnum.optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  tagId: z.coerce.number().int().positive().optional(),
  sortBy: z.enum(sortFields).optional().default('updated_at'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
});

const createBody = z.object({
  title: z.string().trim().min(1, '请输入文章标题').max(200),
  slug: slugField,
  summary: z.string().trim().max(500).optional().default(''),
  cover: z.string().trim().max(500).optional().nullable(),
  content: z.string().max(200000).optional().default(''),
  categoryId: optionalId.default(null),
  tagIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  isTop: z.coerce.number().int().min(0).max(1).optional().default(0),
});

const updateBody = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  slug: slugField,
  summary: z.string().trim().max(500).optional(),
  cover: z.string().trim().max(500).optional().nullable(),
  content: z.string().max(200000).optional(),
  categoryId: optionalId,
  tagIds: z.array(z.coerce.number().int().positive()).optional(),
  isTop: z.coerce.number().int().min(0).max(1).optional(),
});

const statusBody = z.object({
  status: statusEnum,
  publishedAt: dateField,
});

const topBody = z.object({
  isTop: z.coerce.number().int().min(0).max(1),
});

const publicListQuery = z.object({
  ...paginationFields,
  category: z.string().trim().max(80).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  tag: z.string().trim().max(50).optional(),
});

const publicDetailParams = z.object({
  slug: z.string().trim().min(1).max(120),
});

module.exports = {
  listQuery,
  createBody,
  updateBody,
  statusBody,
  topBody,
  publicListQuery,
  publicDetailParams,
  idParam,
};