import { mkdtemp, copyFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(os.tmpdir(), 'wt2-a2-'));
const seed = path.resolve(import.meta.dirname, '..', 'data', 'rooms.json');

process.env.NODE_ENV = 'test';
process.env.ROOMS_FILE = path.join(dir, 'rooms.json');
process.env.HISTORY_FILE = path.join(dir, 'history.json');

export const resetRooms = () => copyFile(seed, process.env.ROOMS_FILE);
await resetRooms();

export const { default: app } = await import('../app.js');

export const validRoom = {
  name: 'Test Room',
  type: 'meeting',
  capacity: '6',
  hourlyRate: '2500.50',
  floor: '2',
  amenities: ['wifi', 'whiteboard'],
  description: 'Created by a test',
  isActive: 'true',
};
