import { HttpError } from '../lib/http-error.js';
import { logger } from '../logger.js';
import * as apiKeyService from '../services/api-key.service.js';

// TEMPORARY: set AUTH_DISABLED=true to let requests through without a valid API key.
// A valid Bearer key is still honoured (so usage stays attributed); otherwise an anonymous
// key with access to all models is used. Its id is null, so request_log.api_key_id is NULL.
const AUTH_DISABLED = process.env.AUTH_DISABLED === 'true';
const ANONYMOUS_KEY = Object.freeze({ id: null, name: 'anonymous', allowed_models: [], rpm_limit: 600 });

if (AUTH_DISABLED) logger.warn('AUTH_DISABLED=true: /v1 accepts unauthenticated requests');

/** Resolves the Bearer token to an active API key and attaches it as req.apiKey. */
export async function authenticate(req, res, next) {
  const token = (req.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  const apiKey = token ? await apiKeyService.findActiveByRawKey(token) : null;
  if (!apiKey && !AUTH_DISABLED) throw new HttpError(401, 'invalid api key');
  req.apiKey = apiKey ?? ANONYMOUS_KEY;
  next();
}
