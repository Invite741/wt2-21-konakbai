import * as reportsService from '../services/reports.service.js';

export async function roomUsage(req, res) {
  const { from = null, to = null } = req.valid.query;
  const rows = await reportsService.roomUsage(req.valid.query);
  res.json({ data: rows, meta: { from, to, total: rows.length } });
}
