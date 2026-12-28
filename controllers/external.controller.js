import * as holidaysService from '../services/holidays.service.js';

export async function holidays(req, res) {
  const { items, country, year, source } = await holidaysService.list(req.valid.query);
  res.json({ data: items, meta: { country, year, total: items.length, source } });
}
