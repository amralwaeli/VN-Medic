/* Clinic hours logic. Pure functions, so tests/status.test.js can run them in Node.
   Hours: 9:00 AM - 10:00 PM daily, break 2:00 PM - 3:00 PM. Times are Malaysia time. */

/* FOR THE CLINIC: the days you are closed. UPDATE THIS LIST EVERY YEAR (year-month-day).
   Deepavali 2027 is 28 October in the Prime Minister's Department calendar, which marks the date as subject to change:
   https://www.kabinet.gov.my/storage/2026/08/HKA_2027.pdf */
var CLOSED_DATES = ['2027-10-28', '2027-10-29'];

/* Malaysia is UTC+8 all year. Returns 'YYYY-MM-DDTHH:MM', so dates and times compare as plain text. */
function malaysiaNow(addDays) {
  return new Date(Date.now() + (8 + 24 * (addDays || 0)) * 3600000).toISOString().slice(0, 16);
}

function clinicStatus(hour, minute) {
  var t = hour * 60 + minute;
  if (t < 9 * 60 || t >= 22 * 60) return 'closed';
  if (t >= 14 * 60 && t < 15 * 60) return 'break';
  return 'open';
}

/* [EN, BM], each as [main, details...] */
var STATUS_TEXT = {
  morning: [['Open now', 'break 2–\u20603\u00a0PM'], ['Buka sekarang', 'rehat 2–\u20603\u00a0petang']],
  open: [['Open now', 'until 10 PM'], ['Buka sekarang', 'hingga 10 malam']],
  closing: [['Closing at 10 PM', 'calls resume 9 AM'], ['Tutup pukul 10 malam', 'panggilan disambung 9 pagi']],
  'break': [['On break', 'back at 3 PM'], ['Waktu rehat', 'buka semula pukul 3 petang']],
  closed: [['Closed', 'opens 9 AM'], ['Tutup', 'buka pukul 9 pagi']],
  today: [['Closed today'], ['Tutup hari ini']]
};
var EMERGENCY = ['Emergency? <a href="tel:999">Call 999</a>', 'Kecemasan? <a href="tel:999">Hubungi 999</a>'];

/* What the site shows at a given moment: state (coloured dot), light (3D shopfront) and text. */
function clinicNow(now, closedDates) {
  closedDates = closedDates || CLOSED_DATES;
  var date = now.slice(0, 10);
  var hour = Number(now.slice(11, 13)), minute = Number(now.slice(14, 16));
  var closedToday = closedDates.indexOf(date) !== -1;
  var state = closedToday ? 'closed' : clinicStatus(hour, minute);
  var lastCall = hour * 60 + minute >= 21 * 60 + 45; // the phone stops at 9:45 PM
  var tomorrow = new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
  var closedTomorrow = closedDates.indexOf(tomorrow) !== -1;

  var key = closedToday ? 'today' : state;
  if (state === 'open') key = hour < 14 ? 'morning' : lastCall ? 'closing' : 'open';
  var text = STATUS_TEXT[key].map(function (t, i) {
    if (lastCall && closedTomorrow) t = t.slice(0, 1); // do not promise "9 AM"
    return state === 'closed' ? t.concat(EMERGENCY[i]) : t;
  });

  var light = state === 'break' ? 'break' : state + (hour >= 7 && hour < 19 ? '-day' : '-night');

  return { state: state, light: light, text: text };
}

/* True when a start time ('09:30') on a date ('2027-01-15') has already passed today. */
function slotPassed(date, slot, now) {
  return date === now.slice(0, 10) && slot <= now.slice(11);
}

/* Appointment start times: every 30 minutes from 9:00 AM to 9:30 PM, skipping the 2-3 PM break.
   supabase/setup.sql checks the same rule. */
var SLOTS = (function (list) {
  for (var t = 9 * 60; t <= 21 * 60 + 30; t += 30) {
    if (t < 14 * 60 || t >= 15 * 60) list.push((t < 600 ? '0' : '') + Math.floor(t / 60) + ':' + (t % 60 ? '30' : '00'));
  }
  return list;
})([]);

/* One doctor's next free start times, soonest first, by date: [{ date, slots: ['15:30', '16:00'] }, ...].
   taken: { '2027-01-15 10:00 vinothan': 1, '2027-01-16': 1 (closed) } (booking.js). Looks `days` ahead, today included, and stops at `count` times. */
function nextFree(doctor, taken, now, days, count, closedDates) {
  closedDates = closedDates || CLOSED_DATES;
  var out = [];
  for (var d = 0; d < days && count > 0; d++) {
    var date = new Date(Date.parse(now.slice(0, 10)) + d * 86400000).toISOString().slice(0, 10);
    if (closedDates.indexOf(date) !== -1 || taken[date]) continue;
    var slots = SLOTS.filter(function (s) { return !slotPassed(date, s, now) && !taken[date + ' ' + s + ' ' + doctor]; }).slice(0, count);
    count -= slots.length;
    if (slots.length) out.push({ date: date, slots: slots });
  }
  return out;
}

/* '13:30' -> ['1:30 PM', '1.30 tengah hari'] */
function slotLabel(slot) {
  var h = Number(slot.slice(0, 2)), mm = slot.slice(3), h12 = h % 12 || 12;
  return [h12 + ':' + mm + (h < 12 ? ' AM' : ' PM'),
    h12 + '.' + mm + (h < 12 ? ' pagi' : h < 14 ? ' tengah hari' : h < 19 ? ' petang' : ' malam')];
}

/* '3.30 petang' -> the time large, the part of the day under it (the .slot buttons on the home page and the appointment form) */
function twoLines(label) {
  var i = label.indexOf(' ');
  return '<b>' + label.slice(0, i) + '</b> <small>' + label.slice(i + 1) + '</small>';
}

if (typeof module !== 'undefined') {
  module.exports = { CLOSED_DATES: CLOSED_DATES, malaysiaNow: malaysiaNow, clinicStatus: clinicStatus, clinicNow: clinicNow, slotPassed: slotPassed, SLOTS: SLOTS, slotLabel: slotLabel, nextFree: nextFree };
}
