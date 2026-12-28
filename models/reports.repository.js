import { pool } from '../db/pool.js';

export async function roomUsage({ from = null, to = null } = {}) {
  const { rows } = await pool.query(
    `SELECT r.id, r.name, r.type,
       count(b.id)::int AS bookings,
       COALESCE(sum(EXTRACT(EPOCH FROM b.ends_at - b.starts_at)) / 3600, 0)::float AS booked_hours,
       COALESCE(sum(b.total_price), 0)::float AS revenue,
       COALESCE(round(avg(b.total_price), 2), 0)::float AS average_price
     FROM rooms r
     LEFT JOIN bookings b
       ON b.room_id = r.id
      AND b.status = 'confirmed'
      AND ($1::date IS NULL OR b.starts_at >= $1::date::timestamp AT TIME ZONE 'Asia/Almaty')
      AND ($2::date IS NULL OR b.starts_at < ($2::date + 1)::timestamp AT TIME ZONE 'Asia/Almaty')
     GROUP BY r.id
     ORDER BY revenue DESC, r.name`,
    [from, to],
  );
  return rows.map((row) => ({
    roomId: row.id,
    name: row.name,
    type: row.type,
    bookings: row.bookings,
    bookedHours: row.booked_hours,
    revenue: row.revenue,
    averagePrice: row.average_price,
  }));
}
