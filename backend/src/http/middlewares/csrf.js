import { AppError } from '../../shared/errors/app-error.js';
import { security } from '../../config/security.js';
import { sha256 } from '../../shared/utils/crypto.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  const sessionCookie = req.cookies?.[security.session.cookieName];
  if (sessionCookie && !req.session) return next(new AppError('UNAUTHENTICATED'));
  if (!req.session && !sessionCookie) return next();
  const header = req.get('X-CSRF-Token');
  const cookie = req.cookies?.[security.session.csrfCookieName];
  if (!header || !cookie || header !== cookie) return next(new AppError('CSRF_INVALID'));
  if (req.session?.csrf_token_hash && sha256(header) !== req.session.csrf_token_hash) return next(new AppError('CSRF_INVALID'));
  next();
}
