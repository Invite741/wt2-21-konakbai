import { badGateway, gatewayTimeout, notFound } from '../lib/errors.js';
import * as cacheTable from '../models/api-cache.repository.js';

const MAX_ENTRIES = 200;
const memory = new Map();

const baseUrl = () => process.env.NAGER_BASE_URL || 'https://date.nager.at/api/v3';
const timeoutMs = () => Number(process.env.EXTERNAL_TIMEOUT_MS) || 5000;
const ttlMs = () => Math.max(10, Number(process.env.CACHE_TTL_MINUTES) || 60) * 60 * 1000;

function remember(key, payload, fetchedAt) {
  memory.delete(key);
  memory.set(key, { payload, fetchedAt });
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value);
}

async function readCache(key) {
  const entry = memory.get(key);
  if (entry && Date.now() - entry.fetchedAt < ttlMs()) return { payload: entry.payload, source: 'memory' };
  try {
    const row = await cacheTable.find(key, ttlMs());
    if (!row) return null;
    remember(key, row.payload, row.fetchedAt);
    return { payload: row.payload, source: 'database' };
  } catch (err) {
    console.error('Reading api_cache failed:', err.message);
    return null;
  }
}

async function writeCache(key, payload) {
  remember(key, payload, Date.now());
  try {
    await cacheTable.save(key, payload);
  } catch (err) {
    console.error('Writing api_cache failed:', err.message);
  }
}

async function request(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs()) });
    if (response.status === 404 || response.status === 204) {
      throw notFound('No public holidays were found for this country and year');
    }
    if (!response.ok) throw badGateway(`The holidays service answered with status ${response.status}`);
    return await response.json();
  } catch (err) {
    if (err.status) throw err;
    if (err.name === 'TimeoutError') throw gatewayTimeout('The holidays service did not answer in time', { cause: err });
    throw badGateway('The holidays service is unavailable or sent an invalid answer', { cause: err });
  }
}

export async function getPublicHolidays(year, country) {
  const url = `${baseUrl()}/PublicHolidays/${year}/${encodeURIComponent(country)}`;
  const cached = await readCache(url);
  if (cached) return { holidays: cached.payload, source: cached.source };

  const answer = await request(url);
  if (!Array.isArray(answer)) throw badGateway('The holidays service sent an unexpected answer');
  if (answer.length === 0) throw notFound('No public holidays were found for this country and year');

  const holidays = answer.map(({ date, name, localName }) => ({ date, name, localName }));
  await writeCache(url, holidays);
  return { holidays, source: 'api' };
}

export function clearMemoryCache() {
  memory.clear();
}
