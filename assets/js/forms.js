/* Klinik VN Medic - appointment and partner forms. Messages go out via WhatsApp or email.
   When assets/js/booking-config.js is filled in, the appointment form also books the slot on Supabase first. */
(function () {
  'use strict';

  var V = window.VNMedic;
  if (!V) return;

  var BK = window.VN_BOOKING || {};
  var booking = !!(BK.url && BK.anonKey);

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

  var MSG = {
    required: ['Please fill in this field.', 'Sila isi ruangan ini.'],
    choose: ['Please choose an option.', 'Sila buat pilihan.'],
    services: ['Please choose at least one service.', 'Sila pilih sekurang-kurangnya satu perkhidmatan.'],
    email: ['Please enter a valid email address, e.g. name@company.com.', 'Sila masukkan alamat e-mel yang sah, cth. nama@syarikat.com.'],
    tel: ['Please enter a valid phone number, e.g. 012-345 6789 or +65 9123 4567.', 'Sila masukkan nombor telefon yang sah, cth. 012-345 6789 atau +65 9123 4567.'],
    date: ['No times are left on that date. Please choose a later date.', 'Tiada masa lagi pada tarikh itu. Sila pilih tarikh yang lebih lewat.'],
    closed: ['The clinic is closed on that date. Please choose another date.', 'Klinik tutup pada tarikh itu. Sila pilih tarikh lain.'],
    late: ['Please choose a date within the next 60 days. For a later date, call 07-470 2230.', 'Sila pilih tarikh dalam tempoh 60 hari akan datang. Untuk tarikh yang lebih lewat, telefon 07-470 2230.'],
    consent: ['Please tick to agree, or call 07-470 2230.', 'Sila tandakan untuk bersetuju, atau telefon 07-470 2230.'],
    // Answers from book_slot (supabase/setup.sql)
    taken: ['Sorry, that time has just been booked. Please choose another time.', 'Maaf, masa itu baru sahaja ditempah. Sila pilih masa lain.'],
    past: ['That time has passed. Please choose a later time.', 'Masa itu sudah berlalu. Sila pilih masa yang lebih lewat.'],
    name: ['Please enter the full name (2 to 80 characters).', 'Sila masukkan nama penuh (2 hingga 80 aksara).'],
    tooMany: ['This phone number already has 2 upcoming bookings. To change one, call or WhatsApp 07-470 2230.', 'Nombor telefon ini sudah ada 2 janji temu akan datang. Untuk menukarnya, telefon atau WhatsApp 07-470 2230.'],
    offline: ['We could not reach the booking system, so nothing was booked. Please call or WhatsApp 07-470 2230 to book.', 'Sistem tempahan tidak dapat dihubungi, jadi tiada tempahan dibuat. Sila telefon atau WhatsApp 07-470 2230 untuk membuat janji temu.']
  };
  // Which field shows each book_slot error. Anything else gets MSG.offline under the Send button.
  var BOOK_ERR = {
    taken: ['#appt-time', MSG.taken], past: ['#appt-time', MSG.past], bad_time: ['#appt-time', MSG.choose],
    closed: ['#appt-date', MSG.closed], bad_date: ['#appt-date', MSG.late],
    bad_name: ['#appt-name', MSG.name], bad_phone: ['#appt-phone', MSG.tel], too_many: ['#appt-phone', MSG.tooMany]
  };

  function controlsOf(field) {
    return Array.prototype.slice.call(field.querySelectorAll('input, select, textarea')).filter(function (c) { return !c.disabled; });
  }

  function messageFor(c) {
    var v = c.validity;
    if (v.customError) return MSG.closed;
    if (c.type === 'checkbox') return c.required ? MSG.consent : MSG.services;
    if (v.valueMissing) return (c.tagName === 'SELECT' || c.type === 'radio') ? MSG.choose : MSG.required;
    if (v.typeMismatch) return MSG.email;
    if (v.patternMismatch) return MSG.tel;
    if (v.rangeUnderflow) return MSG.date;
    if (v.rangeOverflow) return MSG.late;
    return MSG.required;
  }

  /* Returns the first invalid control in a .field (or null) and renders its error. */
  function checkField(field) {
    var ctrls = controlsOf(field);
    if (!ctrls.length) return null;
    ctrls.forEach(function (c) {
      if (/^(text|tel|email)$/.test(c.type) || c.tagName === 'TEXTAREA') c.value = c.value.trim();
    });
    var bad = field.hasAttribute('data-min-checked')
      ? (ctrls.some(function (c) { return c.checked; }) ? null : ctrls[0])
      : ctrls.filter(function (c) { return !c.checkValidity(); })[0] || null;
    var err = field.querySelector('.field-error');
    ctrls.forEach(function (c) {
      c.setAttribute('aria-invalid', String(!!bad));
    });
    field.classList.toggle('has-error', !!bad);
    if (err) err.innerHTML = bad ? V.bi.apply(null, messageFor(bad)) : '';
    return bad;
  }

  function validate(form) {
    var first = null;
    form.setAttribute('data-tried', '');
    form.querySelectorAll('.field').forEach(function (f) {
      if (f.hidden) return;
      var bad = checkField(f);
      if (bad && !first) first = bad;
    });
    if (first) first.focus();
    return !first;
  }

  function setup(form) {
    form.noValidate = true;
    // Link every control to its field's error message once.
    form.querySelectorAll('.field').forEach(function (field) {
      var err = field.querySelector('.field-error');
      if (!err) return;
      controlsOf(field).forEach(function (c) {
        var ids = (c.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
        if (ids.indexOf(err.id) === -1) ids.push(err.id);
        c.setAttribute('aria-describedby', ids.join(' '));
        c.setAttribute('aria-invalid', 'false');
      });
    });
    // After the first submit attempt, re-check fields as the user fixes them.
    form.addEventListener('change', function (e) {
      var f = e.target.closest('.field');
      if (f && form.hasAttribute('data-tried')) checkField(f);
    });
  }

  /* Visible text of an element in the current language (and the booking on/off wording that is showing). */
  function textOf(el) {
    if (!el) return '';
    var s = el.querySelector('[lang="' + V.lang() + '"]:not([data-booking="' + (booking ? 'off' : 'on') + '"])');
    return (s || el).textContent.replace(/\s+/g, ' ').trim();
  }

  /* Every filled-in field in the current language: "Label: value" lines, plus the fields marked
     data-head (date, time, name) joined in that order, so the clinic can scan its chat list. */
  function summary(form) {
    var head = [], lines = [];
    form.querySelectorAll('.field').forEach(function (f) {
      if (f.hidden) return;
      var ctrls = controlsOf(f);
      var values = [];
      ctrls.forEach(function (c) {
        if (c.type === 'radio' || c.type === 'checkbox') {
          if (c.checked) values.push(textOf(c.closest('label').querySelector('.choice-label')));
        } else if (c.tagName === 'SELECT') {
          if (c.value) values.push(c.options[c.selectedIndex].textContent.trim());
        } else if (c.type === 'date') {
          if (c.value) values.push(formatDate(c.value));
        } else if (c.value) {
          values.push(c.value);
        }
      });
      if (!values.length) return;
      if (f.hasAttribute('data-head')) head[f.getAttribute('data-head')] = values[0];
      else lines.push(textOf(f.querySelector('legend, label')) + ': ' + values.join(', '));
    });
    return { head: head.filter(Boolean).join(', '), lines: lines };
  }

  function formatDate(iso) {
    var d = new Date(iso + 'T00:00:00Z');
    return new Intl.DateTimeFormat(V.lang() === 'ms' ? 'ms-MY' : 'en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    }).format(d);
  }

  function waLink(text) {
    return V.site.wa + '?text=' + encodeURIComponent(text);
  }

  function showSuccess(box) {
    box.hidden = false;
    box.focus();
  }

  /* ---------- Appointment form ---------- */
  var appt = document.getElementById('appointment-form');
  if (appt) {
    setup(appt);

    // 30-minute slots from 9:00 AM to 9:30 PM, skipping the 2-3 PM break (SLOTS in status.js).
    var timeSel = appt.querySelector('#appt-time');
    SLOTS.forEach(function (slot) {
      var label = slotLabel(slot);
      var opt = new Option(V.lang() === 'ms' ? label[1] : label[0], slot);
      opt.setAttribute('data-en', label[0]);
      opt.setAttribute('data-ms', label[1]);
      timeSel.add(opt);
    });

    // Times booked online for the chosen date: { '10:00vinothan': 1 }. Empty while booking is off.
    var taken = {}, takenFor = '';
    var doctorOf = function () { return appt.querySelector('input[name="doctor"]:checked').value; };
    var isTaken = function (slot) {
      var d = doctorOf();
      return d === 'none' ? !!(taken[slot + 'vinothan'] && taken[slot + 'neesshalini']) : !!taken[slot + d];
    };

    // Past times today and times already booked cannot be chosen; closed dates and dates over 60 days ahead are refused.
    var dateInput = appt.querySelector('#appt-date');
    var syncDate = function () {
      var now = malaysiaNow(), today = now.slice(0, 10), chosen = dateInput.value;
      var min = slotPassed(today, '21:30', now) ? malaysiaNow(1).slice(0, 10) : today;
      var max = malaysiaNow(60).slice(0, 10); // book_slot in supabase/setup.sql takes up to today + 60 days
      if (dateInput.min !== min) dateInput.min = min; // rewriting it makes Chrome drop a half-typed date
      if (dateInput.max !== max) dateInput.max = max;
      dateInput.setCustomValidity(CLOSED_DATES.indexOf(chosen) === -1 ? '' : 'closed');
      Array.prototype.forEach.call(timeSel.options, function (o) {
        if (!o.value) return;
        var full = booking && chosen === takenFor && isTaken(o.value);
        o.disabled = full || slotPassed(chosen, o.value, now);
        if (!booking) return;
        var label = slotLabel(o.value);
        o.setAttribute('data-en', label[0] + (full ? ' — taken' : ''));
        o.setAttribute('data-ms', label[1] + (full ? ' — penuh' : ''));
        o.textContent = o.getAttribute('data-' + V.lang());
      });
      if (timeSel.options[timeSel.selectedIndex].disabled) timeSel.value = '';
      var field = dateInput.closest('.field');
      if (dateInput.validity.customError || field.classList.contains('has-error')) checkField(field);
    };
    // Asks Supabase which times are gone on the chosen date. Failing quietly is fine: book_slot checks again.
    var refreshTaken = function () {
      var d = dateInput.value;
      if (!booking || !d) return Promise.resolve();
      if (d !== takenFor) { taken = {}; takenFor = d; }
      return rpc('taken_slots', { p_from: d, p_to: d }).then(function (rows) {
        if (dateInput.value !== d) return; // the date changed while we waited
        taken = {};
        rows.forEach(function (r) { taken[r.slot_time.slice(0, 5) + r.doctor] = 1; });
        syncDate();
      }, function () {});
    };
    dateInput.addEventListener('change', function () { syncDate(); refreshTaken(); });
    syncDate();

    // Questions that belong to some appointment types only, e.g. data-types="vaccination others"
    var typeSel = appt.querySelector('#appt-type');
    var syncType = function () {
      appt.querySelectorAll('[data-types]').forEach(function (f) {
        f.hidden = f.getAttribute('data-types').split(' ').indexOf(typeSel.value) === -1;
        f.querySelectorAll('input').forEach(function (c) { c.disabled = f.hidden; });
      });
    };
    // Pre-select the type from ?type=screeninga (any option value works)
    var params = new URLSearchParams(location.search);
    var preType = (params.get('type') || '').replace(/[^a-z]/g, '');
    if (preType && typeSel.querySelector('option[value="' + preType + '"]')) typeSel.value = preType;
    typeSel.addEventListener('change', syncType);
    syncType();

    // Pre-select the doctor from ?doctor=vinothan|neesshalini and say so above the form
    var doc = params.get('doctor');
    var docInput = doc && appt.querySelector('input[name="doctor"][value="' + doc.replace(/[^a-z]/g, '') + '"]');
    if (docInput) docInput.checked = true;
    var syncDoctor = function () {
      var picked = appt.querySelector('input[name="doctor"]:checked');
      // Dr. Neesshalini sees patients by appointment only, so no walk-in hint for her.
      document.getElementById('appt-walkin').hidden = picked.value === 'neesshalini';
      if (!docInput) return;
      var label = picked.closest('label'), detail = label.querySelector('small');
      var box = document.getElementById('appt-doctor');
      box.hidden = picked.value === 'none';
      box.innerHTML = '<strong>' + V.bi('Booking with ', 'Janji temu dengan ') + label.querySelector('.choice-label').innerHTML + '</strong>' +
        (detail ? ' · ' + detail.innerHTML : '');
    };
    appt.addEventListener('change', function (e) {
      if (e.target.name !== 'doctor') return;
      syncDoctor();
      if (booking) { syncDate(); refreshTaken(); }
    });
    syncDoctor();

    // The slot this form has booked: { key, ref }. Same details again = same booking, so a second press does not book twice.
    var held = null;
    var bookingKey = function () {
      return ['#appt-date', '#appt-time', '#appt-name', '#appt-phone'].map(function (s) { return appt.querySelector(s).value.trim(); })
        .concat(doctorOf()).join('|');
    };

    var message = function () {
      var s = summary(appt);
      var intro = V.lang() === 'ms'
        ? 'Hai Klinik VN Medic, saya ingin memohon janji temu.'
        : 'Hello Klinik VN Medic, I would like to request an appointment.';
      var ref = held && held.key === bookingKey() ? ['', (V.lang() === 'ms' ? 'Rujukan tempahan: ' : 'Booking reference: ') + held.ref] : [];
      return [s.head, intro, ''].concat(s.lines, ref).join('\n').trim();
    };

    // "Your message": the same text WhatsApp will receive, updated while the patient fills in the form.
    var slip = document.getElementById('appt-slip');
    var syncSlip = function () { var m = message(); slip.textContent = m; document.getElementById('appt-wa-link').href = waLink(m); };
    appt.addEventListener('input', syncSlip);
    appt.addEventListener('change', syncSlip);
    document.addEventListener('langchange', syncSlip);
    syncSlip();
    // After Back the browser refills the fields without firing events.
    window.addEventListener('pageshow', function () { syncDate(); syncType(); syncDoctor(); syncSlip(); refreshTaken(); });
    // Beside the form on wide screens, just above the Send button on phones.
    var slipBox = slip.closest('.slip'), wide = window.matchMedia('(min-width: 960px)');
    var placeSlip = function () {
      if (wide.matches) document.querySelector('.form-aside').appendChild(slipBox);
      else appt.querySelector('.form-actions').before(slipBox);
    };
    wide.onchange = placeSlip; // addEventListener is missing here on iOS 13 and older
    placeSlip();

    var send = function () {
      var url = waLink(message());
      window.open(url, '_blank', 'noopener');
      showSuccess(document.getElementById('appt-success'));
    };

    var bookErr = document.getElementById('appt-book-error');
    var busy = false; // a booking request is on its way
    // Shows a book_slot answer on its field, like the form's own checks do.
    var showBookError = function (err) {
      var hit = BOOK_ERR[err && err.code === 'P0001' && err.message];
      if (!hit) { bookErr.innerHTML = V.bi.apply(null, MSG.offline); return; }
      var ctrl = appt.querySelector(hit[0]), field = ctrl.closest('.field');
      field.classList.add('has-error');
      ctrl.setAttribute('aria-invalid', 'true');
      field.querySelector('.field-error').innerHTML = V.bi.apply(null, hit[1]);
      ctrl.focus();
    };

    appt.addEventListener('submit', function (e) {
      e.preventDefault();
      syncDate();
      var ok = validate(appt);
      syncSlip();
      if (!ok) return;
      if (!booking) return send();
      // Book the slot first; WhatsApp opens only once it is held.
      var key = bookingKey();
      if (held && held.key === key) return send();
      if (busy) return;
      busy = true;
      bookErr.innerHTML = '';
      rpc('book_slot', {
        p_date: dateInput.value, p_time: timeSel.value, p_doctor: doctorOf() === 'none' ? 'any' : doctorOf(),
        p_name: appt.querySelector('#appt-name').value, p_phone: appt.querySelector('#appt-phone').value
      }).then(function (r) {
        held = { key: key, ref: r.ref };
        var refBox = document.getElementById('appt-ref');
        refBox.querySelector('strong').textContent = r.ref;
        refBox.hidden = false;
        syncSlip();
        send();
      }, function (err) {
        showBookError(err);
        if (err && err.message === 'taken') refreshTaken();
      }).then(function () { busy = false; });
    });
  }

  /* ---------- Partner With Us form ---------- */
  var partner = document.getElementById('partner-form');
  if (partner) {
    setup(partner);

    var build = function () {
      var company = partner.querySelector('#p-company').value.trim();
      var intro = V.lang() === 'ms'
        ? 'Hai Klinik VN Medic, kami ingin bertanya tentang kerjasama dengan klinik anda.'
        : 'Hello Klinik VN Medic, we would like to enquire about a partnership with your clinic.';
      return {
        subject: (V.lang() === 'ms' ? 'Pertanyaan kerjasama – ' : 'Partnership enquiry – ') + company,
        body: [intro, ''].concat(summary(partner).lines).join('\n')
      };
    };

    var finish = function (msg) {
      var mail = 'mailto:' + V.site.email + '?subject=' + encodeURIComponent(msg.subject) +
        '&body=' + encodeURIComponent(msg.body.replace(/\n/g, '\r\n'));
      var wa = waLink(msg.subject + '\n\n' + msg.body);
      document.getElementById('p-mail-link').href = mail;
      document.getElementById('p-wa-link').href = wa;
      return { mail: mail, wa: wa };
    };

    partner.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(partner)) return;
      var links = finish(build());
      document.getElementById('p-mail-hint').hidden = false;
      showSuccess(document.getElementById('partner-success'));
      window.location.href = links.mail;
    });

    document.getElementById('p-send-wa').addEventListener('click', function () {
      if (!validate(partner)) return;
      var links = finish(build());
      window.open(links.wa, '_blank', 'noopener');
      document.getElementById('p-mail-hint').hidden = true; // no email was opened, so no "email didn't open" hint
      showSuccess(document.getElementById('partner-success'));
    });
  }
})();
