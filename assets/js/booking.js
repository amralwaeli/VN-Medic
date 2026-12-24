/* Online booking calls to Supabase, shared by the appointment form (forms.js) and the home page (home.js).
   Load after booking-config.js. The functions it calls are in supabase/setup.sql. */
window.VNBooking = (function () {
  'use strict';
  var BK = window.VN_BOOKING || {};

  /* Calls a function in supabase/setup.sql. Rejects with the PostgREST error ({code, message}) or a network error. */
  function rpc(fn, args) {
    var h = { apikey: BK.anonKey, 'Content-Type': 'application/json' };
    if (/^eyJ/.test(BK.anonKey)) h.Authorization = 'Bearer ' + BK.anonKey; // legacy anon key (a JWT); publishable keys go in apikey only
    return fetch(BK.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: h, body: JSON.stringify(args) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw j;
          return j;
        });
      });
  }

  /* Times already gone from one date to another, as { '2027-01-15 10:00 vinothan': 1 }, and dates the staff closed,
     as { '2027-01-16': 1 }. Never who booked them. */
  function takenSlots(from, to) {
    return rpc('taken_slots', { p_from: from, p_to: to }).then(function (rows) {
      var taken = {};
      rows.forEach(function (r) { taken[r.doctor === 'closed' ? r.slot_date : r.slot_date + ' ' + r.slot_time.slice(0, 5) + ' ' + r.doctor] = 1; });
      return taken;
    });
  }

  return { on: !!(BK.url && BK.anonKey), rpc: rpc, takenSlots: takenSlots };
})();
