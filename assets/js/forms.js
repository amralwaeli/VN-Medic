/* Klinik VN Medic - appointment and partner forms (no backend: messages go out via WhatsApp or email). */
(function () {
  'use strict';

  var V = window.VNMedic;
  if (!V) return;

  var MSG = {
    required: ['Please fill in this field.', 'Sila isi ruangan ini.'],
    choose: ['Please choose an option.', 'Sila buat pilihan.'],
    services: ['Please choose at least one service.', 'Sila pilih sekurang-kurangnya satu perkhidmatan.'],
    email: ['Please enter a valid email address, e.g. name@company.com.', 'Sila masukkan alamat e-mel yang sah, cth. nama@syarikat.com.'],
    tel: ['Please enter a valid phone number, e.g. 012-345 6789 or +65 9123 4567.', 'Sila masukkan nombor telefon yang sah, cth. 012-345 6789 atau +65 9123 4567.'],
    date: ['No times are left on that date. Please choose a later date.', 'Tiada masa lagi pada tarikh itu. Sila pilih tarikh yang lebih lewat.'],
    closed: ['The clinic is closed on that date. Please choose another date.', 'Klinik tutup pada tarikh itu. Sila pilih tarikh lain.'],
    consent: ['Please tick to agree, or call 07-470 2230.', 'Sila tandakan untuk bersetuju, atau telefon 07-470 2230.']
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

  /* Visible text of an element in the current language. */
  function textOf(el) {
    if (!el) return '';
    var s = el.querySelector('[lang="' + V.lang() + '"]');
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

    // 30-minute slots from 9:00 AM to 9:30 PM, skipping the 2-3 PM break.
    var timeSel = appt.querySelector('#appt-time');
    for (var t = 9 * 60; t <= 21 * 60 + 30; t += 30) {
      if (t >= 14 * 60 && t < 15 * 60) continue;
      var h = Math.floor(t / 60), m = t % 60, h12 = h % 12 || 12, mm = m ? '30' : '00';
      var en = h12 + ':' + mm + (h < 12 ? ' AM' : ' PM');
      var ms = h12 + '.' + mm + (h < 12 ? ' pagi' : h < 14 ? ' tengah hari' : h < 19 ? ' petang' : ' malam');
      var opt = new Option(V.lang() === 'ms' ? ms : en, (h < 10 ? '0' : '') + h + ':' + mm);
      opt.setAttribute('data-en', en);
      opt.setAttribute('data-ms', ms);
      timeSel.add(opt);
    }

    // Past times today cannot be chosen, closed dates are refused.
    var dateInput = appt.querySelector('#appt-date');
    var syncDate = function () {
      var now = malaysiaNow(), today = now.slice(0, 10), chosen = dateInput.value;
      var min = slotPassed(today, '21:30', now) ? malaysiaNow(1).slice(0, 10) : today;
      if (dateInput.min !== min) dateInput.min = min; // rewriting it makes Chrome drop a half-typed date
      dateInput.setCustomValidity(CLOSED_DATES.indexOf(chosen) === -1 ? '' : 'closed');
      Array.prototype.forEach.call(timeSel.options, function (o) {
        o.disabled = !!o.value && slotPassed(chosen, o.value, now);
      });
      if (timeSel.options[timeSel.selectedIndex].disabled) timeSel.value = '';
      var field = dateInput.closest('.field');
      if (dateInput.validity.customError || field.classList.contains('has-error')) checkField(field);
    };
    dateInput.addEventListener('change', syncDate);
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
    appt.addEventListener('change', function (e) { if (e.target.name === 'doctor') syncDoctor(); });
    syncDoctor();

    var message = function () {
      var s = summary(appt);
      var intro = V.lang() === 'ms'
        ? 'Hai Klinik VN Medic, saya ingin memohon janji temu.'
        : 'Hello Klinik VN Medic, I would like to request an appointment.';
      return [s.head, intro, ''].concat(s.lines).join('\n').trim();
    };

    // "Your message": the same text WhatsApp will receive, updated while the patient fills in the form.
    var slip = document.getElementById('appt-slip');
    var syncSlip = function () { var m = message(); slip.textContent = m; document.getElementById('appt-wa-link').href = waLink(m); };
    appt.addEventListener('input', syncSlip);
    appt.addEventListener('change', syncSlip);
    document.addEventListener('langchange', syncSlip);
    syncSlip();
    // After Back the browser refills the fields without firing events.
    window.addEventListener('pageshow', function () { syncDate(); syncType(); syncDoctor(); syncSlip(); });
    // Beside the form on wide screens, just above the Send button on phones.
    var slipBox = slip.closest('.slip'), wide = window.matchMedia('(min-width: 960px)');
    var placeSlip = function () {
      if (wide.matches) document.querySelector('.form-aside').appendChild(slipBox);
      else appt.querySelector('.form-actions').before(slipBox);
    };
    wide.onchange = placeSlip; // addEventListener is missing here on iOS 13 and older
    placeSlip();

    appt.addEventListener('submit', function (e) {
      e.preventDefault();
      syncDate();
      var ok = validate(appt);
      syncSlip();
      if (!ok) return;
      var url = waLink(message());
      window.open(url, '_blank', 'noopener');
      showSuccess(document.getElementById('appt-success'));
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
      showSuccess(document.getElementById('partner-success'));
      window.location.href = links.mail;
    });

    document.getElementById('p-send-wa').addEventListener('click', function () {
      if (!validate(partner)) return;
      var links = finish(build());
      window.open(links.wa, '_blank', 'noopener');
      showSuccess(document.getElementById('partner-success'));
    });
  }
})();
