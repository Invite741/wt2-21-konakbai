import { HttpError } from '../lib/errors.js';
import { fromDatabaseError } from '../lib/db-errors.js';

const NAMES = { 400: 'BadRequest', 404: 'NotFound', 409: 'Conflict', 413: 'PayloadTooLarge' };
const TITLES = { 400: 'Invalid request', 404: 'Not found', 409: 'Conflict', 502: 'External service error', 504: 'External service timeout' };

const isDeleteRequest = (req) => req.method === 'DELETE' || req.path.endsWith('/delete');

export function errorHandler(originalError, req, res, next) {
  if (res.headersSent) return next(originalError);

  const err = fromDatabaseError(originalError, { isDelete: isDeleteRequest(req) });

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  const isServerError = status >= 500 && !(err instanceof HttpError);
  if (status >= 500) console.error(err);
  else if (err !== originalError) console.error(`Database error ${originalError.code}: ${originalError.message}`);

  const message = isServerError ? 'Something went wrong on the server. Please try again later.' : err.message;
  const errorName = isServerError ? 'InternalServerError' : (err.errorName ?? NAMES[status] ?? 'Error');

  if (req.originalUrl.startsWith('/api/')) {
    const body = { error: errorName, message };
    if (err.fields) body.fields = err.fields;
    return res.status(status).json(body);
  }

  if (err.fields && req.formView && !isServerError) {
    return res.status(status).render(req.formView, {
      values: err.values ?? req.formValues ?? {},
      errors: err.fields,
      formError: message,
      isEdit: Boolean(res.locals.item),
    });
  }

  res.status(status).render('error', {
    status,
    title: isServerError ? 'Server error' : (TITLES[status] ?? 'Error'),
    message,
  });
}
