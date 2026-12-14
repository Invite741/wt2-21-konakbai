// WT2 A1 - Variant 21 Coworking and Meeting Rooms.
// Plain node:http server (no Express): routing, body parsing, validation, JSON-file history, logging.
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { calculateBookingCost } from './lib/calculator.js';
import { validateBookingInput } from './lib/validate.js';
import { createStorage } from './lib/storage.js';
import {
  HttpError,
  csvCell,
  parseForm,
  parseQuery,
  readBody,
  sendCsv,
  sendCss,
  sendHtml,
  sendJson,
  sendNoContent,
} from './lib/http-utils.js';
import {
  renderAbout,
  renderError,
  renderForm,
  renderMethodNotAllowed,
  renderNotFound,
  renderResult,
} from './lib/views.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');

export function createApp({ storage = createStorage(process.env.HISTORY_FILE) } = {}) {
  // ---------- handlers ----------

  async function renderFormPage(state) {
    const template = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    return renderForm(template, state);
  }

  async function showForm(req, res) {
    sendHtml(res, 200, await renderFormPage({}));
  }

  async function serveCss(req, res) {
    sendCss(res, 200, await readFile(path.join(PUBLIC_DIR, 'style.css'), 'utf8'));
  }

  // Runs the calculator for valid values and stores { id, input, result, createdAt }.
  async function calculateAndStore(values) {
    const result = calculateBookingCost(values);
    return storage.add(values, result);
  }

  async function calculateFromForm(req, res) {
    const raw = parseForm(await readBody(req));
    const { ok, values, errors } = validateBookingInput(raw);
    if (!ok) {
      // 400 + the same form with the entered values kept and one message per field.
      sendHtml(res, 400, await renderFormPage({ values: raw, errors }));
      return;
    }
    const record = await calculateAndStore(values);
    const recent = await storage.list({ limit: 10 });
    sendHtml(res, 200, renderResult({ record, recent }));
  }

  async function calculateApi(req, res, url) {
    const { ok, values, errors } = validateBookingInput(parseQuery(url.searchParams));
    if (!ok) {
      sendJson(res, 400, { error: 'ValidationError', details: errors });
      return;
    }
    const record = await calculateAndStore(values);
    sendJson(res, 200, { input: record.input, result: record.result, calculatedAt: record.createdAt });
  }

  function parseLimit(url) {
    if (!url.searchParams.has('limit')) return 20;
    const raw = url.searchParams.get('limit').trim();
    const limit = Number(raw);
    if (!/^\d+$/.test(raw) || limit < 1 || limit > 100) return null;
    return limit;
  }

  async function getHistory(req, res, url) {
    const limit = parseLimit(url);
    if (limit === null) {
      sendJson(res, 400, { error: 'ValidationError', details: { limit: 'limit must be an integer between 1 and 100' } });
      return;
    }
    sendJson(res, 200, await storage.list({ limit }));
  }

  async function deleteHistory(req, res) {
    await storage.clear();
    sendNoContent(res);
  }

  // Bonus: the whole history as a CSV download.
  async function getHistoryCsv(req, res) {
    const records = await storage.list();
    const header = ['id', 'createdAt', 'hourlyRate', 'startTime', 'endTime', 'memberType', 'projector',
      'hours', 'peakHours', 'subtotal', 'discountPercent', 'memberDiscount', 'equipmentFee', 'total', 'category'];
    const lines = records.map(({ id, createdAt, input, result }) => [
      id, createdAt, input.hourlyRate, input.startTime, input.endTime, input.memberType, input.projector ? 'yes' : 'no',
      result.hours, result.peakHours, result.subtotal, result.discountPercent, result.memberDiscount,
      result.equipmentFee, result.total, result.category,
    ].map(csvCell).join(','));
    sendCsv(res, 200, [header.join(','), ...lines].join('\r\n') + '\r\n', 'history.csv');
  }

  async function showAbout(req, res) {
    sendHtml(res, 200, renderAbout());
  }

  // ---------- route table (bonus): "METHOD /path" -> handler ----------
  const routes = new Map([
    ['GET /', showForm],
    ['GET /style.css', serveCss],
    ['POST /calculate', calculateFromForm],
    ['GET /api/calculate', calculateApi],
    ['GET /api/history', getHistory],
    ['DELETE /api/history', deleteHistory],
    ['GET /api/history.csv', getHistoryCsv],
    ['GET /about', showAbout],
  ]);

  function allowedMethods(pathname) {
    const methods = [];
    for (const key of routes.keys()) {
      const [method, routePath] = key.split(' ');
      if (routePath === pathname) methods.push(method);
    }
    return methods;
  }

  // ---------- one place for 404 / 405 / 413 / 500 ----------
  async function handleRequest(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const isApi = url.pathname.startsWith('/api/');

    try {
      const handler = routes.get(`${req.method} ${url.pathname}`);
      if (handler) {
        await handler(req, res, url);
        return;
      }

      const allowed = allowedMethods(url.pathname);
      if (allowed.length > 0) {
        const headers = { Allow: allowed.join(', ') };
        if (isApi) sendJson(res, 405, { error: 'MethodNotAllowed', message: `Use ${allowed.join(' or ')}` }, headers);
        else sendHtml(res, 405, renderMethodNotAllowed(req.method, url.pathname, allowed), headers);
        return;
      }

      if (isApi) sendJson(res, 404, { error: 'NotFound', message: `No route for ${url.pathname}` });
      else sendHtml(res, 404, renderNotFound(url.pathname));
    } catch (err) {
      if (err instanceof HttpError && err.status === 413) {
        // Tell the client we stop reading and close the connection.
        const headers = { Connection: 'close' };
        if (isApi) sendJson(res, 413, { error: 'PayloadTooLarge', message: err.message }, headers);
        else sendHtml(res, 413, renderError(413, 'Request body is too large (max 10 KB)'), headers);
        return;
      }

      // Log the details on the server, send only a generic message to the client.
      console.error(`[error] ${req.method} ${req.url}:`, err);
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (isApi) sendJson(res, 500, { error: 'InternalServerError', message: 'Something went wrong' });
      else sendHtml(res, 500, renderError(500, 'Something went wrong on the server'));
    }
  }

  const server = http.createServer((req, res) => {
    const started = process.hrtime.bigint();
    // One log line per request when the response is finished.
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    handleRequest(req, res);
  });

  return { server, storage, routes };
}

// Start the server only when this file is run directly (node server.js), not when imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server, storage } = createApp();
  await storage.init();
  server.listen(PORT, () => {
    console.log(`Coworking booking calculator: http://localhost:${PORT}  (history: ${storage.file})`);
  });
}
