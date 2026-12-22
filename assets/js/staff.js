/* Klinik VN Medic - staff page: sign in with email and password, then see one day's bookings per doctor and move, cancel, block or add them,
   and keep the closed dates. Admins also manage the staff list through the staff-admin Edge Function.
   Plain fetch to Supabase; supabase/setup.sql decides what a signed-in staff member may do.
   Patient details and emails are put on the page with textContent only.
   The sign-in lives only in this page's memory: leaving the page (reload, link, back, closing the tab) signs out. */
(function () {
  'use strict';

  var V = window.VNMedic;
  if (!V) return;

  var BK = window.VN_BOOKING || {};
  var on = !!(BK.url && BK.anonKey);
  var base = on ? BK.url.replace(/\/+$/, '') : '';
  var $ = function (id) { return document.getElementById(id); };
  var bi = function (pair) { return V.bi(pair[0], pair[1]); };

  var DOCS = [['vinothan', 'Dr. Vinothan'], ['neesshalini', 'Dr. Neesshalini']];
  // Answers from the booking form (appointment.html), by the value book_slot stores. A payment not listed is shown as typed ("Panel: ...").
  var FORM = {
    'new': ['New patient', 'Pesakit baharu'], existing: ['Existing patient', 'Pesakit sedia ada'],
    general: ['General Consultation', 'Konsultasi Am'], chronic: ['Chronic Disease Follow-up', 'Susulan Penyakit Kronik'],
    screeninga: ['Screening Package A', 'Pakej Saringan A'], screeningb: ['Screening Package B', 'Pakej Saringan B'],
    screeningc: ['Screening Package C', 'Pakej Saringan C'], screening: ['Health Screening (not sure yet)', 'Pakej Saringan (belum pasti)'],
    wound: ['Wound Care Dressing Follow-up', 'Cuci Luka (Susulan)'], preemployment: ['Pre-employment Medical Check-up', 'Pemeriksaan Perubatan Prapekerjaan'],
    vaccination: ['Vaccination', 'Vaksinasi'], minor: ['Minor Procedure', 'Prosedur Kecil'], maternity: ['Maternity', 'Pemeriksaan Ibu Mengandung'],
    others: ['Others', 'Lain-lain'], ecg: ['ECG', 'ECG'], usg: ['USG', 'USG'], unsure: ['ECG or USG: not sure', 'ECG atau USG: belum pasti'],
    self: ['Self-pay', 'Bayar sendiri'], other: ['Other panel', 'Panel lain']
  };
  var T = {
    notSetUp: ['Online booking is not set up yet: assets/js/booking-config.js is empty. The steps are at the top of supabase/setup.sql.', 'Tempahan dalam talian belum disediakan: assets/js/booking-config.js masih kosong. Langkahnya ada di bahagian atas supabase/setup.sql.'],
    wrong: ['Wrong email or password.', 'E-mel atau kata laluan salah.'],
    notStaff: ['This account is not on the staff list. Ask the clinic owner to add it.', 'Akaun ini tiada dalam senarai kakitangan. Minta pemilik klinik menambahnya.'],
    required: ['Please fill in this field.', 'Sila isi ruangan ini.'],
    offline: ['Could not reach the booking system. Check the internet connection and try again.', 'Sistem tempahan tidak dapat dihubungi. Semak sambungan internet dan cuba lagi.'],
    expired: ['You were signed out. Please sign in again.', 'Anda telah dilog keluar. Sila log masuk semula.'],
    taken: ['That time is taken. Please choose another.', 'Masa itu sudah ditempah. Sila pilih masa lain.'],
    gone: ['Someone else changed this booking. The list has been refreshed.', 'Tempahan ini telah diubah oleh orang lain. Senarai telah dikemas kini.'],
    saved: ['Saved.', 'Disimpan.'],
    free: ['Free', 'Kosong'], blocked: ['Blocked', 'Disekat'],
    restTime: ['2:00 – 3:00 PM', '2.00 – 3.00 petang'], rest: ['Rest time, no bookings', 'Waktu rehat, tiada tempahan'],
    add: ['Add', 'Tambah'], block: ['Block', 'Sekat'], unblock: ['Unblock', 'Buka sekatan'], move: ['Move', 'Pindah'], cancel: ['Cancel', 'Batal'],
    addTitle: ['Add a booking', 'Tambah tempahan'], moveTitle: ['Move this booking', 'Pindahkan tempahan ini'],
    cancelTitle: ['Cancel this booking?', 'Batalkan tempahan ini?'],
    save: ['Save', 'Simpan'], yesCancel: ['Yes, cancel it', 'Ya, batalkan'],
    remove: ['Remove', 'Buang'], noClosed: ['No closed dates.', 'Tiada tarikh tutup.'],
    noUpcoming: ['No upcoming bookings.', 'Tiada tempahan akan datang.'], noMatch: ['No booking matches', 'Tiada tempahan yang sepadan dengan'],
    upcoming: [' upcoming bookings', ' tempahan akan datang'], found: [' found', ' ditemui'],
    newTag: ['New', 'Baharu'], newCount: [' new bookings', ' tempahan baharu'],
    deactivated: ['This account has been deactivated. Ask the clinic admin.', 'Akaun ini telah dinyahaktifkan. Minta pentadbir klinik.'],
    // Staff card and password
    admin: ['Admin', 'Pentadbir'], staffRole: ['Staff', 'Kakitangan'], active: ['Active', 'Aktif'], inactive: ['Deactivated', 'Dinyahaktifkan'],
    you: ['You', 'Anda'], lastIn: ['Last sign-in', 'Log masuk terakhir'], never: ['never', 'belum pernah'], noLoginYet: ['no login', 'tiada log masuk'],
    deactivate: ['Deactivate', 'Nyahaktifkan'], reactivate: ['Reactivate', 'Aktifkan semula'],
    makeAdmin: ['Make admin', 'Jadikan pentadbir'], makeStaff: ['Make staff', 'Jadikan kakitangan'], resetPw: ['Reset password', 'Set semula kata laluan'],
    qDeactivate: ['Deactivate this person?', 'Nyahaktifkan orang ini?'],
    nDeactivate: ['They lose access to the bookings at once and cannot sign in until reactivated.', 'Akses mereka kepada tempahan terus ditutup dan mereka tidak boleh log masuk sehingga diaktifkan semula.'],
    qReactivate: ['Reactivate this person?', 'Aktifkan semula orang ini?'],
    nReactivate: ['They can sign in again with their old password.', 'Mereka boleh log masuk semula dengan kata laluan lama.'],
    qAdmin: ['Make this person an admin?', 'Jadikan orang ini pentadbir?'],
    nAdmin: ['Admins can add, deactivate and change other staff.', 'Pentadbir boleh menambah, menyahaktifkan dan mengubah kakitangan lain.'],
    qStaff: ['Make this person ordinary staff?', 'Jadikan orang ini kakitangan biasa?'],
    nStaff: ['They keep the bookings but can no longer manage staff.', 'Mereka masih boleh mengurus tempahan tetapi tidak lagi boleh mengurus kakitangan.'],
    nReset: ['Type a new temporary password or press Generate. Their old password stops working.', 'Taip kata laluan sementara baharu atau tekan Jana. Kata laluan lama mereka tidak lagi berfungsi.'],
    added: ['Added.', 'Ditambah.'],
    slowDown: ['Too many tries. Wait a few minutes, then try again.', 'Terlalu banyak cubaan. Tunggu beberapa minit, kemudian cuba lagi.'],
    noFn: ['The staff manager is not switched on yet: the staff-admin function is not deployed. The steps are at the top of supabase/setup.sql.', 'Pengurus kakitangan belum dihidupkan: fungsi staff-admin belum dipasang. Langkahnya ada di bahagian atas supabase/setup.sql.'],
    onlyAdmin: ['Only an admin can manage staff.', 'Hanya pentadbir boleh mengurus kakitangan.'],
    self: ['You cannot deactivate yourself or change your own role.', 'Anda tidak boleh menyahaktifkan diri sendiri atau menukar peranan sendiri.'],
    lastAdmin: ['There must always be at least one active admin. Make someone else an admin first.', 'Mesti sentiasa ada sekurang-kurangnya seorang pentadbir aktif. Jadikan orang lain pentadbir dahulu.'],
    already: ['This email is already on the staff list.', 'E-mel ini sudah ada dalam senarai kakitangan.'],
    badEmail: ['Please enter a valid email address.', 'Sila masukkan alamat e-mel yang sah.'],
    pwLen: ['The password must be 10 to 72 characters.', 'Kata laluan mestilah 10 hingga 72 aksara.'],
    weak: ['That password is too easy to guess. Press Generate for a strong one.', 'Kata laluan itu terlalu mudah diteka. Tekan Jana untuk kata laluan yang kukuh.'],
    notFound: ['This person is no longer on the list. The list has been refreshed.', 'Orang ini tiada lagi dalam senarai. Senarai telah dikemas kini.'],
    noLogin: ['This person has no login. Add them again under Add staff (if they show as Active, deactivate them first).', 'Orang ini tiada log masuk. Tambah mereka semula di Tambah kakitangan (jika mereka masih Aktif, nyahaktifkan dahulu).'],
    failed: ['The change did not go through. Please try again.', 'Perubahan itu tidak berjaya. Sila cuba lagi.'],
    mismatch: ['The two passwords do not match.', 'Kedua-dua kata laluan tidak sama.'],
    samePw: ['The new password must be different from the old one.', 'Kata laluan baharu mesti berbeza daripada yang lama.'],
    pwChanged: ['Password changed.', 'Kata laluan telah ditukar.']
  };

  /* ---------- Talking to Supabase ---------- */
  // Memory only, never sessionStorage or localStorage: nothing is left behind in the browser for the next person.
  var session = null, refreshing = null, epoch = 0, timer = null;
  try { sessionStorage.removeItem('vnStaffSession'); } catch (e) { /* kept by an older version of this page */ }

  function keep(s) {
    session = {
      access_token: s.access_token, refresh_token: s.refresh_token,
      expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
      email: (s.user && s.user.email) || (session && session.email) || ''
    };
  }
  function drop() { session = null; epoch++; clearInterval(timer); timer = null; }

  // A reply that arrives after sign-out never settles, so nothing reappears behind the sign-in form.
  function stillIn(p) {
    var e = epoch, never = function () { return new Promise(function () {}); };
    return p.then(function (r) { return e === epoch ? r : never(); }, function (x) { if (e === epoch) throw x; return never(); });
  }

  /* fetch + JSON. Rejects with the error body plus .status (PostgREST: code/message; GoTrue: error_code/msg),
     or with the browser's TypeError when the network fails. */
  function call(method, path, token, body, prefer) {
    var h = { apikey: BK.anonKey, 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    if (prefer) h.Prefer = prefer;
    return fetch(base + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null;
          try { j = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
          if (!r.ok) { var err = j && typeof j === 'object' ? j : {}; err.status = r.status; throw err; }
          return j;
        });
      });
  }

  // A valid access token, refreshed a minute before it runs out (one refresh at a time).
  function token() {
    if (!session) return Promise.reject({ status: 401 });
    if (session.expires_at - 60 > Date.now() / 1000) return Promise.resolve(session.access_token);
    refreshing = refreshing || call('POST', '/auth/v1/token?grant_type=refresh_token', null, { refresh_token: session.refresh_token })
      .then(function (s) { refreshing = null; keep(s); return s.access_token; },
        function (e) { refreshing = null; throw e.status ? { status: 401 } : e; });
    return refreshing;
  }

  function api(method, path, body) {
    return stillIn(token().then(function (t) {
      return call(method, '/rest/v1/' + path, t, body, method === 'GET' ? null : 'return=representation');
    }));
  }

  /* ---------- Sign in / out ---------- */
  var login = $('staff-login'), app = $('staff-app');

  function showLogin(err) {
    app.hidden = true;
    login.hidden = false;
    $('staff-login-error').innerHTML = err ? bi(err) : '';
    if (teamList) { // signed out: nothing of the last person's patients or Staff card stays in the page
      [dlg, tdlg].forEach(function (d) { if (d.open) d.close(); });
      document.querySelectorAll('#staff-app form, dialog form').forEach(function (f) { f.reset(); });
      $('staff-dlg-who').textContent = '';
      $('team-dlg-who').textContent = '';
      $('staff-who').textContent = '';
      tbody.textContent = '';
      byCell = {};
      tickets.textContent = '';
      ticketRows = [];
      shown = '';
      fresh = {};
      seenAt = '';
      showCount();
      $('staff-count').textContent = '';
      showTab(tabs[0]);
      teamList.textContent = '';
      $('staff-team-msg').innerHTML = '';
      $('staff-shown-pw').textContent = '';
      $('staff-shown').hidden = true;
    }
  }

  // Signed in: make sure the account is active staff, then show the day (and the Staff card to admins).
  function start() {
    return Promise.all([api('POST', 'rpc/is_staff', {}), api('POST', 'rpc/is_admin', {}).catch(function (e) {
      if (e && e.status === 404) return false; // database not updated yet: bookings still work, no Staff card
      throw e;
    })]).then(function (r) {
      if (r[0] !== true) return signOut(T.notStaff);
      $('staff-who').textContent = session.email;
      login.hidden = true;
      app.hidden = false;
      if (!dateEl.value) dateEl.value = malaysiaNow().slice(0, 10);
      loadDay();
      loadTickets();
      loadClosed();
      timer = setInterval(refresh, window.VN_STAFF_REFRESH_MS || 60000); // shortcut: polling, not realtime; fine for a clinic
      $('staff-team').hidden = r[1] !== true;
      if (r[1] === true) loadTeam();
    }, fail);
  }

  function signOut(reason) {
    var t = session && session.access_token;
    drop();
    showLogin(reason);
    if (t) call('POST', '/auth/v1/logout?scope=local', t).catch(function () { /* the token expires on its own */ });
  }

  // Any failed request: signed out, not staff, a clash, or no connection.
  function fail(e) {
    if (e && e.status === 401) { drop(); showLogin(T.expired); return; }
    if (e && e.status === 403) { signOut(T.notStaff); return; }
    if (app.hidden) { showLogin(T.offline); return; }
    msg(e && e.code === '23505' ? T.taken : T.offline, true);
  }

  login.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!on) return showLogin(T.notSetUp);
    var email = $('staff-email').value.trim(), pass = $('staff-pass').value;
    if (!email || !pass) { showLogin(T.required); (email ? $('staff-pass') : $('staff-email')).focus(); return; }
    $('staff-login-error').innerHTML = '';
    call('POST', '/auth/v1/token?grant_type=password', null, { email: email, password: pass }).then(function (s) {
      keep(s);
      seenAt = (s.user && s.user.user_metadata && s.user.user_metadata.bookings_seen_at) || '';
      $('staff-pass').value = '';
      return start();
    }, function (err) {
      showLogin(err.error_code === 'user_banned' ? T.deactivated : err.status === 400 ? T.wrong : err.status === 429 ? T.slowDown : T.offline);
    });
  });

  $('staff-out').addEventListener('click', function () { signOut(); });

  // Leaving the page signs out. keepalive lets the sign-out request finish after the page is gone.
  window.addEventListener('pagehide', function () {
    if (!on) return;
    var t = session && session.access_token;
    drop();
    showLogin();
    $('staff-pass').value = ''; // the browser would otherwise keep a half-typed password for Back
    if (t) fetch(base + '/auth/v1/logout?scope=local', { method: 'POST', keepalive: true, headers: { apikey: BK.anonKey, Authorization: 'Bearer ' + t } })
      .catch(function () { /* the access token runs out on its own */ });
  });
  // Back or forward can show this page again from the browser's memory: it comes back signed out, with nothing from before.
  window.addEventListener('pageshow', function (e) { if (e.persisted && on) showLogin(); });

  /* ---------- One day: rows = times, columns = doctors ---------- */
  var dateEl = $('staff-date'), tbody = $('staff-slots'), byCell = {};
  var COLS = 'id,slot_date,slot_time,doctor,kind,name,phone,ref,patient_status,appt_type,type_detail,scan,payment,consented_at,created_at';

  function msg(pair, isError) {
    var m = $('staff-msg');
    m.className = isError ? 'field-error' : 'small';
    m.innerHTML = pair ? bi(pair) : '';
  }

  function button(act, pair, key, context) {
    return '<button type="button" class="btn btn-sm btn-outline" data-act="' + act + '" data-key="' + key + '">' +
      bi(pair) + '<span class="sr-only">, ' + context + '</span></button>';
  }

  // What the patient chose on the form, or null for bookings staff typed in. The free text only ever as text.
  function details(r) {
    var info = document.createElement('span');
    info.className = 'staff-info';
    [r.patient_status, r.appt_type, r.scan, r.payment].filter(Boolean).forEach(function (v, i) {
      if (i) info.append(' · ');
      if (FORM.hasOwnProperty(v)) info.insertAdjacentHTML('beforeend', bi(FORM[v])); else info.append(v);
    });
    if (r.type_detail) {
      var detail = document.createElement('q');
      detail.textContent = r.type_detail;
      info.append(info.childNodes.length ? ' · ' : '', detail);
    }
    return info.childNodes.length ? info : null;
  }

  function render(focusKey) {
    tbody.textContent = '';
    SLOTS.forEach(function (slot) {
      if (slot === '15:00') { // the 2-3 PM break: book_slot and the real_slot check refuse it anyway
        var rest = tbody.insertRow();
        rest.className = 'staff-rest';
        rest.innerHTML = '<th scope="row">' + bi(T.restTime) + '</th><td colspan="2">' + bi(T.rest) + '</td>';
      }
      var tr = tbody.insertRow(), th = document.createElement('th'), label = slotLabel(slot);
      th.scope = 'row';
      th.innerHTML = V.bi(label[0], label[1]);
      tr.appendChild(th);
      DOCS.forEach(function (doc) {
        var key = slot + doc[0], r = byCell[key], td = tr.insertCell();
        var context = V.bi(label[0], label[1]) + ', ' + doc[1];
        if (!r) {
          td.innerHTML = '<span class="muted">' + bi(T.free) + '</span><br>' + button('add', T.add, key, context) + button('block', T.block, key, context);
          return;
        }
        td.setAttribute('data-state', r.kind);
        if (r.kind === 'block') {
          td.innerHTML = '<strong>' + bi(T.blocked) + '</strong><br>' + button('unblock', T.unblock, key, context);
          return;
        }
        var name = document.createElement('strong'), tel = document.createElement('a'), ref = document.createElement('span');
        name.textContent = r.name;
        tel.href = 'tel:' + r.phone.replace(/[^\d+]/g, '');
        tel.textContent = r.phone;
        ref.className = 'num';
        ref.textContent = r.ref;
        td.append(name, document.createElement('br'), tel, ' · ', ref, document.createElement('br'));
        var info = details(r);
        if (info) td.append(info);
        td.insertAdjacentHTML('beforeend', button('move', T.move, key, context) + button('cancel', T.cancel, key, context));
      });
    });
    var f = focusKey && tbody.querySelector('[data-key="' + focusKey + '"]');
    if (f) f.focus();
  }

  function loadDay(focusKey) {
    var d = dateEl.value;
    if (!d) return;
    api('GET', 'bookings?select=' + COLS + '&state=eq.booked&slot_date=eq.' + d + '&order=slot_time')
      .then(function (rows) {
        if (dateEl.value !== d) return; // the date changed while we waited
        byCell = {};
        rows.forEach(function (r) { byCell[r.slot_time.slice(0, 5) + r.doctor] = r; });
        render(focusKey);
      }, fail);
  }

  // After a change: say so and redraw the day, keeping focus on the same slot.
  function saved(p, key) {
    return p.then(function () { msg(T.saved); reload(key); }, function (e) { fail(e); reload(key); });
  }

  // After any change both views are redrawn.
  function reload(key) { loadDay(key); loadTickets(); }

  dateEl.addEventListener('change', function () { msg(); loadDay(); });

  tbody.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var key = b.getAttribute('data-key'), act = b.getAttribute('data-act');
    var c = { act: act, key: key, slot: key.slice(0, 5), doctor: key.slice(5), date: dateEl.value, r: byCell[key] };
    if (act === 'block') saved(api('POST', 'bookings', { slot_date: c.date, slot_time: c.slot, doctor: c.doctor, kind: 'block' }), key);
    else if (act === 'unblock') saved(api('DELETE', 'bookings?id=eq.' + c.r.id), key);
    else openDialog(c);
  });

  /* ---------- Add / move / cancel (one dialog) ---------- */
  var dlg = $('staff-dlg'), dlgForm = $('staff-dlg-form'), dlgTime = $('staff-dlg-time'), current = null, busy = false;
  SLOTS.forEach(function (slot) {
    var label = slotLabel(slot), o = new Option(label[V.lang() === 'ms' ? 1 : 0], slot);
    o.setAttribute('data-en', label[0]);
    o.setAttribute('data-ms', label[1]);
    if (slot === '15:00') dlgTime.add(restOption());
    dlgTime.add(o);
  });
  // A disabled line where the 2-3 PM break is, so nobody wonders why it is missing.
  function restOption() {
    var o = new Option(T.restTime[V.lang() === 'ms' ? 1 : 0] + ': ' + T.rest[V.lang() === 'ms' ? 1 : 0], '');
    o.disabled = true;
    o.setAttribute('data-en', T.restTime[0] + ': ' + T.rest[0]);
    o.setAttribute('data-ms', T.restTime[1] + ': ' + T.rest[1]);
    return o;
  }

  function dlgErr(pair) { $('staff-dlg-error').innerHTML = pair ? bi(pair) : ''; }

  function openDialog(c) {
    current = c;
    dlgForm.querySelector('[data-for="add"]').hidden = c.act !== 'add';
    dlgForm.querySelector('[data-for="move"]').hidden = c.act !== 'move';
    $('staff-dlg-title').innerHTML = bi(c.act === 'add' ? T.addTitle : c.act === 'move' ? T.moveTitle : T.cancelTitle);
    $('staff-dlg-ok').innerHTML = bi(c.act === 'cancel' ? T.yesCancel : T.save);
    var doc = c.doctor === 'vinothan' ? DOCS[0][1] : DOCS[1][1];
    $('staff-dlg-who').textContent = c.date + ' · ' + c.slot + ' · ' + doc + (c.r ? ' · ' + c.r.name + ' · ' + c.r.phone : '');
    dlgErr();
    if (c.act === 'add') { $('staff-dlg-name').value = ''; $('staff-dlg-phone').value = ''; }
    if (c.act === 'move') { $('staff-dlg-date').value = c.date; dlgTime.value = c.slot; $('staff-dlg-doctor').value = c.doctor; }
    dlg.showModal();
    (c.act === 'add' ? $('staff-dlg-name') : c.act === 'move' ? $('staff-dlg-date') : $('staff-dlg-ok')).focus();
  }

  $('staff-dlg-close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('close', function () {
    var b = current && (current.btn || tbody.querySelector('[data-key="' + current.key + '"]'));
    if (b) b.focus();
  });

  dlgForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var c = current, p;
    if (busy) return;
    if (c.act === 'add') {
      var name = $('staff-dlg-name').value.trim(), phone = $('staff-dlg-phone').value.trim();
      if (!name || !phone) { dlgErr(T.required); (name ? $('staff-dlg-phone') : $('staff-dlg-name')).focus(); return; }
      p = api('POST', 'bookings', { slot_date: c.date, slot_time: c.slot, doctor: c.doctor, kind: 'patient', name: name, phone: phone });
    } else if (c.act === 'move') {
      if (!$('staff-dlg-date').value) { dlgErr(T.required); $('staff-dlg-date').focus(); return; }
      if (!dlgTime.value) { dlgErr(T.required); dlgTime.focus(); return; } // the rest-time line
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { slot_date: $('staff-dlg-date').value, slot_time: dlgTime.value, doctor: $('staff-dlg-doctor').value });
    } else {
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { state: 'cancelled' });
    }
    busy = true;
    p.then(function (rows) {
      dlg.close();
      if (!rows || !rows.length) { msg(T.gone, true); reload(c.key); return; } // the row was gone already
      msg(T.saved);
      reload(c.key);
    }, function (err) {
      if (err && err.code === '23505') { dlgErr(T.taken); return; } // the unique index refused a double booking
      dlg.close();
      fail(err);
      reload(c.key);
    }).then(function () { busy = false; });
  });

  /* ---------- Tabs: Day (grid) and Bookings (tickets), switched in place ---------- */
  var tabs = [$('staff-tab-day'), $('staff-tab-list')];

  function showTab(tab) {
    tabs.forEach(function (t) {
      var sel = t === tab;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !sel;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { showTab(t); if (i === 1) { markSeen(); renderTickets(); loadTickets(); } showCount(); });
    t.addEventListener('keydown', function (e) {
      var j = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault();
      var next = tabs[(j + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });

  /* ---------- Bookings tab: patient bookings as tickets, grouped by date, soonest first ---------- */
  var tickets = $('staff-tickets'), ticketRows = [], query = $('staff-q'), shown = '';
  // "New" count: online bookings (consent ticked) still to come, made after this login last opened the Bookings tab.
  // seenAt is the newest created_at seen, kept in this login's Supabase user metadata (a reminder only, never a permission).
  var seenAt = '', fresh = {};
  var listOpen = function () { return !$('staff-panel-list').hidden; };
  function unseen() {
    var today = malaysiaNow().slice(0, 10);
    return ticketRows.filter(function (r) { return r.consented_at && r.slot_date >= today && (!seenAt || Date.parse(r.created_at) > Date.parse(seenAt)); });
  }
  function showCount() {
    var n = listOpen() ? 0 : unseen().length, badge = $('staff-new');
    badge.hidden = !n;
    badge.innerHTML = n ? '<span aria-hidden="true">' + n + '</span><span class="sr-only">, ' + n + bi(T.newCount) + '</span>' : '';
  }
  // The Bookings tab is open: what is new now is seen. Tagged "New" for the rest of this visit.
  function markSeen() {
    var rows = unseen();
    if (!rows.length) return;
    rows.forEach(function (r) {
      fresh[r.id] = 1;
      if (!seenAt || Date.parse(r.created_at) > Date.parse(seenAt)) seenAt = r.created_at;
    });
    var at = seenAt;
    stillIn(token().then(function (t) { return call('PUT', '/auth/v1/user', t, { data: { bookings_seen_at: at } }); }))
      .catch(function () { /* not saved: the count comes back on the next sign-in, nothing else breaks */ });
  }
  // Every minute while the page is visible: new count, new tickets. No redraw while the dialog is open; no error banner.
  function refresh() {
    if (!session || app.hidden || document.hidden) return;
    loadTickets(true);
  }
  document.addEventListener('visibilitychange', refresh);
  var norm = function (v) { return String(v || '').toLowerCase().replace(/[\s()+-]/g, ''); };

  // From 30 days back (all the database keeps), so a search finds recent past bookings too.
  function loadTickets(quiet) {
    api('GET', 'bookings?select=' + COLS + '&state=eq.booked&kind=eq.patient&slot_date=gte.' + malaysiaNow(-30).slice(0, 10) + '&order=slot_date,slot_time')
      .then(function (rows) {
        ticketRows = rows;
        if (listOpen()) markSeen();
        showCount();
        if (JSON.stringify(rows) !== shown && !dlg.open) renderTickets(); // unchanged: leave the tickets (and focus) alone
      }, function (e) { if (!quiet || (e && (e.status === 401 || e.status === 403))) fail(e); });
  }

  function dayLabel(iso, lang) {
    return new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
  }

  function renderTickets() {
    var q = norm(query.value), today = malaysiaNow().slice(0, 10), count = $('staff-count');
    var focused = tickets.contains(document.activeElement) && document.activeElement;
    var focusSel = focused && '[data-act="' + focused.getAttribute('data-act') + '"][data-key="' + focused.getAttribute('data-key') + '"]';
    shown = JSON.stringify(ticketRows);
    var rows = ticketRows.filter(function (r) {
      return q ? [r.ref, r.name, r.phone].some(function (v) { return norm(v).indexOf(q) !== -1; }) : r.slot_date >= today;
    });
    tickets.textContent = '';
    if (!rows.length) {
      count.innerHTML = q ? bi(T.noMatch) + ' ' : bi(T.noUpcoming);
      if (q) count.append('“' + query.value.trim() + '”.');
    } else {
      count.textContent = String(rows.length);
      count.insertAdjacentHTML('beforeend', bi(q ? T.found : T.upcoming));
    }
    var list = null, last = '';
    rows.forEach(function (r) {
      if (r.slot_date !== last) {
        last = r.slot_date;
        var h = document.createElement('h3');
        h.className = 'list-h staff-ticket-day';
        h.innerHTML = V.bi(dayLabel(last, 'en-GB'), dayLabel(last, 'ms-MY'));
        list = document.createElement('ul');
        list.className = 'staff-tickets';
        list.setAttribute('role', 'list');
        tickets.append(h, list);
      }
      var slot = r.slot_time.slice(0, 5), label = slotLabel(slot), doc = r.doctor === 'vinothan' ? DOCS[0][1] : DOCS[1][1];
      var li = document.createElement('li'), when = document.createElement('p'), name = document.createElement('p'), line = document.createElement('p');
      var tel = document.createElement('a'), ref = document.createElement('span');
      li.className = 'staff-ticket';
      when.innerHTML = '<strong>' + V.bi(label[0], label[1]) + '</strong> · ' + doc + (fresh[r.id] ? ' <span class="badge staff-new-tag">' + bi(T.newTag) + '</span>' : '');
      name.className = 'staff-ticket-name';
      name.textContent = r.name;
      tel.href = 'tel:' + r.phone.replace(/[^\d+]/g, '');
      tel.textContent = r.phone;
      ref.className = 'num';
      ref.textContent = r.ref;
      line.append(tel, ' · ', ref);
      li.append(when, name, line);
      var info = details(r);
      if (info) li.append(info);
      var context = V.bi(dayLabel(r.slot_date, 'en-GB'), dayLabel(r.slot_date, 'ms-MY')) + ', ' + V.bi(label[0], label[1]) + ', ' + doc;
      li.insertAdjacentHTML('beforeend', '<div>' + button('move', T.move, r.id, context) + button('cancel', T.cancel, r.id, context) + '</div>');
      list.appendChild(li);
    });
    // After Move in the dialog the list is redrawn: keep focus on the same ticket.
    var again = current && current.btn && !current.btn.isConnected && document.activeElement === document.body &&
      tickets.querySelector('[data-act="move"][data-key="' + current.btn.getAttribute('data-key') + '"]');
    if (again) again.focus();
    var back = focusSel && tickets.querySelector(focusSel);
    if (back) back.focus();
  }

  query.addEventListener('input', renderTickets);
  $('staff-find').addEventListener('submit', function (e) { e.preventDefault(); });

  tickets.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var id = b.getAttribute('data-key'), r = ticketRows.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var slot = r.slot_time.slice(0, 5);
    openDialog({ act: b.getAttribute('data-act'), key: slot + r.doctor, slot: slot, doctor: r.doctor, date: r.slot_date, r: r, btn: b });
  });

  /* ---------- Closed dates ---------- */
  var closedList = $('staff-closed-list');

  function loadClosed() {
    api('GET', 'closed_dates?select=day&order=day').then(function (rows) {
      closedList.textContent = '';
      if (!rows.length) closedList.innerHTML = '<li class="muted">' + bi(T.noClosed) + '</li>';
      rows.forEach(function (r) {
        var li = document.createElement('li'), day = document.createElement('span'), b = document.createElement('button');
        li.className = 'staff-row';
        day.className = 'num';
        day.textContent = r.day;
        b.type = 'button';
        b.className = 'btn btn-sm btn-outline';
        b.setAttribute('data-day', r.day);
        b.innerHTML = bi(T.remove) + '<span class="sr-only"> </span>';
        b.lastChild.textContent = ' ' + r.day;
        li.append(day, b);
        closedList.appendChild(li);
      });
    }, fail);
  }

  closedList.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-day]');
    if (!b) return;
    api('DELETE', 'closed_dates?day=eq.' + b.getAttribute('data-day')).then(function () { msg(T.saved); loadClosed(); }, fail);
  });

  $('staff-closed-add').addEventListener('submit', function (e) {
    e.preventDefault();
    var day = $('staff-closed-day').value;
    if (!day) { $('staff-closed-day').focus(); return; }
    api('POST', 'closed_dates', { day: day }).then(null, function (err) {
      if (err && err.code !== '23505') throw err; // already closed is fine
    }).then(function () { $('staff-closed-day').value = ''; msg(T.saved); loadClosed(); }, fail);
  });

  /* ---------- Staff card (admins only): everything goes through the staff-admin function ---------- */
  var team = $('staff-team'), teamList = $('staff-team-list'), teamRows = [], me = '';

  function teamCall(body) {
    return stillIn(token().then(function (t) { return call('POST', '/functions/v1/staff-admin', t, body); }));
  }

  // The message for a refused staff change, or null when it was handled here (signed out, or no longer an admin).
  function teamErr(e) {
    if (e && e.status === 401) { fail(e); return null; }
    var code = e && e.error;
    if (code === 'not_admin') { team.hidden = true; msg(T.onlyAdmin, true); return null; }
    return { self: T.self, last_admin: T.lastAdmin, already_staff: T.already, bad_email: T.badEmail, bad_password: T.pwLen,
      weak_password: T.weak, not_found: T.notFound, no_login: T.noLogin, auth_error: T.failed, server: T.failed }[code] ||
      (e && e.status === 404 ? T.noFn : e && e.status ? T.failed : T.offline);
  }

  function teamMsg(pair, isError) {
    var m = $('staff-team-msg');
    m.className = isError ? 'field-error' : 'small';
    m.innerHTML = pair ? bi(pair) : '';
  }

  // Malaysia time, e.g. 2026-12-20 14:03 (the same in both languages).
  function myt(ts) { return new Date(Date.parse(ts) + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' '); }

  function teamButton(act, pair, i, email) {
    var b = document.createElement('button'), ctx = document.createElement('span');
    b.type = 'button';
    b.className = 'btn btn-sm btn-outline';
    b.setAttribute('data-team', act);
    b.setAttribute('data-i', i);
    b.innerHTML = bi(pair);
    ctx.className = 'sr-only';
    ctx.textContent = ', ' + email;
    b.appendChild(ctx);
    return b;
  }

  function loadTeam(focusEmail) {
    return teamCall({ action: 'list' }).then(function (res) {
      me = res.me;
      teamRows = res.staff;
      teamList.textContent = '';
      teamRows.forEach(function (r, i) {
        var li = document.createElement('li'), em = document.createElement('strong'), meta = document.createElement('p'), acts = document.createElement('div');
        var self = r.email === me;
        li.className = 'staff-member';
        em.className = 'staff-email';
        em.textContent = r.email;
        meta.className = 'badges';
        meta.innerHTML = '<span class="badge' + (r.role === 'admin' ? '' : ' badge-quiet') + '">' + bi(r.role === 'admin' ? T.admin : T.staffRole) + '</span>' +
          '<span class="badge ' + (r.active ? 'badge-quiet' : 'badge-off') + '">' + bi(r.active ? T.active : T.inactive) + '</span>' +
          (self ? '<span class="badge badge-quiet">' + bi(T.you) + '</span>' : '');
        var seen = document.createElement('p');
        seen.className = 'small muted';
        seen.innerHTML = bi(T.lastIn) + ': ' + (r.last_sign_in_at ? myt(r.last_sign_in_at) : bi(T.never)) + (r.has_login ? '' : ' · ' + bi(T.noLoginYet));
        acts.className = 'staff-row';
        if (!self) { // no buttons on your own row: you cannot lock yourself out
          acts.append(teamButton(r.active ? 'deactivate' : 'reactivate', r.active ? T.deactivate : T.reactivate, i, r.email),
            teamButton(r.role === 'admin' ? 'make_staff' : 'make_admin', r.role === 'admin' ? T.makeStaff : T.makeAdmin, i, r.email));
          if (r.has_login) acts.append(teamButton('reset', T.resetPw, i, r.email));
        }
        li.append(em, meta, seen, acts);
        teamList.appendChild(li);
        if (focusEmail === r.email && acts.firstChild) acts.firstChild.focus();
      });
    }, function (e) { var p = teamErr(e); if (p) teamMsg(p, true); });
  }

  // Strong temporary passwords: 14 characters with no look-alikes (no I, L, O, i, l, o, 0, 1).
  var PW = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  function generate() {
    var p = '', b = new Uint8Array(1), lim = 256 - 256 % PW.length; // bytes past lim are skipped, so every character is equally likely
    while (p.length < 14 || !/[A-Z]/.test(p) || !/[a-z]/.test(p) || !/[0-9]/.test(p)) {
      if (p.length >= 14) p = '';
      crypto.getRandomValues(b);
      if (b[0] < lim) p += PW[b[0] % PW.length];
    }
    return p;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-gen]');
    if (b) $(b.getAttribute('data-gen')).value = generate();
  });

  // The password is on screen once, until Done.
  function showPassword(email, pw) {
    $('staff-shown-email').textContent = email;
    $('staff-shown-pw').textContent = pw;
    $('staff-shown').hidden = false;
    $('staff-shown').focus();
  }
  $('staff-shown-done').addEventListener('click', function () {
    $('staff-shown-pw').textContent = '';
    $('staff-shown').hidden = true;
    $('staff-add-email').focus();
  });

  var adding = false;
  $('staff-add').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('staff-add-email').value.trim().toLowerCase(), pw = $('staff-add-pass').value;
    var role = $('staff-add').querySelector('input[name="staff-add-role"]:checked').value, err = $('staff-add-error');
    err.innerHTML = '';
    if (!$('staff-add-email').checkValidity() || !email) { err.innerHTML = bi(T.badEmail); $('staff-add-email').focus(); return; }
    if (pw.length < 10 || pw.length > 72) { err.innerHTML = bi(T.pwLen); $('staff-add-pass').focus(); return; }
    if (adding) return;
    adding = true;
    teamCall({ action: 'add', email: email, password: pw, role: role }).then(function () {
      $('staff-add-email').value = '';
      $('staff-add-pass').value = '';
      $('staff-add').querySelector('input[value="staff"]').checked = true;
      loadTeam();
      teamMsg(T.added);
      showPassword(email, pw); // an existing login gets this password too (staff-admin)
    }, function (e) {
      var p = teamErr(e);
      if (p) err.innerHTML = bi(p);
    }).then(function () { adding = false; });
  });

  /* One dialog confirms each row action; Reset password also asks for the new password. */
  var tdlg = $('team-dlg'), tForm = $('team-dlg-form'), tNow = null, tBusy = false;
  var ASK = {
    deactivate: [T.qDeactivate, T.nDeactivate, T.deactivate], reactivate: [T.qReactivate, T.nReactivate, T.reactivate],
    make_admin: [T.qAdmin, T.nAdmin, T.makeAdmin], make_staff: [T.qStaff, T.nStaff, T.makeStaff], reset: [T.resetPw, T.nReset, T.resetPw]
  };

  teamList.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-team]');
    if (!b) return;
    var act = b.getAttribute('data-team'), r = teamRows[+b.getAttribute('data-i')];
    tNow = { act: act, email: r.email };
    $('team-dlg-title').innerHTML = bi(ASK[act][0]);
    $('team-dlg-who').textContent = r.email;
    $('team-dlg-note').innerHTML = bi(ASK[act][1]);
    $('team-dlg-ok').innerHTML = bi(ASK[act][2]);
    tForm.querySelector('[data-for="reset"]').hidden = act !== 'reset';
    $('team-dlg-pass').value = '';
    $('team-dlg-error').innerHTML = '';
    tdlg.showModal();
    (act === 'reset' ? $('team-dlg-pass') : $('team-dlg-ok')).focus();
  });
  $('team-dlg-close').addEventListener('click', function () { tdlg.close(); });

  tForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var c = tNow, pw = $('team-dlg-pass').value, body = { email: c.email };
    if (tBusy) return;
    if (c.act === 'reset') {
      if (pw.length < 10 || pw.length > 72) { $('team-dlg-error').innerHTML = bi(T.pwLen); $('team-dlg-pass').focus(); return; }
      body.action = 'reset_password';
      body.password = pw;
    } else if (c.act === 'make_admin' || c.act === 'make_staff') {
      body.action = 'set_role';
      body.role = c.act === 'make_admin' ? 'admin' : 'staff';
    } else body.action = c.act;
    tBusy = true;
    teamCall(body).then(function () {
      tdlg.close();
      teamMsg(T.saved);
      loadTeam(c.email);
      if (c.act === 'reset') showPassword(c.email, pw);
    }, function (e) {
      var p = teamErr(e);
      if (!p) { tdlg.close(); return; }
      if (e.error === 'not_found') { tdlg.close(); teamMsg(p, true); loadTeam(); return; }
      $('team-dlg-error').innerHTML = bi(p);
    }).then(function () { tBusy = false; });
  });

  /* ---------- Change my password (everyone signed in) ---------- */
  $('staff-pw').addEventListener('submit', function (e) {
    e.preventDefault();
    var a = $('staff-pw-1').value, b = $('staff-pw-2').value, err = $('staff-pw-error');
    err.innerHTML = '';
    $('staff-pw-msg').innerHTML = '';
    if (a.length < 10 || a.length > 72) { err.innerHTML = bi(T.pwLen); $('staff-pw-1').focus(); return; }
    if (a !== b) { err.innerHTML = bi(T.mismatch); $('staff-pw-2').focus(); return; }
    token().then(function (t) { return call('PUT', '/auth/v1/user', t, { password: a }); }).then(function () {
      $('staff-pw-1').value = '';
      $('staff-pw-2').value = '';
      $('staff-pw-msg').innerHTML = bi(T.pwChanged);
    }, function (e) {
      if (e && e.status === 401) return fail(e);
      err.innerHTML = bi(e.error_code === 'same_password' ? T.samePw : e.error_code === 'weak_password' ? T.weak : e.status ? T.failed : T.offline);
    });
  });

  /* ---------- Start ---------- */
  showLogin(on ? null : T.notSetUp);
})();
