import * as bookingsService from '../services/bookings.service.js';

export async function list(req, res) {
  res.json(await bookingsService.listByRoom(req.item.id));
}

export async function create(req, res) {
  res.status(201).json(await bookingsService.create(req.item.id, req.valid.body));
}
