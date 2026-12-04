const { z } = require('zod');
const { isStrongPassword } = require('../../utils/password');

const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入用户名').max(50),
  password: z.string().min(1, '请输入密码').max(100),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'refreshToken 无效'),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, '请输入原密码'),
  newPassword: z.string().min(1).max(64).refine(isStrongPassword, '新密码需至少 8 位且包含字母和数字'),
}).refine((v) => v.oldPassword !== v.newPassword, {
  message: '新密码不能与原密码相同',
  path: ['newPassword'],
});

module.exports = { loginSchema, refreshSchema, logoutSchema, changePasswordSchema };