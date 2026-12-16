// Run with: node tests/status.test.js
const assert = require('assert');
const { CLOSED_DATES, malaysiaNow, clinicStatus, clinicNow, slotPassed } = require('../assets/js/status.js');

const cases = [
  [8, 59, 'closed'],
  [9, 0, 'open'],
  [13, 59, 'open'],
  [14, 0, 'break'],
  [14, 59, 'break'],
  [15, 0, 'open'],
  [21, 59, 'open'],
  [22, 0, 'closed'],
];

for (const [h, m, expected] of cases) {
  assert.strictEqual(clinicStatus(h, m), expected, `${h}:${String(m).padStart(2, '0')}`);
  console.log(`ok  ${h}:${String(m).padStart(2, '0')} -> ${expected}`);
}
console.log(`All ${cases.length} status tests passed.`);

// What visitors read, and the light on the 3D shopfront, with 1 and 2 January closed.
const closed = ['2030-01-01', '2030-01-02'];
const ER = ' | Emergency? Call 999', ERMS = ' | Kecemasan? Hubungi 999';
const shown = [
  ['2029-12-30T06:59', 'closed', 'closed-night', 'Closed | opens 9 AM' + ER, 'Tutup | buka pukul 9 pagi' + ERMS],
  ['2029-12-30T07:00', 'closed', 'closed-day', 'Closed | opens 9 AM' + ER, 'Tutup | buka pukul 9 pagi' + ERMS],
  ['2029-12-30T13:59', 'open', 'open-day', 'Open now | break 2–\u20603\u00a0PM', 'Buka sekarang | rehat 2–\u20603\u00a0petang'],
  ['2029-12-30T14:00', 'break', 'break', 'On break | back at 3 PM', 'Waktu rehat | buka semula pukul 3 petang'],
  ['2029-12-30T15:00', 'open', 'open-day', 'Open now | until 10 PM', 'Buka sekarang | hingga 10 malam'],
  ['2029-12-30T19:00', 'open', 'open-night', 'Open now | until 10 PM', 'Buka sekarang | hingga 10 malam'],
  ['2029-12-30T21:44', 'open', 'open-night', 'Open now | until 10 PM', 'Buka sekarang | hingga 10 malam'],
  ['2029-12-30T21:45', 'open', 'open-night', 'Closing at 10 PM | calls resume 9 AM', 'Tutup pukul 10 malam | panggilan disambung 9 pagi'],
  ['2029-12-30T22:00', 'closed', 'closed-night', 'Closed | opens 9 AM' + ER, 'Tutup | buka pukul 9 pagi' + ERMS],
  // The evening before a closed date must not promise 9 AM (this one also crosses a year end).
  ['2029-12-31T21:45', 'open', 'open-night', 'Closing at 10 PM', 'Tutup pukul 10 malam'],
  ['2029-12-31T22:00', 'closed', 'closed-night', 'Closed' + ER, 'Tutup' + ERMS],
  ['2030-01-01T10:00', 'closed', 'closed-day', 'Closed today' + ER, 'Tutup hari ini' + ERMS],
  ['2030-01-01T20:00', 'closed', 'closed-night', 'Closed today' + ER, 'Tutup hari ini' + ERMS],
  ['2030-01-03T10:00', 'open', 'open-day', 'Open now | break 2–\u20603\u00a0PM', 'Buka sekarang | rehat 2–\u20603\u00a0petang'],
];
for (const [now, state, light, en, ms] of shown) {
  const s = clinicNow(now, closed);
  const text = s.text.map((t) => t.join(' | ').replace(/<[^>]+>/g, ''));
  assert.deepStrictEqual([s.state, s.light, ...text], [state, light, en, ms], now);
  console.log(`ok  ${now} -> ${light}: ${text[0]}`);
}

// The clinic's own list: real dates, and other public holidays stay open.
for (const date of CLOSED_DATES) {
  assert.strictEqual(new Date(date).toISOString().slice(0, 10), date);
  assert.strictEqual(clinicNow(date + 'T10:00').text[0][0], 'Closed today');
}
assert.strictEqual(clinicNow('2026-12-25T10:00').state, 'open');

// Booking times that have already passed today.
const now = '2026-12-15T13:24';
assert.strictEqual(slotPassed('2026-12-15', '13:00', now), true);
assert.strictEqual(slotPassed('2026-12-15', '13:30', now), false);
assert.strictEqual(slotPassed('2026-12-16', '09:00', now), false);
assert.strictEqual(slotPassed('', '09:00', now), false);
assert.match(malaysiaNow(), /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
assert.ok(malaysiaNow(1) > malaysiaNow());
console.log('All status, closed-date and past-time tests passed.');
