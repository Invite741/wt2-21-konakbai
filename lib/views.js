// HTML rendering. Every value that came from the user is passed through escapeHtml.
import { escapeHtml } from './http-utils.js';
import { profile } from './profile.js';

const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const almatyTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Almaty',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const formatKzt = (value) => `${money.format(value)} KZT`;
export const formatAlmaty = (iso) => `${almatyTime.format(new Date(iso))} (Almaty)`;

const MEMBER_LABELS = { guest: 'Guest', member: 'Member (−20 %)', resident: 'Resident (−40 %)' };
const BADGE_ICONS = { 'off-peak': '●', mixed: '◐', peak: '▲' };
const BADGE_SHORT = { 'off-peak': 'Off-peak', mixed: 'Mixed', peak: 'Peak' };

export function footer() {
  return `<footer class="site-footer">
    © ${new Date().getFullYear()} ${escapeHtml(profile.fullName)} · Student ID ${escapeHtml(profile.studentId)}
    · WT2 A1 · Variant ${profile.variant}: ${escapeHtml(profile.domain)}
  </footer>`;
}

function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Coworking</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/">Coworking &amp; Meeting Rooms</a>
    <nav>
      <a href="/">Calculator</a>
      <a href="/api/history">History (JSON)</a>
      <a href="/about">About</a>
    </nav>
  </header>
  <main class="container">
${content}
  </main>
  ${footer()}
