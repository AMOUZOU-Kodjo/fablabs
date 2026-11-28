import { randomUUID } from 'crypto';

export function requestId(req, res, next) {
  const headerId = req.headers['x-request-id'];
  const id = typeof headerId === 'string' && headerId.length > 0 ? headerId : randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
