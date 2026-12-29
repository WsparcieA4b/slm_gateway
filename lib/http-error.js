/** Error carrying an HTTP status (and optional response headers) for the error handler. */
export class HttpError extends Error {
  constructor(status, message, headers) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.headers = headers;
  }
}
