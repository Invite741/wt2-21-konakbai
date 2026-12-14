# WT2 · Assignment 1 — Server-Side Programming Fundamentals with Node.js

**Variant 21 — Coworking and Meeting Rooms.** A booking-cost calculator served by a plain Node.js `http` server (no Express, no runtime dependencies). The browser posts a form, the server validates it, calculates the cost, stores the result in `data/history.json` and returns an HTML page or JSON.

Student: **YOUR FULL NAME** · Student ID: **YOUR STUDENT ID** · Group: **YOUR GROUP**

## The calculator (A1 card)

Inputs: hourly rate (KZT), start time, end time, member type, projector.

| Rule | Value |
|---|---|
| Peak time | 09:00–18:00, peak hours cost ×1.2 (+20 % surcharge) |
| Minimum booking | 1 hour; end time must be after start time on the same day |
| Member discount | guest 0 %, member −20 %, resident −40 % (applied to the subtotal) |
| Equipment | projector +1 000 KZT (flat, not discounted) |

```
hours        = (end − start) / 60
peakHours    = overlap of [start, end) with [09:00, 18:00)
subtotal     = rate × hours + rate × peakHours × 0.2
discount     = subtotal × memberDiscount
total        = subtotal − discount + (projector ? 1000 : 0)
category     = off-peak (0 peak hours) | mixed | peak (all hours are peak)
```

Worked example: 2 000 KZT/h, 16:00–19:30, member, projector → 3.5 h, 2 peak h, subtotal 7 000 + 800 = 7 800, discount −1 560, projector +1 000, **total 7 240 KZT**, category **mixed**.

Output: hours, peak / off-peak hours, base cost, peak surcharge, subtotal, discount (% and amount), equipment fee, total, and the category with a colour **and** a text label.

## Requirements

- Node.js 22 or newer (developed on Node 26; the course baseline is the current LTS 24.x)
- npm (comes with Node.js)

## Install and run

```bash
git clone <repository-url>
cd wt2-21-<surname>
npm install        # there are no runtime dependencies, this only creates package-lock.json
npm test           # node:test — unit tests + HTTP integration tests
npm start          # http://localhost:3000
npm run dev        # restarts on file changes (node --watch)
```

On Windows PowerShell set another port with `$env:PORT=4000; npm start`, on macOS/Linux with `PORT=4000 npm start`.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `HISTORY_FILE` | `data/history.json` | Where the history is stored (relative to the project root) |

See `.env.example`. A1 does not load `.env` files automatically (no dependencies allowed), so set the variables in the shell.

