import { pool, withTransaction } from '../db/pool.js';

const ROOM_COLUMNS = `
  r.id, r.name, r.type, r.capacity, r.hourly_rate, r.floor, r.description, r.is_active,
  r.bookings_count, r.created_at, r.updated_at,
  ARRAY(
    SELECT a.name
    FROM room_amenities ra
    JOIN amenities a ON a.id = ra.amenity_id
    WHERE ra.room_id = r.id
    ORDER BY ra.id
  ) AS amenities`;

const SORT_COLUMNS = {
  name: 'lower(r.name)',
  capacity: 'r.capacity',
  hourlyRate: 'r.hourly_rate',
  floor: 'r.floor',
};

const SORT_DIRECTIONS = { asc: 'ASC', desc: 'DESC' };

const FILTER = `
  WHERE ($1::text IS NULL
      OR r.name ILIKE $1 OR r.description ILIKE $1 OR r.type ILIKE $1
      OR EXISTS (
        SELECT 1
        FROM room_amenities ra
        JOIN amenities a ON a.id = ra.amenity_id
        WHERE ra.room_id = r.id AND a.name ILIKE $1
      ))
    AND ($2::text IS NULL OR r.type = $2)
    AND ($3::boolean IS NULL OR r.is_active = $3)`;

const toRoom = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type,
  capacity: row.capacity,
  hourlyRate: Number(row.hourly_rate),
  floor: row.floor,
  amenities: row.amenities,
  description: row.description,
  isActive: row.is_active,
  bookingsCount: row.bookings_count,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

const toPattern = (q) => (q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null);

const filterValues = ({ q, type, isActive }) => [toPattern(q), type ?? null, isActive ?? null];

export async function count(filters) {
  const { rows } = await pool.query(`SELECT count(*)::int AS total FROM rooms r ${FILTER}`, filterValues(filters));
  return rows[0].total;
}

export async function findPage({ sort, order, limit, offset, ...filters }) {
  const column = SORT_COLUMNS[sort];
  const direction = SORT_DIRECTIONS[order];
  if (!column || !direction) throw new TypeError(`Unsupported sorting: ${sort} ${order}`);
  const { rows } = await pool.query(
    `SELECT ${ROOM_COLUMNS}
     FROM rooms r ${FILTER}
     ORDER BY ${column} ${direction}, lower(r.name)
     LIMIT $4 OFFSET $5`,
    [...filterValues(filters), limit, offset],
  );
  return rows.map(toRoom);
}

export async function findById(id, db = pool) {
  const { rows } = await db.query(`SELECT ${ROOM_COLUMNS} FROM rooms r WHERE r.id = $1`, [id]);
  return rows.length > 0 ? toRoom(rows[0]) : null;
}

export async function findByIdWithBookings(id) {
  const { rows } = await pool.query(
    `SELECT ${ROOM_COLUMNS},
       b.id AS booking_id, b.user_email, b.starts_at, b.ends_at, b.total_price, b.status
     FROM rooms r
     LEFT JOIN bookings b ON b.room_id = r.id
     WHERE r.id = $1
     ORDER BY b.starts_at`,
    [id],
  );
  if (rows.length === 0) return null;
  const bookings = rows
    .filter((row) => row.booking_id !== null)
    .map((row) => ({
      id: row.booking_id,
      userEmail: row.user_email,
      startsAt: row.starts_at.toISOString(),
      endsAt: row.ends_at.toISOString(),
      totalPrice: Number(row.total_price),
      status: row.status,
    }));
  return { ...toRoom(rows[0]), bookings };
}

async function insertAmenities(db, roomId, names) {
  await db.query(
    `INSERT INTO room_amenities (room_id, amenity_id)
     SELECT $1, a.id
     FROM unnest($2::text[]) WITH ORDINALITY AS wanted (name, position)
     LEFT JOIN amenities a ON a.name = wanted.name
     ORDER BY wanted.position`,
    [roomId, names],
  );
}

const writeValues = (data) => [
  data.name, data.type, data.capacity, data.hourlyRate, data.floor, data.description, data.isActive,
];

export function create(data) {
  return withTransaction(async (db) => {
    const { rows } = await db.query(
      `INSERT INTO rooms (name, type, capacity, hourly_rate, floor, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      writeValues(data),
    );
    await insertAmenities(db, rows[0].id, data.amenities);
    return findById(rows[0].id, db);
  });
}

export function update(id, data) {
  return withTransaction(async (db) => {
    const { rowCount } = await db.query(
      `UPDATE rooms
       SET name = $1, type = $2, capacity = $3, hourly_rate = $4, floor = $5, description = $6, is_active = $7,
           updated_at = now()
       WHERE id = $8`,
      [...writeValues(data), id],
    );
    if (rowCount === 0) return null;
    await db.query('DELETE FROM room_amenities WHERE room_id = $1', [id]);
    await insertAmenities(db, id, data.amenities);
    return findById(id, db);
  });
}

export async function remove(id) {
  const { rowCount } = await pool.query('DELETE FROM rooms WHERE id = $1', [id]);
  return rowCount > 0;
}

export async function lockForBooking(id, db) {
  const { rows } = await db.query('SELECT hourly_rate, is_active FROM rooms WHERE id = $1 FOR UPDATE', [id]);
  return rows.length > 0 ? { hourlyRate: Number(rows[0].hourly_rate), isActive: rows[0].is_active } : null;
}

export async function incrementBookingsCount(id, db) {
  await db.query('UPDATE rooms SET bookings_count = bookings_count + 1 WHERE id = $1', [id]);
}
