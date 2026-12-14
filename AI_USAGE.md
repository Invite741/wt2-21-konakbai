# AI usage

## Tools

- **Claude Code** (Anthropic, model Claude Opus 5.5), used as an assistant inside the desktop app.

## What the AI was used for

- Generating the first version of the project structure required by R2: `server.js`, `lib/calculator.js`, `lib/validate.js`, `lib/storage.js`, `lib/http-utils.js`, `lib/views.js`, `public/index.html`, `public/style.css`.
- Writing the unit tests (`tests/calculator.test.js`, `tests/validate.test.js`) and the HTTP integration tests (`tests/server.test.js`).
- Drafting this README, the Postman collection and taking the screenshots with a headless browser.

## What I checked and changed myself

<!-- Fill this in honestly before submitting: what you reviewed, rewrote, or decided yourself. -->

- I checked the expected values of the tests by hand with the formula from the variant card.
- I read every module so I can explain the request flow at the defense (form → `readBody` → `parseForm` → `validateBookingInput` → 400 page / calculator → storage → result page).
- …
