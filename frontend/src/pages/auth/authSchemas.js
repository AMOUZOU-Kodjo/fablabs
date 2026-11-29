import { z } from 'zod';

const emailField = z
  .string()
  .trim()
  .min(1, 'auth.validation.emailRequired')
  .email('auth.validation.emailInvalid');

const passwordField = z.string().min(12, 'auth.validation.passwordMin');

const tokenField = z.string().trim().min(16, 'auth.validation.tokenInvalid');
const codeField = z.string().trim().regex(/^\\d{6}$/, 'auth.validation.tokenInvalid');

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

export const verifyEmailSchema = z.object({ email: emailField, code: codeField });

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
