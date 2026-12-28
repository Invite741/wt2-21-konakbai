import { pool } from '../db/pool.js';

export async function find(key, maxAgeMs) {
  const { rows } = await pool.query(
    `SELECT payload, fetched_at
     FROM api_cache
     WHERE key = $1 AND fetched_at > now() - $2 * interval '1 millisecond'`,
    [key, maxAgeMs],
  );
  return rows.length > 0 ? { payload: rows[0].payload, fetchedAt: rows[0].fetched_at.getTime() } : null;
}

export async function save(key, payload) {
  await pool.query(
    `INSERT INTO api_cache (key, payload)
     VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, fetched_at = now()`,
    [key, JSON.stringify(payload)],
  );
}
