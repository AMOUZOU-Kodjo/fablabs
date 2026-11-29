import { z } from 'zod';

const emailField = z
  .string()
  .trim()
  .min(1, 'auth.validation.emailRequired')
  .email('auth.validation.emailInvalid');

const passwordField = z.string().min(12, 'auth.validation.passwordMin');

const tokenField = z.string().trim().min(1, 'auth.validation.tokenInvalid');
const codeField = z.string().trim().regex(/^\d{6}$/, 'auth.validation.tokenInvalid');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'auth.validation.passwordRequired'),
});

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(1, 'auth.validation.displayNameRequired').max(120),
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().min(1, 'auth.validation.confirmRequired'),
    lang: z.enum(['fr', 'en']),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'auth.validation.confirmMismatch',
    path: ['confirmPassword'],
  });

export const verifyEmailSchema = z
  .object({
    email: z.union([emailField, z.literal('')]).optional(),
    code: z.union([codeField, z.literal('')]).optional(),
    token: z.union([tokenField, z.literal('')]).optional(),
  })
  .superRefine((values, ctx) => {
    const hasToken = Boolean(values.token?.trim());
    const hasEmail = Boolean(values.email?.trim());
    const hasCode = Boolean(values.code?.trim());
    if (hasToken) return;
    if (hasEmail && hasCode) return;
    if (!hasEmail) ctx.addIssue({ code: 'custom', path: ['email'], message: 'auth.validation.emailRequired' });
    if (!hasCode) ctx.addIssue({ code: 'custom', path: ['code'], message: 'auth.validation.tokenInvalid' });
  })
  .transform((values) => {
    const token = values.token?.trim();
    const email = values.email?.trim();
    const code = values.code?.trim();
    if (token && !email && !code) return { token };
    return { email, code };
  });

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({
    token: tokenField,
    newPassword: passwordField,
    confirmPassword: z.string().min(1, 'auth.validation.confirmRequired'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'auth.validation.confirmMismatch',
    path: ['confirmPassword'],
  });

export function validationErrors(result, t) {
  const errors = {};
  for (const issue of result.error?.issues || []) {
    const field = issue.path[0];
    if (typeof field === 'string' && !errors[field]) errors[field] = t(issue.message);
  }
  return errors;
}
