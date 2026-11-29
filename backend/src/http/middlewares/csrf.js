import { AppError } from '../../shared/errors/app-error.js';
import { sha256 } from '../../shared/utils/crypto.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  if (!req.session) return next();
  const header = req.get('X-CSRF-Token');
  const cookie = req.cookies?.[security.session.csrfCookieName];
  if (!header || !cookie || header !== cookie) return next(new AppError('CSRF_INVALID'));
  if (sha256(header) !== req.session.csrf_token_hash) return next(new AppError('CSRF_INVALID'));
  next();
}
