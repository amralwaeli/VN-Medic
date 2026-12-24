/* Klinik VN Medic - appointment and partner forms.
   The appointment form books the time on Supabase through booking.js (book_slot in supabase/setup.sql), which also emails the clinic a short notice.
   The partner form goes out via the visitor's own email app or WhatsApp. */
(function () {
  'use strict';

  var V = window.VNMedic;
  if (!V) return;

  var B = window.VNBooking || {}; // booking.js; not loaded with the partner form
  var booking = !!B.on, rpc = B.rpc;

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
    detail: ['Please write a few words (up to 200 characters).', 'Sila tulis beberapa perkataan (sehingga 200 aksara).'],
    busy: ['Online booking is busy right now, so nothing was booked. Please call 07-470 2230 to book.', 'Tempahan dalam talian sedang sibuk, jadi tiada tempahan dibuat. Sila telefon 07-470 2230 untuk membuat janji temu.'],
    tooMany: ['This phone number already has 2 upcoming bookings. To change one, call 07-470 2230.', 'Nombor telefon ini sudah ada 2 janji temu akan datang. Untuk menukarnya, telefon 07-470 2230.'],
    offline: ['We could not reach the booking system, so nothing was booked. Please call 07-470 2230 to book.', 'Sistem tempahan tidak dapat dihubungi, jadi tiada tempahan dibuat. Sila telefon 07-470 2230 untuk membuat janji temu.']
  };
  // Which field shows each book_slot error (null: under the Book button). Anything else gets MSG.offline there.
  var BOOK_ERR = {
    taken: ['#appt-time', MSG.taken], past: ['#appt-time', MSG.past], bad_time: ['#appt-time', MSG.choose],
    closed: ['#appt-date', MSG.closed], bad_date: ['#appt-date', MSG.late],
    bad_name: ['#appt-name', MSG.name], bad_phone: ['#appt-phone', MSG.tel], too_many: ['#appt-phone', MSG.tooMany],
    no_consent: ['input[name="consent"]', MSG.consent], busy: [null, MSG.busy],
    bad_status: ['input[name="patient-status"]', MSG.choose], bad_type: ['#appt-type', MSG.choose],
    bad_scan: ['input[name="scan"]', MSG.choose], bad_detail: ['#appt-other', MSG.detail], bad_payment: ['#appt-pay', MSG.choose]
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
    if (bad) unfold(field);
    return bad;
  }

  /* A question in a folded part (#appt-when) that needs an answer opens that part. */
  function unfold(field) {
    var part = field.closest('.form-section');
    if (part && part.hidden) { part.hidden = false; document.getElementById('appt-change').hidden = true; }
  }

  /* The times are buttons that set a hidden <select>: focus goes to the first free one. */
  function focusOn(c) {
    (c.hidden && c.parentNode.querySelector('.slot:not(:disabled):not([hidden])') || c).focus();
  }

  /* Shows one of MSG on a control's field, like checkField does. */
  function showFieldError(ctrl, msg) {
    var field = ctrl.closest('.field');
    field.classList.add('has-error');
    ctrl.setAttribute('aria-invalid', 'true');
    field.querySelector('.field-error').innerHTML = V.bi.apply(null, msg);
    unfold(field);
  }

  function validate(form) {
    var first = null;
    form.setAttribute('data-tried', '');
    form.querySelectorAll('.field').forEach(function (f) {
      if (f.hidden) return;
      var bad = checkField(f);
      if (bad && !first) first = bad;
    });
    if (first) focusOn(first);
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
    // After the first submit attempt, or on a field that shows an error, re-check as the user fixes it.
    form.addEventListener('change', function (e) {
      var f = e.target.closest('.field');
      if (f && (form.hasAttribute('data-tried') || f.classList.contains('has-error'))) checkField(f);
    });
  }

  /* Visible text of an element in the current language (and the booking on/off wording that is showing). */
  function textOf(el) {
    if (!el) return '';
    var s = el.querySelector('[lang="' + V.lang() + '"]:not([data-booking="' + (booking ? 'off' : 'on') + '"])');
    return (s || el).textContent.replace(/\s+/g, ' ').trim();
  }

  /* Every filled-in field in the current language, as "Label: value" lines. */
  function summary(form) {
    var lines = [];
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
      lines.push(textOf(f.querySelector('legend, label')) + ': ' + values.join(', '));
    });
    return { lines: lines };
  }

  function formatDate(iso, lang) {
    var d = new Date(iso + 'T00:00:00Z');
    return new Intl.DateTimeFormat((lang || V.lang()) === 'ms' ? 'ms-MY' : 'en-GB', {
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
    // The select holds the value; what people press are the same time buttons as on the home page (#appt-times).
    var times = document.getElementById('appt-times');
    timeSel.hidden = true;
    SLOTS.forEach(function (slot) {
      var label = slotLabel(slot);
      var opt = new Option(V.lang() === 'ms' ? label[1] : label[0], slot);
      opt.setAttribute('data-en', label[0]);
      opt.setAttribute('data-ms', label[1]);
      timeSel.add(opt);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot num';
      b.value = slot;
      b.innerHTML = V.bi(twoLines(label[0]), twoLines(label[1])) + '<span class="sr-only slot-full">' + V.bi(', taken', ', penuh') + '</span>';
      times.appendChild(b);
    });
    times.addEventListener('click', function (e) {
      var b = e.target.closest('.slot');
      if (!b) return;
      timeSel.value = b.value;
      timeSel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    var drawTimes = function () {
      var now = malaysiaNow();
      Array.prototype.forEach.call(times.children, function (b) {
        var o = timeSel.querySelector('option[value="' + b.value + '"]');
        b.disabled = o.disabled;
        b.hidden = slotPassed(dateInput.value, b.value, now); // gone for today: leave only what can still be booked
        b.classList.toggle('is-full', o.disabled);
        b.setAttribute('aria-pressed', String(timeSel.value === b.value));
      });
    };

    // Times booked online, from B.takenSlots. Empty while booking is off.
    var taken = {};
    var doctorOf = function () { return appt.querySelector('input[name="doctor"]:checked').value; };
    var isTaken = function (slot) {
      var d = doctorOf(), at = dateInput.value + ' ' + slot + ' ';
      return d === 'none' ? !!(taken[at + 'vinothan'] && taken[at + 'neesshalini']) : !!taken[at + d];
    };

    // Past times today and times already booked cannot be chosen; closed dates and dates over 60 days ahead are refused.
    var dateInput = appt.querySelector('#appt-date');
    var syncDate = function () {
      var now = malaysiaNow(), today = now.slice(0, 10), chosen = dateInput.value;
      var min = slotPassed(today, '21:30', now) ? malaysiaNow(1).slice(0, 10) : today;
      var max = malaysiaNow(60).slice(0, 10); // book_slot in supabase/setup.sql takes up to today + 60 days
      if (dateInput.min !== min) dateInput.min = min; // rewriting it makes Chrome drop a half-typed date
      if (dateInput.max !== max) dateInput.max = max;
      dateInput.setCustomValidity(CLOSED_DATES.indexOf(chosen) !== -1 || taken[chosen] ? 'closed' : '');
      Array.prototype.forEach.call(timeSel.options, function (o) {
        if (!o.value) return;
        var full = booking && isTaken(o.value);
        o.disabled = full || slotPassed(chosen, o.value, now);
        if (!booking) return;
        var label = slotLabel(o.value);
        o.setAttribute('data-en', label[0] + (full ? ' — taken' : ''));
        o.setAttribute('data-ms', label[1] + (full ? ' — penuh' : ''));
        o.textContent = o.getAttribute('data-' + V.lang());
      });
      if (timeSel.options[timeSel.selectedIndex].disabled) timeSel.value = '';
      drawTimes();
      var field = dateInput.closest('.field');
      if (dateInput.validity.customError || field.classList.contains('has-error')) checkField(field);
    };
    // Asks Supabase which times are gone on the chosen date. Failing quietly is fine: book_slot checks again.
    var refreshTaken = function () {
      var d = dateInput.value;
      if (!booking || !d) return Promise.resolve();
      return B.takenSlots(d, d).then(function (gone) {
        if (dateInput.value !== d) return; // the date changed while we waited
        taken = gone;
        var had = timeSel.value;
        syncDate();
        if (had && !timeSel.value) showFieldError(timeSel, MSG.taken); // say why the chosen time disappeared
        syncDoctor();
      }, function () {});
    };
    dateInput.addEventListener('change', function () { syncDate(); refreshTaken(); });
    // A time tapped on the home page: ?doctor=vinothan&date=2027-01-15&time=15:30. syncDate clears it if it has passed.
    var params = new URLSearchParams(location.search);
    if (/^\d{4}-\d\d-\d\d$/.test(params.get('date') || '')) {
      dateInput.value = params.get('date');
      if (SLOTS.indexOf(params.get('time')) !== -1) timeSel.value = params.get('time');
    }
    var asked = timeSel.value;
    syncDate();
    if (asked && !timeSel.value) showFieldError(timeSel, MSG.past); // the page was opened after the tapped time

    // Questions that belong to some appointment types only, e.g. data-types="vaccination others"
    var typeSel = appt.querySelector('#appt-type');
    var syncType = function () {
      appt.querySelectorAll('[data-types]').forEach(function (f) {
        f.hidden = f.getAttribute('data-types').split(' ').indexOf(typeSel.value) === -1;
        f.querySelectorAll('input').forEach(function (c) { c.disabled = f.hidden; });
      });
    };
    // Pre-select the type from ?type=screeninga (any option value works)
    var preType = (params.get('type') || '').replace(/[^a-z]/g, '');
    if (preType && typeSel.querySelector('option[value="' + preType + '"]')) typeSel.value = preType;
    typeSel.addEventListener('change', syncType);
    syncType();

    // Pre-select the doctor from ?doctor=vinothan|neesshalini
    var doc = params.get('doctor');
    var docInput = doc && appt.querySelector('input[name="doctor"][value="' + doc.replace(/[^a-z]/g, '') + '"]');
    if (docInput) docInput.checked = true;
    // What has been chosen so far: on the slip, and again above the Book button.
    var slip = document.getElementById('appt-doctor'), recap = document.getElementById('appt-recap');
    var syncDoctor = function () {
      var picked = appt.querySelector('input[name="doctor"]:checked');
      // Dr. Neesshalini sees patients by appointment only, so no walk-in hint for her.
      document.getElementById('appt-walkin').hidden = picked.value === 'neesshalini';
      var label = picked.closest('label'), detail = label.querySelector('small'), d = dateInput.value;
      var time = timeSel.value && slotLabel(timeSel.value);
      var html = (time ? '<p class="slip-time num">' + V.bi(twoLines(time[0]), twoLines(time[1])) + '</p>' : '') +
        (d ? '<p class="slip-date num">' + V.bi(formatDate(d, 'en'), formatDate(d, 'ms')) + '</p>' : '') +
        (picked.value === 'none' && !time && !d
          ? '<p>' + V.bi('Choose a doctor, a date and a time.', 'Pilih doktor, tarikh dan masa.') + '</p>'
          : '<p class="slip-doctor">' + label.querySelector('.choice-label').innerHTML + (detail ? '<small>' + detail.innerHTML + '</small>' : '') + '</p>');
      if (slip.drawn === html) return;
      slip.drawn = html;
      slip.innerHTML = html;
      recap.hidden = !(time && d);
      recap.innerHTML = html;
    };
    appt.addEventListener('change', function (e) {
      if (e.target === timeSel) drawTimes();
      if (e.target === dateInput || e.target === timeSel) syncDoctor();
      if (e.target.name !== 'doctor') return;
      syncDoctor();
      if (booking) { syncDate(); refreshTaken(); }
    });
    syncDoctor();

    // Arriving with a choice: phones show the slip too, and a complete choice folds its questions away behind "Change".
    if (docInput || dateInput.value) document.getElementById('appt-chosen').classList.add('has-choice');
    var when = document.getElementById('appt-when'), change = document.getElementById('appt-change');
    if (docInput && timeSel.value && dateInput.checkValidity()) { when.hidden = true; change.hidden = false; }
    change.addEventListener('click', function () {
      when.hidden = false;
      change.hidden = true;
      appt.querySelector('input[name="doctor"]:checked').focus();
    });

    // After Back the browser refills the fields without firing events.
    window.addEventListener('pageshow', function () {
      if (appt.hidden) return; // already booked
      syncDate(); syncType(); syncDoctor(); refreshTaken();
    });

    // "Your time is held": date, time and doctor in both languages, the reference; the form goes away so it cannot book twice.
    var showBooked = function (r) {
      var held = document.getElementById('appt-held'), time = slotLabel(r.time);
      var doctor = appt.querySelector('input[name="doctor"][value="' + r.doctor + '"]').closest('label').querySelector('.choice-label').textContent.trim();
      held.textContent = '';
      ['en', 'ms'].forEach(function (l, i) {
        var line = document.createElement('span');
        line.lang = l;
        line.textContent = formatDate(dateInput.value, l) + ' · ' + time[i] + ' · ' + doctor;
        held.appendChild(line);
      });
      document.querySelector('#appt-ref strong').textContent = r.ref;
      appt.hidden = true;
      document.getElementById('appt-chosen').hidden = true;
      showSuccess(document.getElementById('appt-success'));
    };

    var bookErr = document.getElementById('appt-book-error');
    var busy = false; // a booking request is on its way
    // Shows a book_slot answer on its field, like the form's own checks do.
    var showBookError = function (err) {
      var hit = BOOK_ERR[err && err.code === 'P0001' && err.message];
      if (!hit || !hit[0]) { bookErr.innerHTML = V.bi.apply(null, hit ? hit[1] : MSG.offline); return; }
      var ctrl = appt.querySelector(hit[0]);
      showFieldError(ctrl, hit[1]);
      focusOn(ctrl);
    };
    var valueOf = function (sel) { var c = appt.querySelector(sel); return c && !c.disabled ? c.value : null; };

    appt.addEventListener('submit', function (e) {
      e.preventDefault();
      syncDate();
      if (appt.hidden || !validate(appt) || busy) return; // hidden: already booked
      bookErr.innerHTML = '';
      if (!booking) { bookErr.innerHTML = V.bi.apply(null, MSG.offline); return; }
      busy = true;
      rpc('book_slot', {
        p_date: dateInput.value, p_time: timeSel.value, p_doctor: doctorOf() === 'none' ? 'any' : doctorOf(),
        p_name: valueOf('#appt-name'), p_phone: valueOf('#appt-phone'),
        p_consent: appt.querySelector('input[name="consent"]').checked, // book_slot refuses without it and records when
        p_status: valueOf('input[name="patient-status"]:checked'), p_type: typeSel.value,
        p_detail: valueOf('#appt-other'), p_scan: valueOf('input[name="scan"]:checked'), p_payment: valueOf('#appt-pay') || null
      }).then(showBooked, function (err) {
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
