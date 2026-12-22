export class HttpError extends Error {
  constructor(status, errorName, message, { fields, values } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.errorName = errorName;
    this.fields = fields;
    this.values = values;
  }
}

export const badRequest = (message, options) => new HttpError(400, 'ValidationError', message, options);
export const notFound = (message = 'Resource not found') => new HttpError(404, 'NotFound', message);
export const conflict = (message, options) => new HttpError(409, 'Conflict', message, options);
