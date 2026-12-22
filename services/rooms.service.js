import { randomUUID } from 'node:crypto';
import * as repository from '../models/rooms.repository.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';

export const PHONE_BOOTH_MAX_CAPACITY = 4;

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function applyRules(data, rooms, selfId) {
  if (rooms.some((room) => room.id !== selfId && sameName(room.name, data.name))) {
    throw conflict(`A room named "${data.name}" already exists`, {
      fields: { name: `A room named "${data.name}" already exists` },
    });
  }
  if (data.type === 'phone-booth' && data.capacity > PHONE_BOOTH_MAX_CAPACITY) {
    throw badRequest(`A phone booth holds at most ${PHONE_BOOTH_MAX_CAPACITY} people`, {
      fields: { capacity: `A phone booth holds at most ${PHONE_BOOTH_MAX_CAPACITY} people` },
    });
  }
}

function normalize(data) {
  return {
    name: data.name,
    type: data.type,
    capacity: data.capacity,
    hourlyRate: data.hourlyRate,
    floor: data.floor,
    amenities: data.amenities ?? [],
    description: data.description ?? '',
    isActive: Boolean(data.isActive),
  };
}

function matchesText(room, q) {
  const needle = q.toLowerCase();
  return [room.name, room.description, room.type, ...room.amenities].some((field) => String(field).toLowerCase().includes(needle));
}

function compare(field, order) {
  const direction = order === 'desc' ? -1 : 1;
  return (a, b) => {
    const left = a[field];
    const right = b[field];
    const result = typeof left === 'string' ? left.localeCompare(right, 'en', { sensitivity: 'base' }) : left - right;
    return (result || a.name.localeCompare(b.name, 'en')) * direction;
  };
}

export async function list({ q, type, active, sort = 'name', order = 'asc', page, limit } = {}) {
  let rooms = await repository.findAll();
  if (q) rooms = rooms.filter((room) => matchesText(room, q));
  if (type) rooms = rooms.filter((room) => room.type === type);
  if (active) rooms = rooms.filter((room) => String(room.isActive) === active);
  rooms = [...rooms].sort(compare(sort, order));

  const total = rooms.length;
  if (!limit) return { items: rooms, total, page: 1, pages: 1, limit: null };

  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page ?? 1, pages);
  return { items: rooms.slice((current - 1) * limit, current * limit), total, page: current, pages, limit };
}

export async function getById(id) {
  const room = await repository.findById(id);
  if (!room) throw notFound('Room not found');
  return room;
}

export function create(input) {
  const data = normalize(input);
  return repository.modify((rooms) => {
    applyRules(data, rooms);
    const now = new Date().toISOString();
    const room = { id: randomUUID(), ...data, createdAt: now, updatedAt: now };
    return { rooms: [...rooms, room], result: room };
  });
}

export function update(id, input) {
  const data = normalize(input);
  return repository.modify((rooms) => {
    const index = rooms.findIndex((room) => room.id === id);
    if (index === -1) throw notFound('Room not found');
    applyRules(data, rooms, id);
    const room = { ...rooms[index], ...data, updatedAt: new Date().toISOString() };
    const next = [...rooms];
    next[index] = room;
    return { rooms: next, result: room };
  });
}

export function remove(id) {
  return repository.modify((rooms) => {
    if (!rooms.some((room) => room.id === id)) throw notFound('Room not found');
    return { rooms: rooms.filter((room) => room.id !== id), result: true };
  });
}
