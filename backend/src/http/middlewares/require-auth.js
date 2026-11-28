import { AppError } from '../../shared/errors/app-error.js';

export function requireAuth(req, _res, next) {
  if (!req.user || !req.session) return next(new AppError('UNAUTHENTICATED'));
  if (req.userSuspended || req.user.status === 'suspended') return next(new AppError('ACCOUNT_SUSPENDED'));
  next();
}

export function requireVerifiedEmail(req, _res, next) {
  if (!req.user || !req.session) return next(new AppError('UNAUTHENTICATED'));
  if (req.userSuspended || req.user.status === 'suspended') return next(new AppError('ACCOUNT_SUSPENDED'));
  if (!req.user.email_verified_at) return next(new AppError('AUTH_EMAIL_NOT_VERIFIED'));
  next();
}
