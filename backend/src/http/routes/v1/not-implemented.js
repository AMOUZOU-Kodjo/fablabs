import { AppError } from '../../../shared/errors/app-error.js';
export function notImplemented(routeName) {
  return (_req, _res, next) => next(new AppError('NOT_IMPLEMENTED', { route: routeName }));
}
