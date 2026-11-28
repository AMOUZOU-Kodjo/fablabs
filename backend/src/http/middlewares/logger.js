import pino from 'pino';
import { env } from '../../config/env.js';

export const logger = pino({ level: env.LOG_LEVEL });

export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    logger.info({
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Date.now() - start
    });
  });
  next();
}
