import * as repository from '../models/rooms.repository.js';
import { badRequest, notFound } from '../lib/errors.js';

export const PHONE_BOOTH_MAX_CAPACITY = 4;

function applyRules(data) {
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
    amenities: [...new Set(data.amenities ?? [])],
    description: data.description ?? '',
    isActive: Boolean(data.isActive),
  };
}

export async function list({ q, type, active, sort = 'name', order = 'asc', page = 1, limit, keepPage = false }) {
  const filters = { q, type, isActive: active === undefined ? undefined : active === 'true' };
  const total = await repository.count(filters);
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = keepPage ? page : Math.min(page, pages);
  const items = await repository.findPage({ ...filters, sort, order, limit, offset: (current - 1) * limit });
  return { items, total, page: current, pages, limit };
}

export async function getById(id) {
  const room = await repository.findById(id);
  if (!room) throw notFound('Room not found');
  return room;
}

export async function getWithBookings(id) {
  const room = await repository.findByIdWithBookings(id);
  if (!room) throw notFound('Room not found');
  return room;
}

export async function create(input) {
  const data = normalize(input);
  applyRules(data);
  return repository.create(data);
}

export async function update(id, input) {
  const data = normalize(input);
  applyRules(data);
  const room = await repository.update(id, data);
  if (!room) throw notFound('Room not found');
  return room;
}

export async function remove(id) {
  if (!(await repository.remove(id))) throw notFound('Room not found');
}
