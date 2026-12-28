# WT2 · Assignment 3 — API and Database Integration with PostgreSQL

**Variant 21 — Coworking and Meeting Rooms.** An Express 5 application with a JSON API and EJS pages. Rooms, amenities and bookings are stored in PostgreSQL. The server calls the public API [Nager.Date](https://date.nager.at) because the space is closed on public holidays.

Student: **Konakbai Yerassyl** · Student ID: **252721** · Group: **SE-2524**

## Install and run

Requires Node.js 22 or newer (course baseline: 24 LTS) and PostgreSQL 16 or newer.

```bash
git clone https://github.com/Invite741/wt2-21-konakbai.git
cd wt2-21-konakbai
npm install
cp .env.example .env    # then set your PostgreSQL password in DATABASE_URL
npm run db:setup        # creates the database if it is missing, the tables and the seed data
npm start               # http://localhost:3000
```

`npm run db:setup` **deletes and recreates** the tables of this project, so it also resets the data. `npm test` creates its own temporary databases on the same server and removes them at the end; it does not change the data in `DATABASE_URL`.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port of the server |
| `DATABASE_URL` | required | PostgreSQL connection string |
| `NAGER_BASE_URL` | `https://date.nager.at/api/v3` | Address of the external API (no key needed) |
| `EXTERNAL_TIMEOUT_MS` | `5000` | Timeout of the external API |
| `CACHE_TTL_MINUTES` | `60` | Lifetime of a cached answer, at least 10 |
| `HISTORY_FILE` | `data/history.json` | History of the A1 calculator |

## ER diagram

```mermaid
erDiagram
    ROOMS ||--o{ BOOKINGS : "has (1:N)"
    ROOMS ||--o{ ROOM_AMENITIES : "offers"
    AMENITIES ||--o{ ROOM_AMENITIES : "is offered in"

    ROOMS {
        uuid id PK
        text name UK "unique ignoring case"
        text type "CHECK: one of 5 types"
        integer capacity "CHECK 1-50"
        numeric hourly_rate "CHECK 100-100000"
        integer floor "CHECK -2..40"
        text description
        boolean is_active
        integer bookings_count "CHECK >= 0"
        timestamptz created_at
        timestamptz updated_at
    }
    AMENITIES {
        bigint id PK
        text name UK
        timestamptz created_at
    }
    ROOM_AMENITIES {
        bigint id PK
        uuid room_id FK "UNIQUE (room_id, amenity_id)"
        bigint amenity_id FK
        timestamptz created_at
    }
    BOOKINGS {
        uuid id PK
        uuid room_id FK
        text user_email
        timestamptz starts_at
        timestamptz ends_at "CHECK >= starts_at + 1 hour"
        text member_type "CHECK guest, member, resident"
        boolean projector
        numeric total_price "CHECK >= 0"
        text status "CHECK confirmed, cancelled"
        timestamptz created_at
    }
```

- **1:N** — one room has many bookings.
- **M:N** — a room has many amenities and an amenity is in many rooms, through `room_amenities`.
- `api_cache` is a separate technical table without relationships.

### ON DELETE

| Foreign key | Action | Why |
|---|---|---|
| `bookings.room_id` | `RESTRICT` | Bookings are financial history: a room with bookings must not disappear. The API answers 409. |
| `room_amenities.room_id` | `CASCADE` | A link has no meaning without its room. |
| `room_amenities.amenity_id` | `RESTRICT` | An amenity that rooms still use must not be removed silently. |

### Indexes

`bookings (room_id, starts_at)` serves the foreign key and the overlap check. `room_amenities (amenity_id)` serves the second foreign key; `room_id` is the first column of the unique pair. `rooms (lower(name))` is unique and serves sorting by name, `rooms (type)` serves the filter. The text search uses `ILIKE '%text%'`, which a B-tree index cannot speed up; this is acceptable for a small table.

## JSON API

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/rooms` | 200 `{ data, meta: { page, limit, total } }` | 400 |
| GET | `/api/rooms/:id` | 200, room with `bookings`; `?include=external` adds the next closed days | 400, 404; 502, 504 with `include` |
| POST | `/api/rooms` | 201 and `Location` | 400, 409 |
| PUT | `/api/rooms/:id` | 200 | 400, 404, 409 |
| DELETE | `/api/rooms/:id` | 204 | 400, 404, 409 if the room has bookings |
| GET | `/api/rooms/:id/bookings` | 200, array | 400, 404 |
| POST | `/api/rooms/:id/bookings` | 201 | 400, 404, 409, 502, 504 |
| GET | `/api/reports/room-usage` | 200, optional `from` and `to` (YYYY-MM-DD) | 400 |
| GET | `/api/external/holidays` | 200, optional `year` and `country` | 400, 404, 502, 504 |
| GET | `/api/calculate` | 200, the A1 calculator | 400 |

List parameters: `q`, `type`, `active`, `sort` (`name`, `capacity`, `hourlyRate`, `floor`), `order`, `page`, `limit` (20 by default, at most 50).

Bodies for POST and PUT:

```json
{ "name": "Quiet Room", "type": "meeting", "capacity": 6, "hourlyRate": 2500, "floor": 2,
  "amenities": ["wifi", "whiteboard"], "description": "", "isActive": true }
```

```json
{ "userEmail": "guest@example.com", "startsAt": "2027-02-15T10:00:00+05:00", "endsAt": "2027-02-15T12:00:00+05:00",
  "memberType": "member", "projector": true }
```

An error is always `{ "error", "message" }`, plus `fields` for validation errors. Database errors are mapped in the error handler (`lib/db-errors.js`): 23505 → 409, 23503 and 23001 → 409 on delete or 400 for an unknown reference, 23514, 23502 and 22P02 → 400. The original message is only logged. PostgreSQL 18 reports `ON DELETE RESTRICT` as 23001, older versions as 23503, so both are handled.

The pages from A2 (`/`, `/rooms`, `/rooms/new`, `/rooms/:id`, `/rooms/:id/edit`, `/calculator`, `/about`) work on top of the database.

## Transaction

`POST /api/rooms/:id/bookings` (`services/bookings.service.js`) changes two tables in one transaction:

1. `BEGIN`
2. `SELECT … FROM rooms WHERE id = $1 FOR UPDATE` locks the room, so parallel bookings of one room wait for each other
3. reject an inactive room or an overlapping confirmed booking → `ROLLBACK`, 409
4. `INSERT INTO bookings …` with the price from the A1 calculator
5. `UPDATE rooms SET bookings_count = bookings_count + 1 …`
6. `COMMIT`

If any step fails, `withTransaction` runs `ROLLBACK` and nothing is saved. `tests/bookings.test.js` proves it with a failing second statement and with five simultaneous requests. The holidays API is called before `BEGIN`, so a slow external service does not hold the lock.

Creating and updating a room is also a transaction (`rooms` and `room_amenities`).

Booking rules: 1 hour or longer, whole minutes, in the future, at most 365 days ahead, within one day in Almaty time, not on a public holiday of Kazakhstan.

## Report

`GET /api/reports/room-usage?from=2026-11-01&to=2026-12-31` — confirmed bookings, hours and revenue of every room:

```sql
SELECT r.id, r.name, r.type,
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
ORDER BY revenue DESC, r.name;
```

`LEFT JOIN` keeps rooms without bookings in the report. The conditions on `bookings` are in `ON`, because in `WHERE` they would remove those rooms.

## External API: Nager.Date

`services/nager.client.js` calls `GET /PublicHolidays/{year}/{country}` with `fetch` and `AbortSignal.timeout`.

- **Returned fields:** `date`, `name`, `localName`; computed on the server: `weekday` and `daysLeft` (in Almaty time).
- **Used in the domain:** a booking on a holiday is rejected with 409, and `?include=external` shows the next closed days of the space.
- **Errors:** invalid input → 400 before the call, nothing found → 404, a 5xx, invalid JSON or no connection → 502, timeout → 504.
- **Cache:** a `Map` in memory, then the table `api_cache`, which survives a restart. `meta.source` shows `api`, `memory` or `database`. Errors are not cached.

## Postman

Import both files from [`postman/`](postman), select the environment *WT2 Coworking local* and run the collection from top to bottom. The 502 test needs a second copy of the server with a wrong API address (port 3001):

```bash
npm run start:broken-api
```

## Tests

`npm test` runs the unit tests and the Supertest tests against a real PostgreSQL. The external API is replaced by a local stub server, so the tests do not need the internet.

## Structure

```
db/            schema.sql, seed.sql, pool.js (one pool, withTransaction), setup.js
models/        repositories (the only place with SQL) and validation schemas
services/      business rules, nager.client.js; no req/res, no SQL
controllers/   req and res
routes/, middlewares/, views/, public/, lib/
scripts/       db-setup.js, start-broken-api.js
postman/, tests/, docs/
```

## Screenshots

| Rooms from the database | Room with bookings and closed days |
|---|---|
| ![Rooms](docs/screenshots/a3-01-rooms-list.png) | ![Room JSON](docs/screenshots/a3-02-room-json.png) |

Report: ![Report](docs/screenshots/a3-03-report-json.png)

## Decisions

- **`pg` with parameterized queries, not Sequelize.** The project has few queries, and the lock, the overlap check and the report are easier to read and explain as SQL.
- **Changes above the repository.** The page controllers and the views did not change. `rooms.service.js` changed because filtering, sorting and paging moved from JavaScript to SQL, and the unique name is now guaranteed by the database. The JSON handlers changed because A3 asks for `{ data, meta }` and new methods.
- **An invalid id now returns 400** (it was 404 in A2), because the id is a `uuid` in the database and A3 asks for this mapping.
- **If the holidays API is down and there is no cached answer, a booking is refused** with 502 or 504. It is safer than selling a day when the space is closed.
- **`bookings_count`** counts all bookings ever made for a room. It repeats data on purpose; the transaction keeps it equal to the rows in `bookings`.
