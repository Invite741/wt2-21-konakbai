import * as roomsService from '../services/rooms.service.js';
import * as holidaysService from '../services/holidays.service.js';

const PAGE_SIZE = 6;
const API_PAGE_SIZE = 20;
const DEFAULT_VALUES = { type: 'meeting', capacity: 4, floor: 1, amenities: [], isActive: true };

export async function list(req, res) {
  const query = req.valid.query;
  const result = await roomsService.list({ ...query, limit: query.limit ?? PAGE_SIZE });
  res.render('rooms/list', { title: 'Rooms', rooms: result.items, query, pagination: result });
}

export function newForm(req, res) {
  res.render('rooms/form', { title: 'New room', values: DEFAULT_VALUES });
}

export async function create(req, res) {
  const room = await roomsService.create(req.valid.body);
  res.redirect(303, `/rooms/${room.id}?msg=created`);
}

export function show(req, res) {
  res.render('rooms/show', { title: req.item.name, room: req.item });
}

export function editForm(req, res) {
  res.render('rooms/form', { title: `Edit ${req.item.name}`, values: req.item, isEdit: true });
}

export async function update(req, res) {
  await roomsService.update(req.item.id, req.valid.body);
  res.redirect(303, `/rooms/${req.item.id}?msg=updated`);
}

export async function remove(req, res) {
  await roomsService.remove(req.item.id);
  res.redirect(303, '/rooms?msg=deleted');
}

export async function apiList(req, res) {
  const { limit = API_PAGE_SIZE, page = 1, ...filters } = req.valid.query;
  const { items, total } = await roomsService.list({ ...filters, limit, page, keepPage: true });
  res.json({ data: items, meta: { page, limit, total } });
}

export async function apiShow(req, res) {
  const room = await roomsService.getWithBookings(req.params.id);
  if (req.valid.query.include === 'external') room.external = await holidaysService.upcoming();
  res.json(room);
}

export async function apiCreate(req, res) {
  const room = await roomsService.create(req.valid.body);
  res.status(201).location(`/api/rooms/${room.id}`).json(room);
}

export async function apiUpdate(req, res) {
  res.json(await roomsService.update(req.item.id, req.valid.body));
}

export async function apiRemove(req, res) {
  await roomsService.remove(req.params.id);
  res.status(204).end();
}
