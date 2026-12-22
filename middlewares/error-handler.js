const NAMES = { 400: 'BadRequest', 404: 'NotFound', 409: 'Conflict', 413: 'PayloadTooLarge' };
const TITLES = { 400: 'Invalid request', 404: 'Not found', 409: 'Conflict' };

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  const isServerError = status >= 500;
  if (isServerError) console.error(err.stack ?? err);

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
