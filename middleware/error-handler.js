import { HttpError } from '../lib/http-error.js';
import { logger } from '../logger.js';

/** Catch-all for unmatched routes. */
export function notFound(req, res, next) {
  next(new HttpError(404, `route ${req.method} ${req.path} not found`));
}

/** Converts any error into an OpenAI-style JSON error body. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // HttpError, or body-parser errors (which carry status + expose)
  const status = err.status ?? err.statusCode ?? 500;
  const isServerError = status >= 500;

  if (isServerError) logger.error('unhandled error', { url: req.originalUrl, error: err.message, stack: err.stack });
  if (res.headersSent) return res.end();

  if (err.headers) res.set(err.headers);
  res.status(status).json({ error: { message: isServerError ? 'internal error' : err.message } });
}
