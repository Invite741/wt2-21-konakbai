import { createDatabaseIfMissing, runSqlFiles } from '../db/setup.js';

const url = process.env.DATABASE_URL;

if (!url) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env and set your PostgreSQL password.');
  process.exit(1);
}

try {
  try {
    await runSqlFiles(url);
  } catch (err) {
    if (err.code !== '3D000') throw err;
    await createDatabaseIfMissing(url);
    console.log('Database created');
    await runSqlFiles(url);
  }
  console.log('Tables created and filled with seed data');
} catch (err) {
  console.error(`Database setup failed: ${err.message || err.code}`);
  process.exitCode = 1;
}
