import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(12),
  displayName: z.string().min(1).max(120),
  lang: z.enum(['fr','en']).optional(),
});

export const verifyEmailSchema = z.object({
  email: z.string().email().optional(),
  code: z.string().regex(/^\d{6}$/).optional(),
  token: z.string().min(1).optional(),
}).refine((v) => (v.email && v.code) || v.token, { message: 'token or email+code required' });
export const resendVerificationSchema = z.object({ email: z.string().email() });
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
export const forgotPasswordSchema = z.object({ email: z.string().email() });
export const resetPasswordSchema = z.object({ token: z.string().min(16), newPassword: z.string().min(12) });
export const logoutAllSchema = z.object({ password: z.string().min(1) });
