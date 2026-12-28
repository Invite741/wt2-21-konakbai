import { pool } from '../db/pool.js';

const toBooking = (row) => ({
  id: row.id,
  roomId: row.room_id,
  userEmail: row.user_email,
  startsAt: row.starts_at.toISOString(),
  endsAt: row.ends_at.toISOString(),
  memberType: row.member_type,
  projector: row.projector,
  totalPrice: Number(row.total_price),
  status: row.status,
  createdAt: row.created_at.toISOString(),
});

export async function findByRoom(roomId) {
  const { rows } = await pool.query('SELECT * FROM bookings WHERE room_id = $1 ORDER BY starts_at', [roomId]);
  return rows.map(toBooking);
}

export async function hasOverlap(roomId, startsAt, endsAt, db) {
  const { rows } = await db.query(
    `SELECT EXISTS (
       SELECT 1
       FROM bookings
       WHERE room_id = $1 AND status = 'confirmed' AND starts_at < $3 AND ends_at > $2
     ) AS overlap`,
    [roomId, startsAt, endsAt],
  );
  return rows[0].overlap;
}

export async function insert(booking, db) {
  const { rows } = await db.query(
    `INSERT INTO bookings (room_id, user_email, starts_at, ends_at, member_type, projector, total_price)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      booking.roomId, booking.userEmail, booking.startsAt, booking.endsAt,
      booking.memberType, booking.projector, booking.totalPrice,
    ],
  );
  return toBooking(rows[0]);
}
