import { AppError } from '../../shared/errors/app-error.js';

export function notFound(req, _res, next) {
  next(new AppError('NOT_FOUND', null, `Route introuvable: ${req.method} ${req.originalUrl}`));
}
