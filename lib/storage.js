// History of calculations in a JSON file, using only fs/promises (no *Sync calls).
// All reads and writes go through one promise queue, so two requests that arrive
// at the same time cannot overwrite each other's records.
import { readFile, writeFile, rename, mkdir, unlink } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_HISTORY_FILE = path.join(PROJECT_ROOT, 'data', 'history.json');

export class CorruptHistoryError extends Error {
  constructor(file, cause) {
    super(`History file ${file} is corrupted`, { cause });
    this.name = 'CorruptHistoryError';
  }
}

export function createStorage(file = DEFAULT_HISTORY_FILE) {
  const historyFile = path.resolve(PROJECT_ROOT, file);
  let queue = Promise.resolve();

  /** Runs tasks one after another; a failed task does not block the next ones. */
  function enqueue(task) {
    const run = queue.then(task);
    queue = run.catch(() => {});
    return run;
  }

  async function load() {
    let text;
    try {
      text = await readFile(historyFile, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return []; // missing file = empty history
      throw err;
    }
    if (text.trim() === '') return [];
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new CorruptHistoryError(historyFile, err);
    }
    if (!Array.isArray(data)) throw new CorruptHistoryError(historyFile);
    return data;
  }

  async function save(records) {
    await mkdir(path.dirname(historyFile), { recursive: true });
    const tmp = `${historyFile}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(records, null, 2) + '\n', 'utf8');
    // Write to a temp file and rename it: a crash in the middle never leaves half a JSON file.
    // On Windows (antivirus / OneDrive) the rename can fail for a moment, so retry a few times.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await rename(tmp, historyFile);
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

  return {
    file: historyFile,

    /** Creates the file with [] if it does not exist yet. */
    init() {
      return enqueue(async () => {
        try {
          await readFile(historyFile);
        } catch (err) {
          if (err.code !== 'ENOENT') throw err;
          await save([]);
        }
      });
    },

    /** Newest first. */
    list({ limit } = {}) {
      return enqueue(async () => {
        const newestFirst = (await load()).reverse();
        return limit ? newestFirst.slice(0, limit) : newestFirst;
      });
    },

    add(input, result) {
      return enqueue(async () => {
        const records = await load();
        const record = { id: randomUUID(), input, result, createdAt: new Date().toISOString() };
        records.push(record);
        await save(records);
        return record;
      });
    },

    clear() {
      return enqueue(() => save([]));
    },
  };
}