</body>
</html>`;
}

export function badge(category) {
  return `<span class="badge badge-${escapeHtml(category)}"><span aria-hidden="true">${BADGE_ICONS[category] ?? ''}</span>${escapeHtml(BADGE_SHORT[category] ?? category)}</span>`;
}

/**
 * Fills public/index.html: keeps the entered values and shows the errors next to each field.
 * Tokens: {{field}}, {{error:field}}, {{invalid:field}}, {{selected:field:value}}, {{errorSummary}}, {{footer}}
 */
export function renderForm(template, { values = {}, errors = {} } = {}) {
  const errorList = Object.values(errors);
  return template.replace(/\{\{([\w-]+)(?::([\w-]+))?(?::([\w-]*))?\}\}/g, (_, name, field, option) => {
    switch (name) {
      case 'footer':
        return footer();
      case 'errorSummary':
        return errorList.length === 0
          ? ''
          : `<div class="error-summary" role="alert"><strong>Please fix ${errorList.length} error${errorList.length > 1 ? 's' : ''}:</strong><ul>${errorList.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul></div>`;
      case 'error':
        return errors[field] ? `<span class="field-error" id="${field}-error">${escapeHtml(errors[field])}</span>` : '';
      case 'invalid':
        return errors[field] ? 'invalid' : '';
      case 'selected':
        return (values[field] ?? '') === option ? 'selected' : '';
      default:
        return escapeHtml(values[name] ?? '');
    }
  });
}

export function recentTable(records) {
  if (records.length === 0) return '<p class="muted">No calculations yet.</p>';
  const rows = records
    .map(({ input, result, createdAt }) => `<tr>
        <td>${escapeHtml(formatAlmaty(createdAt))}</td>
        <td>${escapeHtml(input.startTime)}–${escapeHtml(input.endTime)}</td>
        <td>${escapeHtml(MEMBER_LABELS[input.memberType] ?? input.memberType)}</td>
        <td class="num">${escapeHtml(formatKzt(result.total))}</td>
        <td>${badge(result.category)}</td>
      </tr>`)
    .join('');
  return `<div class="table-scroll"><table>
      <thead><tr><th>Calculated</th><th>Time</th><th>Member</th><th class="num">Total</th><th>Category</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

export function renderResult({ record, recent }) {
  const { input, result } = record;
  const content = `
    <h1>Booking cost</h1>
    <section class="card">
      <div class="total-box">
        <div>
          <div class="muted">Total to pay</div>
          <div class="total-amount">${escapeHtml(formatKzt(result.total))}</div>
        </div>
        <div>
          ${badge(result.category)}
          <div class="muted">${escapeHtml(result.categoryLabel)}</div>
        </div>
      </div>

      <h2>Your booking</h2>
      <table>
        <tr><th>Hourly rate</th><td class="num">${escapeHtml(formatKzt(input.hourlyRate))}</td></tr>
        <tr><th>Time</th><td class="num">${escapeHtml(input.startTime)} – ${escapeHtml(input.endTime)}</td></tr>
        <tr><th>Member type</th><td class="num">${escapeHtml(MEMBER_LABELS[input.memberType] ?? input.memberType)}</td></tr>
        <tr><th>Projector</th><td class="num">${input.projector ? 'Yes' : 'No'}</td></tr>
      </table>

      <h2>Cost breakdown</h2>
      <table>
        <tr><th>Hours</th><td class="num">${result.hours} h</td></tr>
        <tr><th>Peak hours (09:00–18:00)</th><td class="num">${result.peakHours} h</td></tr>
        <tr><th>Off-peak hours</th><td class="num">${result.offPeakHours} h</td></tr>
        <tr><th>Base cost (rate × hours)</th><td class="num">${escapeHtml(formatKzt(result.baseCost))}</td></tr>
        <tr><th>Peak surcharge (+20 % on peak hours)</th><td class="num">+ ${escapeHtml(formatKzt(result.peakSurcharge))}</td></tr>
        <tr><th>Subtotal</th><td class="num">${escapeHtml(formatKzt(result.subtotal))}</td></tr>
        <tr><th>Member discount (${result.discountPercent} %)</th><td class="num">− ${escapeHtml(formatKzt(result.memberDiscount))}</td></tr>
        <tr><th>Equipment (projector)</th><td class="num">+ ${escapeHtml(formatKzt(result.equipmentFee))}</td></tr>
        <tr class="total"><td>Total</td><td class="num">${escapeHtml(formatKzt(result.total))}</td></tr>
      </table>
      <p class="muted">Calculated ${escapeHtml(formatAlmaty(record.createdAt))} · id ${escapeHtml(record.id)}</p>
    </section>

    <div class="actions">
      <a class="button" href="/">Calculate again</a>
      <a class="button secondary" href="#recent">Last 10 calculations</a>
      <a class="button secondary" href="/api/history?limit=10">History as JSON</a>
    </div>

    <section id="recent">
      <h2>Last 10 calculations</h2>
      ${recentTable(recent)}
    </section>`;
  return layout('Booking cost', content);
}

export function renderAbout() {
  return layout('About', `
    <h1>About this project</h1>
    <section class="card">
      <table>
        <tr><th>Full name</th><td>${escapeHtml(profile.fullName)}</td></tr>
        <tr><th>Student ID</th><td>${escapeHtml(profile.studentId)}</td></tr>
        <tr><th>Group</th><td>${escapeHtml(profile.group)}</td></tr>
        <tr><th>Variant</th><td>${profile.variant}</td></tr>
        <tr><th>Domain</th><td>${escapeHtml(profile.domain)}</td></tr>
        <tr><th>Assignment</th><td>A1 · Server-Side Programming Fundamentals with Node.js (no Express)</td></tr>
      </table>
      <p>The calculator returns the cost of a meeting-room booking: hours, peak hours (09:00–18:00, ×1.2),
      member discount (member −20 %, resident −40 %), projector fee (+1 000 KZT) and the total.</p>
    </section>`);
}

export function renderNotFound(pathname) {
  return layout('Not found', `
    <h1>404 · Page not found</h1>
    <p>There is no page at <code>${escapeHtml(pathname)}</code>.</p>
    <p><a class="button" href="/">Go to the calculator</a></p>`);
}

export function renderMethodNotAllowed(method, pathname, allowed) {
  return layout('Method not allowed', `
    <h1>405 · Method not allowed</h1>
    <p><code>${escapeHtml(method)}</code> is not supported for <code>${escapeHtml(pathname)}</code>.
    Allowed: <code>${escapeHtml(allowed.join(', '))}</code>.</p>
    <p><a class="button" href="/">Go to the calculator</a></p>`);
}

export function renderError(status, message) {
  return layout('Error', `
    <h1>${status} · ${escapeHtml(message)}</h1>
    <p><a class="button" href="/">Go to the calculator</a></p>`);
}
