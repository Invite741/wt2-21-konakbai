import { readFile } from 'node:fs/promises';
import pg from 'pg';

const readSql = (name) => readFile(new URL(name, import.meta.url), 'utf8');

export async function createDatabaseIfMissing(connectionString) {
  const url = new URL(connectionString);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (rowCount > 0) return false;
    await client.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`);
    return true;
  } finally {
    await client.end();
  }
}

export async function runSqlFiles(connectionString, files = ['schema.sql', 'seed.sql']) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    for (const file of files) await client.query(await readSql(file));
    await client.query('COMMIT');
  } finally {
    await client.end();
  }
}
