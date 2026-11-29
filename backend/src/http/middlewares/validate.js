import { ZodError } from 'zod';
import { AppError } from '../../shared/errors/app-error.js';

function zodToDetails(error) {
  return error.issues.map((i) => ({ field: i.path.join('.') || 'body', issue: i.message }));
}

function setReq(req, key, value) {
  try {
    req[key] = value;
  } catch {
    Object.defineProperty(req, key, { value, writable: true, enumerable: true, configurable: true });
  }
}

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (body) setReq(req, 'body', body.parse(req.body));
      if (query) setReq(req, 'query', query.parse(req.query));
      if (params) setReq(req, 'params', params.parse(req.params));
      next();
    } catch (e) {
      if (e instanceof ZodError) return next(new AppError('VALIDATION_ERROR', zodToDetails(e)));
      next(e);
    }
  };
}
