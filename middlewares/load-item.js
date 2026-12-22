import * as roomsService from '../services/rooms.service.js';

export async function loadItem(req, res, next) {
  const room = await roomsService.getById(req.params.id);
  req.item = room;
  res.locals.item = room;
  next();
}
