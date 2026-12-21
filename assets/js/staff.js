/* Klinik VN Medic - staff page: sign in, then see one day's bookings per doctor and move, cancel, block or add them,
   and keep the closed dates. Plain fetch to Supabase; supabase/setup.sql decides what a signed-in staff member may do.
   Patient details are put on the page with textContent only. */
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
    add: ['Add', 'Tambah'], block: ['Block', 'Sekat'], unblock: ['Unblock', 'Buka sekatan'], move: ['Move', 'Pindah'], cancel: ['Cancel', 'Batal'],
    addTitle: ['Add a booking', 'Tambah tempahan'], moveTitle: ['Move this booking', 'Pindahkan tempahan ini'],
    cancelTitle: ['Cancel this booking?', 'Batalkan tempahan ini?'],
    save: ['Save', 'Simpan'], yesCancel: ['Yes, cancel it', 'Ya, batalkan'],
    remove: ['Remove', 'Buang'], noClosed: ['No closed dates.', 'Tiada tarikh tutup.']
  };

  /* ---------- Talking to Supabase ---------- */
  var KEY = 'vnStaffSession', session = null, refreshing = null;
  try { session = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }

  function keep(s) {
    session = {
      access_token: s.access_token, refresh_token: s.refresh_token,
      expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
      email: (s.user && s.user.email) || (session && session.email) || ''
    };
    try { sessionStorage.setItem(KEY, JSON.stringify(session)); } catch (e) { /* stays signed in until reload */ }
  }
  function drop() {
    session = null;
    try { sessionStorage.removeItem(KEY); } catch (e) { /* nothing kept */ }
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
    return token().then(function (t) {
      return call(method, '/rest/v1/' + path, t, body, method === 'GET' ? null : 'return=representation');
    });
  }

  /* ---------- Sign in / out ---------- */
  var login = $('staff-login'), app = $('staff-app');

  function showLogin(err) {
    app.hidden = true;
    login.hidden = false;
    $('staff-login-error').innerHTML = err ? bi(err) : '';
  }

  // Signed in: make sure the account is on the staff list, then show the day.
  function start() {
    return api('GET', 'staff?select=email&limit=1').then(function (rows) {
      if (!rows.length) return signOut(T.notStaff);
      $('staff-who').textContent = session.email;
      login.hidden = true;
      app.hidden = false;
      if (!dateEl.value) dateEl.value = malaysiaNow().slice(0, 10);
      loadDay();
      loadClosed();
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
      $('staff-pass').value = '';
      return start();
    }, function (err) {
      showLogin(err.status === 400 ? T.wrong : T.offline);
    });
  });

  $('staff-out').addEventListener('click', function () { signOut(); });

  /* ---------- One day: rows = times, columns = doctors ---------- */
  var dateEl = $('staff-date'), tbody = $('staff-slots'), byCell = {};

  function msg(pair, isError) {
    var m = $('staff-msg');
    m.className = isError ? 'field-error' : 'small';
    m.innerHTML = pair ? bi(pair) : '';
  }

  function button(act, pair, key, context) {
    return '<button type="button" class="btn btn-sm btn-outline" data-act="' + act + '" data-key="' + key + '">' +
      bi(pair) + '<span class="sr-only">, ' + context + '</span></button>';
  }

  function render(focusKey) {
    tbody.textContent = '';
    SLOTS.forEach(function (slot) {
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
        td.insertAdjacentHTML('beforeend', button('move', T.move, key, context) + button('cancel', T.cancel, key, context));
      });
    });
    var f = focusKey && tbody.querySelector('[data-key="' + focusKey + '"]');
    if (f) f.focus();
  }

  function loadDay(focusKey) {
    var d = dateEl.value;
    if (!d) return;
    api('GET', 'bookings?select=id,slot_date,slot_time,doctor,kind,name,phone,ref&state=eq.booked&slot_date=eq.' + d + '&order=slot_time')
      .then(function (rows) {
        if (dateEl.value !== d) return; // the date changed while we waited
        byCell = {};
        rows.forEach(function (r) { byCell[r.slot_time.slice(0, 5) + r.doctor] = r; });
        render(focusKey);
      }, fail);
  }

  // After a change: say so and redraw the day, keeping focus on the same slot.
  function saved(p, key) {
    return p.then(function () { msg(T.saved); loadDay(key); }, function (e) { fail(e); loadDay(key); });
  }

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
    dlgTime.add(o);
  });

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
    var b = current && tbody.querySelector('[data-key="' + current.key + '"]');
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
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { slot_date: $('staff-dlg-date').value, slot_time: dlgTime.value, doctor: $('staff-dlg-doctor').value });
    } else {
      p = api('PATCH', 'bookings?id=eq.' + c.r.id, { state: 'cancelled' });
    }
    busy = true;
    p.then(function (rows) {
      dlg.close();
      if (!rows || !rows.length) { msg(T.gone, true); loadDay(c.key); return; } // the row was gone already
      msg(T.saved);
      loadDay(c.key);
    }, function (err) {
      if (err && err.code === '23505') { dlgErr(T.taken); return; } // the unique index refused a double booking
      dlg.close();
      fail(err);
      loadDay(c.key);
    }).then(function () { busy = false; });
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

  /* ---------- Start ---------- */
  if (!on) showLogin(T.notSetUp);
  else if (session) start();
  else showLogin();
})();
