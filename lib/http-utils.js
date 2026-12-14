// Small helpers around the raw req / res objects of node:http.

export const MAX_BODY_BYTES = 10 * 1024; // 10 KB

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

function send(res, status, body, contentType, headers = {}) {
  if (res.headersSent) return; // never answer twice (ERR_HTTP_HEADERS_SENT)
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

export function sendHtml(res, status, html, headers) {
  send(res, status, html, 'text/html; charset=utf-8', headers);
}

export function sendJson(res, status, data, headers) {
  send(res, status, JSON.stringify(data, null, 2), 'application/json; charset=utf-8', headers);
}

export function sendCss(res, status, css, headers) {
  send(res, status, css, 'text/css; charset=utf-8', headers);
}

export function sendCsv(res, status, csv, filename) {
  send(res, status, csv, 'text/csv; charset=utf-8', {
    'Content-Disposition': `attachment; filename="${filename}"`,
  });
}

export function sendNoContent(res, headers = {}) {
  if (res.headersSent) return;
  res.writeHead(204, headers);
  res.end();
}

/**
 * Reads the request body as a stream (it arrives in chunks, not at once).
 * Counts the bytes and stops with 413 as soon as the limit is exceeded.
 */
export function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > limit) {
      req.pause();
      reject(new HttpError(413, `Request body is larger than ${limit / 1024} KB`));
      return;
    }

    const chunks = [];
    let size = 0;
    let finished = false;

    const cleanup = () => {
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onError);
    };
    const onData = (chunk) => {
      size += chunk.length;
      if (size > limit) {
        finished = true;
        cleanup();
        req.pause(); // stop reading the rest
        reject(new HttpError(413, `Request body is larger than ${limit / 1024} KB`));
        return;
      }
      chunks.push(chunk);
    };
    const onEnd = () => {
      if (finished) return;
      finished = true;
      cleanup();
      resolve(Buffer.concat(chunks).toString('utf8'));
    };
    const onError = (err) => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(err);
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

/** URLSearchParams -> plain object of strings (last value wins). */
export function parseQuery(searchParams) {
  return Object.fromEntries(searchParams);
}

/** application/x-www-form-urlencoded body -> plain object of strings. */
export function parseForm(body) {
  return Object.fromEntries(new URLSearchParams(body));
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** One CSV cell: quotes it when needed and blocks spreadsheet formula injection. */
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
