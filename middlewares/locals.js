import { profile } from '../lib/profile.js';

const MESSAGES = { created: 'Room created', updated: 'Room updated', deleted: 'Room deleted' };

export function locals(req, res, next) {
  res.locals.profile = profile;
  const { msg } = req.query;
  res.locals.flash = typeof msg === 'string' && Object.hasOwn(MESSAGES, msg) ? MESSAGES[msg] : null;
  res.locals.item = null;
  res.locals.values = {};
  res.locals.errors = {};
  res.locals.formError = null;
  res.locals.isEdit = false;
  next();
}
