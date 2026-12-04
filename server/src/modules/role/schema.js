const { z, idParam } = require('../../utils/schemas');

const createBody = z.object({
  code: z.string().trim().min(2).max(30).regex(/^[a-z][a-z0-9_]*$/, '角色编码只能包含小写字母、数字与下划线'),
  name: z.string().trim().min(1, '请输入角色名称').max(50),
  description: z.string().trim().max(200).optional().default(''),
  permissionCodes: z.array(z.string().trim()).optional().default([]),
});

const updateBody = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  description: z.string().trim().max(200).optional(),
  permissionCodes: z.array(z.string().trim()).optional(),
});

module.exports = { createBody, updateBody, idParam };