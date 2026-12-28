import app from './app.js';
import { pool } from './db/pool.js';

const port = Number(process.env.PORT) || 3000;

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and set your PostgreSQL password.');
  process.exit(1);
}

try {
  await pool.query('SELECT 1 FROM rooms LIMIT 1');
} catch (err) {
  console.error(`The database is not ready: ${err.message || err.code}. Check DATABASE_URL and run npm run db:setup.`);
  process.exit(1);
}

const server = app.listen(port, (err) => {
  if (err) {
    console.error(`Cannot listen on port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`Server listening on http://localhost:${port}`);
});

let stopping = false;

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: closing the server and the connection pool`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
