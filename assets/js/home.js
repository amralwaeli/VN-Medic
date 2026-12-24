/* Home page: each doctor's next free times on the front desk.
   The slot rules are in status.js and the request is in booking.js, both shared with the appointment form. */
(function () {
  'use strict';

  /* ---------- Next free times ---------- */
  var desk = document.querySelector('[data-next-times]'), B = window.VNBooking, bi = window.VNMedic.bi;
  var DAYS = 7;
  var taken = null; // null until the booking system has answered

  function dayName(date, now) {
    if (date === now.slice(0, 10)) return bi('Today', 'Hari ini');
    if (date === malaysiaNow(1).slice(0, 10)) return bi('Tomorrow', 'Esok');
    return bi.apply(null, ['en-GB', 'ms-MY'].map(function (l) {
      return new Intl.DateTimeFormat(l, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date));
    }));
  }

  function draw() {
    if (!taken) return;
    var now = malaysiaNow(), cols = desk.clientWidth < 340 ? 3 : desk.clientWidth < 560 ? 4 : 6;
    desk.style.setProperty('--cols', cols);
    desk.querySelectorAll('[data-doctor]').forEach(function (row) {
      var doctor = row.getAttribute('data-doctor'), n = 0;
      var html = nextFree(doctor, taken, now, DAYS, cols).map(function (day) {
        return '<div class="day" style="--n:' + day.slots.length + '"><p>' + dayName(day.date, now) + '</p><ul role="list">' +
          day.slots.map(function (s) {
            var label = slotLabel(s);
            return '<li style="--i:' + n++ + '"><a class="slot num" href="appointment.html?doctor=' + doctor + '&amp;date=' + day.date + '&amp;time=' + s + '">' +
              bi(twoLines(label[0]), twoLines(label[1])) + '</a></li>';
          }).join('') + '</ul></div>';
      }).join('') || '<p class="days-none">' + bi('No free times in the next 7 days. Please call 07-470 2230.', 'Tiada masa kosong dalam 7 hari ini. Sila telefon 07-470 2230.') + '</p>';
      var box = row.querySelector('.days');
      if (box.drawn !== html) { box.drawn = html; box.innerHTML = html; } // only on a real change, so keyboard focus survives the timer
    });
    desk.setAttribute('data-state', 'on');
    desk.removeAttribute('aria-busy');
  }

  function load() {
    // No answer in 6 seconds: offer the Book button, phone and WhatsApp. A late answer still brings the times.
    var slow = setTimeout(function () { if (!taken) off(); }, 6000);
    B.takenSlots(malaysiaNow().slice(0, 10), malaysiaNow(DAYS - 1).slice(0, 10)).then(function (gone) { taken = gone; draw(); }, function () { taken = null; off(); })
      .then(function () { clearTimeout(slow); });
  }
  function off() { desk.setAttribute('data-state', 'off'); desk.removeAttribute('aria-busy'); }

  if (B.on) {
    load();
    setInterval(draw, 60000);
    window.addEventListener('resize', draw);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  } else off();
})();
