const {
  z, idParam, paginationFields, email, optionalEmail,
} = require('../../utils/schemas');
const { isStrongPassword } = require('../../utils/password');

const passwordField = z.string().max(64).refine(isStrongPassword, '密码需至少 8 位且包含字母和数字');

const listQuery = z.object({
  ...paginationFields,
  status: z.coerce.number().int().min(0).max(1).optional(),
});

const createBody = z.object({
  username: z.string().trim().min(3, '用户名至少 3 位').max(30).regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字与下划线'),
  password: passwordField,
  nickname: z.string().trim().max(50).optional().default(''),
  email,
  roleIds: z.array(z.coerce.number().int().positive()).optional().default([]),
});

const updateBody = z.object({
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/).optional(),
  nickname: z.string().trim().max(50).optional(),
  email: optionalEmail,
  roleIds: z.array(z.coerce.number().int().positive()).optional(),
});

const statusBody = z.object({
  status: z.coerce.number().int().min(0).max(1),
});

const resetPasswordBody = z.object({
  password: passwordField,
});

module.exports = { listQuery, createBody, updateBody, statusBody, resetPasswordBody, idParam };