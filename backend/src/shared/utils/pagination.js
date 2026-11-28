import { AppError } from '../errors/app-error.js';

export function writableQuery(req, _res, next) {
  Object.defineProperty(req, 'query', { value: { ...req.query }, writable: true, configurable: true });
  next();
}

export function parsePagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined ? 25 : Number(query.pageSize);
  if (!Number.isInteger(page) || page < 1) throw new AppError('VALIDATION_ERROR', [{ field: 'page', issue: 'invalid' }]);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new AppError('VALIDATION_ERROR', [{ field: 'pageSize', issue: 'invalid' }]);
  const offset = (page - 1) * pageSize;
  return { page, pageSize, offset, limit: pageSize };
}

export function normalizePage(query = {}) {
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new AppError('VALIDATION_ERROR', [{ field: 'limit', issue: 'invalid' }]);
  const cursor = query.cursor ? String(query.cursor) : null;
  return { limit, cursor };
}

export function encodeCursor(value) {
  return Buffer.from(String(value), 'utf8').toString('base64url');
}

export function decodeCursor(cursor) {
  try { return Buffer.from(String(cursor), 'base64url').toString('utf8'); }
  catch { throw new AppError('VALIDATION_ERROR', [{ field: 'cursor', issue: 'invalid' }]); }
}

export function pageMeta(req, { page, pageSize, total, limit, nextCursor, rows }) {
  if (page !== undefined) {
    return { requestId: req.requestId, page, pageSize, total, totalPages: total === 0 ? 0 : Math.ceil(total / pageSize) };
  }
  return { requestId: req.requestId, limit, nextCursor: nextCursor ?? null, hasMore: Boolean(nextCursor), count: Array.isArray(rows) ? Math.min(rows.length, limit || rows.length) : undefined, total: total ?? null };
}
