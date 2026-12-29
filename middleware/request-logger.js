import { logger } from '../logger.js';

/** Logs one line per request once the response is done (or the client hung up). */
export function requestLogger(req, res, next) {
  const startedAt = performance.now();
  res.on('close', () => {
    const ms = Math.round(performance.now() - startedAt);
    const aborted = res.writableFinished ? '' : ' (aborted)';
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms${aborted}`);
  });
  next();
}
