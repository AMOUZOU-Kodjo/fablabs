import { AppError } from '../../shared/errors/app-error.js';
import { ErrorRegistry } from '../../shared/errors/error-registry.js';
import { logger } from './logger.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err?.message === 'Not allowed by CORS') {
    err = new AppError('PERMISSION_DENIED', null, 'Origine CORS non autorisée.');
  }

  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    err = new AppError('MALFORMED_REQUEST');
  }

  if (!(err instanceof AppError)) {
    logger.error({ err, requestId: req.requestId }, 'Unhandled error');
    err = new AppError('INTERNAL_ERROR', null, null, false);
  }

  const reg = ErrorRegistry[err.code] || ErrorRegistry.INTERNAL_ERROR;
  if (err.code === 'RATE_LIMITED' && err.details?.retryAfter) {
    res.setHeader('Retry-After', String(err.details.retryAfter));
  }

  const payload = {
    error: {
      code: err.code,
      message: err.expose ? err.message : reg.message,
      details: err.details ?? null,
      requestId: req.requestId,
    },
  };
  return res.status(err.status || reg.status).json(payload);
}
