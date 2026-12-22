import { readFile, writeFile, rename, mkdir, unlink } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_FILE = path.join(ROOT, 'data', 'rooms.json');

const dataFile = () => (process.env.ROOMS_FILE ? path.resolve(process.env.ROOMS_FILE) : DEFAULT_FILE);

let queue = Promise.resolve();

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

async function load() {
  let text;
  try {
    text = await readFile(dataFile(), 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  if (text.trim() === '') return [];
  const data = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error(`${dataFile()} must contain a JSON array`);
  return data;
}

async function save(rooms) {
  const file = dataFile();
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(rooms, null, 2) + '\n', 'utf8');
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(tmp, file);
      return;
    } catch (err) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(err.code) || attempt >= 5) {
        await unlink(tmp).catch(() => {});
        throw err;
      }
      await delay(25 * attempt);
    }
  }
}

export function findAll() {
  return enqueue(load);
}

export function findById(id) {
  return enqueue(async () => (await load()).find((room) => room.id === id) ?? null);
}

export function modify(change) {
  return enqueue(async () => {
    const rooms = await load();
    const { rooms: next, result } = await change(rooms);
    if (next) await save(next);
    return result;
  });
}
