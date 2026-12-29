import { HttpError } from '../lib/http-error.js';
import { RateLimiter } from '../services/rate-limiter.service.js';

const limiter = new RateLimiter({ windowMs: 60_000 });

/** Per-key requests-per-minute limit (key.rpm_limit). Must run after authenticate. */
export function rateLimit(req, res, next) {
  const { allowed, retryAfterSec } = limiter.consume(req.apiKey.id, req.apiKey.rpm_limit);
  if (!allowed) throw new HttpError(429, 'rate limit exceeded', { 'retry-after': String(retryAfterSec) });
  next();
}
