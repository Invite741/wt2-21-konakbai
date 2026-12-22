# WT2 · Assignment 2 — Web Application Architecture with Express

**Variant 21 — Coworking and Meeting Rooms.** An Express 5 application with an MVC structure and server-rendered EJS pages that create, read, update and delete rooms. The booking cost calculator from A1 is one of its features. Rooms are stored in `data/rooms.json`.

Student: **Konakbai Yerassyl** · Student ID: **252721** · Group: **SE-2524**

## Install and run

Requires Node.js 22 or newer (course baseline: 24 LTS).

```bash
git clone https://github.com/Invite741/wt2-21-konakbai.git
cd wt2-21-konakbai
npm install
npm test           # unit tests and Supertest tests
npm start          # http://localhost:3000
npm run dev        # restarts on file changes
```

Runtime dependencies: `express` and `ejs` only. `supertest` is a development dependency used by the tests.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `ROOMS_FILE` | `data/rooms.json` | Where the rooms are stored |
| `HISTORY_FILE` | `data/history.json` | Where the calculator history is stored |

`.env` files are not loaded automatically; set the variables in the shell, for example `$env:PORT=4000; npm start` in PowerShell.

## Pages

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| GET | `/` | Home | 200 | — |
| GET | `/rooms` | List with search, filters, sort and pagination | 200 | 400 invalid query value |
| GET | `/rooms/new` | Empty form | 200 | — |
| POST | `/rooms` | Create | 303 → `/rooms/:id` | 400, 409 — the form with messages and entered values |
| GET | `/rooms/:id` | Details | 200 | 404 |
| GET | `/rooms/:id/edit` | Filled form | 200 | 404 |
| POST | `/rooms/:id` | Update | 303 → `/rooms/:id` | 400, 404, 409 |
| POST | `/rooms/:id/delete` | Delete after `confirm()` | 303 → `/rooms` | 404 |
| GET | `/calculator` | A1 calculator | 200 | 400 |
| GET | `/about` | Student and variant | 200 | — |

## JSON endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/rooms` | 200, array; same search, filters and sort as the page | 400 |
| GET | `/api/rooms/:id` | 200, object | 404 `{ "error": "NotFound", "message": "…" }` |
| GET | `/api/calculate` | 200 `{ input, result, calculatedAt }` | 400 with `fields` |

### List parameters

| Parameter | Values |
|---|---|
| `q` | case-insensitive search in name, description, type and amenities |
| `type` | `meeting`, `boardroom`, `coworking`, `phone-booth`, `event` |
| `active` | `true`, `false` |
| `sort` | `name` (default), `capacity`, `hourlyRate`, `floor` |
| `order` | `asc` (default), `desc` |
| `page`, `limit` | from 1; `limit` up to 50. The page shows 6 rooms by default, the API returns all rooms unless `limit` is given |

Requests for Postman are in [`postman/A2-coworking.postman_collection.json`](postman/A2-coworking.postman_collection.json).

## Room fields

| Field | Rule |
|---|---|
| `name` | required, 2–80 characters, unique |
| `type` | required, one of the types above |
| `capacity` | required integer, 1–50 |
| `hourlyRate` | required number, 100–100 000 KZT |
| `floor` | required integer, −2 to 40 |
| `amenities` | array of known amenities |
| `description` | optional, up to 300 characters |
| `isActive` | boolean |

`id` (UUID), `createdAt` and `updatedAt` are set by the server. `type` and `description` were added to the fields of the variant card.

## Business rules

Both rules are in `services/rooms.service.js` and apply to create and update.

1. **The room name is unique**, ignoring case → `409 Conflict`. The check and the write happen in one queued operation, so two simultaneous requests cannot create the same name.
2. **A phone booth holds at most 4 people** (relation between `type` and `capacity`) → `400`.

## Structure

```
app.js, server.js   the configured app / listen()
routes/             URL → middleware → controller
controllers/        req and res, choose render, redirect or json
services/           business rules, search and sort; no req/res
models/             rooms.repository.js (JSON file), room.schema.js (fields and limits)
middlewares/        logger, locals, validate, load-item, not-found, error-handler
views/, public/     EJS pages and partials, CSS
lib/                calculator.js, validate.js and storage.js from A1 (unchanged), errors.js, profile.js
tests/              node:test and Supertest
```

Middleware order: parsers and static → logger → routes → not found → error handler.

## Screenshots

| List with filters | Form with an error |
|---|---|
| ![List](docs/screenshots/a2-01-list-filters.png) | ![Form](docs/screenshots/a2-02-form-errors.png) |

| Details | 404 |
|---|---|
| ![Details](docs/screenshots/a2-03-details.png) | ![404](docs/screenshots/a2-04-404.png) |

| `<script>` is shown as text, no alert | Calculator |
|---|---|
| ![Script test](docs/screenshots/a2-05-script-test.png) | ![Calculator](docs/screenshots/a2-06-calculator.png) |

Mobile width (375 px): [screenshot](docs/screenshots/a2-07-mobile.png).

## Decisions

- Only the repository knows about the file, so in A3 it can be replaced with PostgreSQL without changing controllers or views.
- Create and update use the same `roomSchema`; the form takes its `min` and `max` attributes from the same limits.
- `validate` remembers which form view to use, so the central error handler can show both 400 and 409 errors in the form, and controllers need no `try/catch`.
- All file operations go through one queue and the file is replaced with a rename, so concurrent requests do not lose data.
- The calculator form now uses GET. The history from A1 is shown as the last five calculations on that page; the separate `/api/history` endpoints of A1 were not moved to Express.