## Endpoints

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` | — | 200 `text/html` — the form | — |
| GET | `/style.css` | — | 200 `text/css` | — |
| POST | `/calculate` | form body `application/x-www-form-urlencoded` | 200 HTML result page | 400 HTML form with all errors and the entered values kept; 413 if the body is larger than 10 KB |
| GET | `/api/calculate` | same fields in the query string | 200 JSON `{ input, result, calculatedAt }` | 400 `{ "error": "ValidationError", "details": { "<field>": "<message>" } }` |
| GET | `/api/history` | `?limit=` 1–100, default 20 | 200 JSON array, newest first | 400 for an invalid limit |
| DELETE | `/api/history` | — | 204 empty body | — |
| GET | `/api/history.csv` *(bonus)* | — | 200 `text/csv`, `Content-Disposition: attachment; filename="history.csv"` | — |
| GET | `/about` | — | 200 HTML: name, student ID, variant, domain | — |
| any | unknown path | — | — | 404 HTML (JSON for `/api/...`) |
| wrong method | known path | — | — | 405 with the `Allow` header, e.g. `Allow: GET, DELETE` |

Any unexpected error (for example a corrupted `history.json`) is logged on the server and answered with a generic 500 message — no stack trace in the response.

### Fields and validation (same limits on the client and the server)

| Field | Rule |
|---|---|
| `hourlyRate` | required, number with ≤ 2 decimals, 100 – 100 000 |
| `startTime`, `endTime` | required, `HH:MM` 00:00–23:59; end − start ≥ 60 min |
| `memberType` | `guest` \| `member` \| `resident` |
| `projector` | `yes` \| `no` |

All errors are returned at once, one message per field.

### Examples

```bash
curl "http://localhost:3000/api/calculate?hourlyRate=2000&startTime=10:00&endTime=12:00&memberType=member&projector=yes"
curl -i "http://localhost:3000/api/calculate?hourlyRate=&startTime=10:00&endTime=10:30&memberType=vip"
curl -i -X POST -d "hourlyRate=50&startTime=10:00&endTime=10:30&memberType=member&projector=yes" http://localhost:3000/calculate
curl "http://localhost:3000/api/history?limit=5"
curl -i -X DELETE http://localhost:3000/api/history
```

```json
{
  "input": { "hourlyRate": 2000, "startTime": "10:00", "endTime": "12:00", "memberType": "member", "projector": true },
  "result": {
    "hours": 2, "peakHours": 2, "offPeakHours": 0,
    "baseCost": 4000, "peakSurcharge": 800, "subtotal": 4800,
    "discountPercent": 20, "memberDiscount": 960, "equipmentFee": 1000,
    "total": 4840, "currency": "KZT",
    "category": "peak", "categoryLabel": "Peak: the whole booking is in peak time"
  },
  "calculatedAt": "2026-12-14T10:15:00.000Z"
}
```

A Postman collection with every request is in [`postman/A1-coworking.postman_collection.json`](postman/A1-coworking.postman_collection.json).

## Project structure

```
server.js              creates the server, route table, 404/405/413/500, request logging
lib/calculator.js      pure function: input object -> result object (no I/O)
lib/validate.js        validation of the raw input -> { ok, values, errors }
lib/storage.js         data/history.json with fs/promises and a promise queue
lib/http-utils.js      sendHtml, sendJson, sendCsv, readBody (10 KB limit), parseQuery, parseForm, escapeHtml
lib/views.js           HTML pages (result, about, 404, 405, errors) and the form template filling
lib/profile.js         name, student ID, variant (personal element)
public/index.html      form page (template)
public/style.css       styles, responsive from 360 px
tests/                 calculator, validation and HTTP integration tests (node:test)
data/history.json      created by the server if it does not exist (not committed)
```

Every request is logged when the response finishes:

```
2026-12-14T16:35:52.517Z GET /api/calculate?hourlyRate=2500&... 200 4.2ms
```

## Screenshots

| Form | Result |
|---|---|
| ![Form](docs/screenshots/01-form.png) | ![Result](docs/screenshots/02-result.png) |

| 400 — validation errors, values kept | `GET /api/calculate` (JSON) |
|---|---|
| ![400 page](docs/screenshots/03-validation-400.png) | ![API](docs/screenshots/04-api-calculate.png) |

Postman request for `/api/calculate` (import the collection from `postman/`, run the first request and save the screenshot as `docs/screenshots/06-postman.png`):

![Postman](docs/screenshots/06-postman.png)

## Decisions

- The calculator is a pure function that receives already-validated numbers and strings, so it is tested without a server and can be reused unchanged in A2 (Express). It still throws on impossible input as a second line of defence.
- Times are compared as minutes since midnight, and peak hours are the overlap of the booking with the 09:00–18:00 window, so half-hour bookings (08:30–10:30) are priced exactly; only the final values are rounded to 2 decimals.
- The member discount is applied to the subtotal including the peak surcharge, while the projector is a flat equipment fee and is not discounted; bookings must start and end on the same day (no overnight bookings in A1).
- All history reads and writes go through one promise queue and the file is written to a temp file and renamed, so concurrent requests cannot lose records and a crash cannot leave half a JSON file.
- Routing is a `Map` of `"METHOD /path"` → handler; 404, 405 (with `Allow`), 413 and 500 are decided in one place, and the result page dates are shown in the Asia/Almaty time zone with `Intl`.
