import { AppError } from '../../shared/errors/app-error.js';
import { authorizationService } from '../../modules/permissions/authorization.service.js';

export function authorize(permissionCode, opts = {}) {
  return async (req, _res, next) => {
    try {
      if (!req.user) return next(new AppError('UNAUTHENTICATED'));
      const ok = await authorizationService.hasPermission(req.user.id, permissionCode, opts.context || req);
      if (!ok) return next(opts.notFoundOnDeny ? new AppError('NOT_FOUND') : new AppError('PERMISSION_DENIED'));
      next();
    } catch (e) { next(e); }
  };
}
