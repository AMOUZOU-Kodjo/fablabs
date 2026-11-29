import { AppError } from '../../shared/errors/app-error.js';
import { sha256 } from '../../shared/utils/crypto.js';
import { security } from '../../config/security.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

const PUBLIC_AUTH = new Set([
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/verify-email',
  '/api/v1/auth/resend-verification',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/csrf',
]);

export function csrfProtection(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  if (PUBLIC_AUTH.has(req.path)) return next();
  if (!req.session) return next();
  const header = req.get('X-CSRF-Token');
  const cookie = req.cookies?.[security.session.csrfCookieName];
  if (!header || !cookie || header !== cookie) return next(new AppError('CSRF_INVALID'));
  if (sha256(header) !== req.session.csrf_token_hash) return next(new AppError('CSRF_INVALID'));
  next();
}
