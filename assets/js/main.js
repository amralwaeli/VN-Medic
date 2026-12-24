/* Klinik VN Medic - shared header/footer, menu, language toggle, live status, hours, map, lightbox, panel search. */
(function () {
  'use strict';

  var SITE = {
    tel: 'tel:+6074702230',
    phone: '07-470 2230',
    wa: 'https://wa.me/6074702230',
    email: 'info@vn-medic.com',
    kkliu: '', // advertising approval, e.g. '1234 / EXP 31.12.2027'; the footer shows it only when filled in
    maps: 'https://www.google.com/maps/search/?api=1&query=Klinik+VN+Medic+No+57+Jalan+Flora+1%2F9+Taman+Pulai+Flora+81300+Skudai+Johor',
    // shortcut: Facebook/TikTok are search links until the real page URLs are known
    social: {
      instagram: 'https://www.instagram.com/klinikvnmedicc/',
      facebook: 'https://www.facebook.com/search/top?q=Klinik%20VN%20Medic',
      tiktok: 'https://www.tiktok.com/search?q=Klinik%20VN%20Medic'
    }
  };

  /* [href, menu label EN, menu label BM, short EN, short BM]. No short label = phone menu only. */
  var NAV = [
    ['index.html', 'Home', 'Utama'],
    ['about.html', 'About us', 'Tentang kami', 'About', 'Tentang kami'],
    ['services.html', 'Our services', 'Perkhidmatan kami', 'Services', 'Perkhidmatan'],
    ['services.html#packages', 'Screening packages', 'Pakej saringan'],
    ['location.html', 'Location', 'Lokasi', 'Location', 'Lokasi'],
    ['panels.html', 'Our panels', 'Panel kami', 'Panels', 'Panel'],
    ['partner.html', 'For companies', 'Untuk syarikat'],
    ['education.html', 'Education hub', 'Info kesihatan', 'Education', 'Info kesihatan'],
    ['gallery.html', 'Gallery', 'Galeri', 'Gallery', 'Galeri'],
    ['doctors.html', 'Our doctors', 'Doktor kami', 'Doctors', 'Doktor'],
    ['contact.html', 'Contact us', 'Hubungi kami', 'Contact', 'Hubungi kami']
  ];

  /* Line icons, 24x24, 1.75px stroke (except FILLED). Most paths are from Lucide (lucide.dev), ISC licence:
     Copyright (c) Lucide Contributors; permission to use, copy, modify and distribute is granted, provided this notice is kept. */
  var ICONS = {
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    whatsapp: '<path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35zM12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.88 9.88 0 0 1 9.88 9.89c0 5.45-4.43 9.88-9.88 9.88zm8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    calendar: '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18M9 16l2 2 4-4"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    door: '<path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h3M13 20h9M10 12v.01"/><path d="M13 4.56v16.16a1 1 0 0 1-1.24.97L5 20V5.56a2 2 0 0 1 1.52-1.94l4-1A2 2 0 0 1 13 4.56Z"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    thermometer: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
    heartpulse: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    baby: '<path d="M9 12h.01M15 12h.01M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5"/><path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1"/>',
    flask: '<path d="M10 2v7.53a2 2 0 0 1-.21.9L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.07-10.13A2 2 0 0 1 14 9.53V2M8.5 2h7M7 16h10"/>',
    syringe: '<path d="m18 2 4 4M17 7l3-3M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5M9 11l4 4M5 19l-3 3M14 4l6 6"/>',
    bandage: '<path d="M10 10.01h.01M10 14.01h.01M14 10.01h.01M14 14.01h.01M18 6v12M6 6v12"/><rect x="2" y="6" width="20" height="12" rx="2"/>',
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
    instagram: '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37zM17.5 6.5h.01"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    tiktok: '<path d="M12 3v12.5a3.5 3.5 0 1 1-3.5-3.5M12 3c0 2.8 2.2 5 5 5"/>', // drawn for this site, in the same line style
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    menu: '<path d="M3 7h18M3 12h18M3 17h18"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>'
  };
  var FILLED = { whatsapp: 1 };

  function icon(name) {
    var paint = FILLED[name]
      ? 'fill="currentColor"'
      : 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
    return '<svg class="i" viewBox="0 0 24 24" ' + paint + ' aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  function bi(en, ms) {
    return '<span lang="en">' + en + '</span><span lang="ms">' + ms + '</span>';
  }

  function currentLang() {
    return document.documentElement.classList.contains('lang-ms') ? 'ms' : 'en';
  }

  function ext(href) {
    return 'href="' + href + '" target="_blank" rel="noopener"';
  }

  var FLOOR = bi('(Ground Floor)', '(Tingkat Bawah)');
  var HOURS = bi('9:00 AM – 10:00 PM', '9.00 pagi – 10.00 malam');
  var HOLIDAY_NOTE = bi('Open every day, including public holidays. Closed only on Deepavali (2 days). Please refer to our social media for further information regarding clinic closures on public holidays.',
    'Buka setiap hari termasuk cuti umum. Tutup pada Hari Deepavali sahaja (2 hari). Sila rujuk media sosial kami untuk maklumat lanjut mengenai penutupan klinik pada cuti umum.');
  var SOCIAL = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']];

  function socialLinks() {
    return '<ul class="inline-links">' + SOCIAL.map(function (s) {
      return '<li><a ' + ext(SITE.social[s[0]]) + '>' + icon(s[0]) + s[1] + '</a></li>';
    }).join('') + '</ul>';
  }

  /* The visible "EN" / "BM" is part of each name, so voice control can press it. lang="ms-MY" because CSS hides lang="ms". */
  function langToggle() {
    return '<div class="lang" role="group" aria-label="Language / Bahasa">' +
      '<button type="button" data-set-lang="ms" lang="ms-MY" aria-label="BM, Bahasa Melayu" aria-pressed="true">BM</button>' +
      '<span aria-hidden="true">/</span>' +
      '<button type="button" data-set-lang="en" aria-label="EN, English" aria-pressed="false">EN</button>' +
    '</div>';
  }

  /* ---------- Page detection ---------- */
  var page = location.pathname.split('/').pop() || 'index.html';
  if (!/\.html?$/.test(page)) page += '.html';
  function cur(href) { return href === page ? ' aria-current="page"' : ''; }
  // On the booking page itself, "Book" jumps to the form: a reload would empty it.
  var BOOK = page === 'appointment.html' ? '#appointment-form' : 'appointment.html';

  /* ---------- Header + full-screen menu ---------- */
  function brandHTML() {
    return '<a class="brand" href="index.html">' +
      '<img src="assets/img/logo-transparent-small.png" width="292" height="176" alt="Klinik VN Medic" onerror="this.onerror=null;this.src=\'assets/img/logo.png\'">' +
      '<span class="sr-only">' + bi(' – home page', ' – laman utama') + '</span></a>';
  }

  function headerHTML() {
    var nav = NAV.filter(function (n) { return n[3]; }).map(function (n) {
      return '<li><a href="' + n[0] + '"' + cur(n[0]) + '>' + bi(n[3], n[4]) + '</a></li>';
    }).join('');
    var menu = NAV.map(function (n) {
      return '<li><a href="' + n[0] + '"' + cur(n[0]) + '>' + bi(n[1], n[2]) + '</a></li>';
    }).join('');

    return '' +
      '<a class="skip-link" href="#main">' + bi('Skip to main content', 'Langkau ke kandungan utama') + '</a>' +
      '<div class="wrap header-bar">' + brandHTML() +
        '<nav class="nav" aria-label="Main menu" data-ms-aria-label="Menu utama"><ul>' + nav + '</ul></nav>' +
        '<div class="header-tools">' +
          '<a class="header-phone num" href="' + SITE.tel + '">' + icon('phone') + '<span class="sr-only">' + bi('Call ', 'Telefon ') + '</span>' + SITE.phone + '</a>' +
          langToggle() +
          '<a class="btn btn-sm" href="' + BOOK + '"' + cur('appointment.html') + '>' +
            bi('Book<span class="hide-sm"> appointment</span>', '<span class="hide-sm">Buat janji temu</span><span class="show-sm">Tempah</span>') + '</a>' +
          '<button class="menu-btn" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="site-menu">' + icon('menu') + 'Menu</button>' +
        '</div>' +
      '</div>' +
      '<dialog class="menu" id="site-menu" aria-label="Menu">' +
        '<div class="wrap header-bar">' + brandHTML() +
          '<button class="menu-close" type="button" autofocus>' + icon('x') + bi('Close', 'Tutup') + '</button></div>' +
        '<div class="wrap menu-body">' +
          '<nav aria-label="Main menu" data-ms-aria-label="Menu utama"><ol class="menu-links">' + menu + '</ol></nav>' +
          '<div class="menu-aside">' +
            '<p class="status" data-clinic-status></p>' +
            '<p class="menu-contact">' +
              '<a class="num" href="' + SITE.tel + '">' + icon('phone') + '<span>' + bi('Call ', 'Telefon ') + SITE.phone + '</span></a>' +
              '<a ' + ext(SITE.wa) + '>' + icon('whatsapp') + '<span>WhatsApp ' + SITE.phone + '</span></a>' +
              '<a href="mailto:' + SITE.email + '">' + icon('mail') + '<span>' + SITE.email + '</span></a>' +
            '</p>' +
            '<p class="menu-addr">No. 57 ' + FLOOR + ', Jalan Flora 1/9, Taman Pulai Flora, 81300 Skudai, Johor</p>' +
            langToggle() +
            '<a class="btn" href="' + BOOK + '">' + bi('Book an appointment', 'Buat janji temu') + '</a>' +
          '</div>' +
        '</div>' +
      '</dialog>';
  }

  /* ---------- Footer ---------- */
  function footerHTML() {
    var col = function (en, ms, body) {
      return '<div class="foot-col"><h2 class="foot-h">' + bi(en, ms) + '</h2>' + body + '</div>';
    };
    var item = function (attrs, label) { return '<li><a ' + attrs + '>' + label + '</a></li>'; };
    var pages = [
      ['about.html', 'About us', 'Tentang kami'],
      ['doctors.html', 'Our doctors', 'Doktor kami'],
      ['services.html', 'Our services', 'Perkhidmatan kami'],
      ['services.html#packages', 'Health screening packages', 'Pakej saringan kesihatan'],
      ['panels.html', 'Our panels', 'Panel kami'],
      ['partner.html', 'Partner with us', 'Jalin kerjasama dengan kami'],
      ['education.html', 'Education hub', 'Info kesihatan'],
      ['gallery.html', 'Gallery', 'Galeri'],
      ['privacy.html', 'Privacy notice', 'Notis privasi']
    ];

    return '' +
      '<div class="wrap foot-band">' +
        '<div><div class="foot-h foot-name">Klinik VN Medic</div>' +
          '<p class="foot-line">' + bi('Open daily,<br>9 AM – 10 PM.', 'Buka setiap hari,<br>9 pagi – 10 malam.') + '</p>' +
          '<p class="foot-emergency">' + icon('alert') + '<span>' + bi('<strong>Emergency? <a href="tel:999">Call 999</a> now.</strong> Chest pain, trouble breathing, stroke signs, heavy bleeding or fainting: do not wait for WhatsApp.',
            '<strong>Kecemasan? <a href="tel:999">Hubungi 999</a> sekarang.</strong> Sakit dada, sukar bernafas, tanda strok, pendarahan teruk atau pengsan: jangan tunggu WhatsApp.') + '</span></p></div>' +
        '<div class="btns">' +
          '<a class="btn btn-lg" href="' + BOOK + '">' + icon('calendar') + bi('Book an appointment', 'Buat janji temu') + '</a>' +
          '<a class="btn btn-wa btn-lg" ' + ext(SITE.wa) + '>' + icon('whatsapp') + 'WhatsApp <span class="num">' + SITE.phone + '</span></a>' +
        '</div>' +
      '</div>' +
      '<div class="wrap foot-cols">' +
        col('Visit', 'Alamat',
          '<address>No. 57 ' + FLOOR + '<br>Jalan Flora 1/9, Taman Pulai Flora<br>81300 Skudai, Johor</address>' +
          '<ul class="foot-list">' + item(ext(SITE.maps), icon('pin') + '<span>' + bi('Directions (Google Maps)', 'Tunjuk arah (Google Maps)') + '</span>') + '</ul>') +
        col('Contact', 'Hubungi kami',
          '<ul class="foot-list">' +
            item('href="' + SITE.tel + '"', icon('phone') + '<span>' + bi('Call ', 'Telefon ') + '<span class="num">' + SITE.phone + '</span></span>') +
            item(ext(SITE.wa), icon('whatsapp') + '<span>WhatsApp <span class="num">' + SITE.phone + '</span></span>') +
            item('href="mailto:' + SITE.email + '"', icon('mail') + '<span>' + SITE.email + '</span>') +
            item('href="contact.html"', bi('All contact details', 'Semua maklumat hubungan')) +
          '</ul>') +
        col('Hours', 'Waktu operasi',
          '<dl class="foot-hours num">' +
            '<div><dt>' + bi('Daily', 'Setiap hari') + '</dt><dd>' + HOURS + '</dd></div>' +
            '<div><dt>' + bi('Break', 'Rehat') + '</dt><dd>' + bi('2:00 – 3:00 PM', '2.00 – 3.00 petang') + '</dd></div>' +
          '</dl>' +
          '<p class="foot-note">' + HOLIDAY_NOTE + '</p>') +
        col('Clinic', 'Klinik',
          '<ul class="foot-list">' + pages.map(function (p) { return item('href="' + p[0] + '"', bi(p[1], p[2])); }).join('') + '</ul>') +
        col('Follow', 'Ikuti kami',
          '<ul class="foot-list">' + SOCIAL.map(function (s) { return item(ext(SITE.social[s[0]]), icon(s[0]) + s[1]); }).join('') + '</ul>') +
      '</div>' +
      '<div class="wrap foot-base"><p>' + bi('Information on this website is general and is not medical advice. In an emergency, call <a class="num" href="tel:999">999</a>.',
        'Maklumat di laman web ini adalah umum dan bukan nasihat perubatan. Dalam kecemasan, hubungi <a class="num" href="tel:999">999</a>.') + '</p><p>&copy; ' + new Date().getFullYear() + ' VN Medic Sdn. Bhd. · SSM 202501054035 (1655441-U)' +
        (SITE.kkliu ? ' · KKLIU ' + SITE.kkliu : '') + ' · <a href="staff.html">' + bi('Staff login', 'Log masuk staf') + '</a></p><p class="foot-by">' + bi('Website designed and built by', 'Laman web direka dan dibina oleh') +
        ' <a ' + ext('https://amralwaeli.github.io/My_portfolio/') + '>Amr Alwaeli</a></p></div>';
  }

  /* Online booking is on once assets/js/booking-config.js is filled in: CSS then shows the [data-booking="on"] wording. */
  var BK = window.VN_BOOKING;
  if (BK && BK.url && BK.anonKey) document.documentElement.classList.add('has-booking');

  var header = document.getElementById('site-header');
  var footer = document.getElementById('site-footer');
  if (header) { header.className = 'site-header'; header.innerHTML = headerHTML(); }
  if (footer) { footer.className = 'site-footer'; footer.innerHTML = footerHTML(); }

  /* Mobile bottom action bar */
  var bar = document.createElement('nav');
  bar.className = 'actionbar';
  bar.setAttribute('aria-label', 'Quick contact');
  bar.setAttribute('data-ms-aria-label', 'Hubungi klinik');
  bar.innerHTML =
    '<a href="' + SITE.tel + '">' + icon('phone') + bi('Call', 'Telefon') + '</a>' +
    '<a ' + ext(SITE.wa) + '>' + icon('whatsapp') + 'WhatsApp</a>' +
    '<a ' + ext(SITE.maps) + '>' + icon('pin') + bi('Directions', 'Tunjuk arah') + '</a>';
  document.body.appendChild(bar);

  /* Page-level placeholders */
  document.querySelectorAll('[data-icon]').forEach(function (el) { el.outerHTML = icon(el.getAttribute('data-icon')); });
  document.querySelectorAll('[data-socials]').forEach(function (el) { el.innerHTML = socialLinks(); });

  /* Opening-hours table; today's row is marked by updateStatus() */
  var DAYS = [['Monday', 'Isnin'], ['Tuesday', 'Selasa'], ['Wednesday', 'Rabu'], ['Thursday', 'Khamis'],
    ['Friday', 'Jumaat'], ['Saturday', 'Sabtu'], ['Sunday', 'Ahad']];
  document.querySelectorAll('[data-hours]').forEach(function (el) {
    el.innerHTML = '<table class="hours"><caption class="sr-only">' + bi('Opening hours', 'Waktu operasi') + '</caption><tbody>' +
      DAYS.map(function (d, i) {
        return '<tr data-day="' + i + '"><th scope="row">' + bi(d[0], d[1]) +
          '<span class="today-tag">' + bi('Today', 'Hari ini') + '</span></th>' +
          '<td>' + HOURS + '</td></tr>';
      }).join('') +
      '<tr class="hours-break"><th scope="row">' + bi('Break, daily', 'Rehat, setiap hari') + '</th>' +
      '<td>' + bi('2:00 PM – 3:00 PM', '2.00 petang – 3.00 petang') + '</td></tr>' +
      '</tbody></table>' +
      '<p class="hours-note">' + HOLIDAY_NOTE + '</p>';
  });

  /* Google map: nothing is requested from Google until the visitor asks for it */
  document.querySelectorAll('[data-show-map]').forEach(function (b) {
    b.addEventListener('click', function () {
      var map = b.closest('.map').querySelector('iframe');
      map.src = map.getAttribute('data-src');
      map.hidden = false;
      b.parentNode.remove();
      map.focus();
    });
  });

  /* Reading time per article, from the word count of each language */
  var readCache = {};
  document.querySelectorAll('[data-readtime]').forEach(function (el) {
    var id = el.getAttribute('data-readtime');
    var art = document.getElementById(id);
    if (!art) return;
    if (!readCache[id]) {
      var mins = function (lang) {
        var words = Array.prototype.reduce.call(art.querySelectorAll('[lang="' + lang + '"]'), function (n, s) {
          return n + (s.textContent.match(/\S+/g) || []).length;
        }, 0);
        return Math.max(1, Math.round(words / 200));
      };
      readCache[id] = bi(mins('en') + ' min read', mins('ms') + ' minit bacaan');
    }
    el.innerHTML = readCache[id];
  });

  /* ---------- Language ---------- */
  var SWAP_ATTRS = ['placeholder', 'title', 'alt', 'aria-label', 'content'];

  function setLang(lang) {
    var root = document.documentElement;
    root.classList.toggle('lang-ms', lang === 'ms');
    root.lang = lang;
    document.querySelectorAll('[data-ms]').forEach(function (el) {
      if (!el.hasAttribute('data-en')) el.setAttribute('data-en', el.textContent);
      el.textContent = el.getAttribute(lang === 'ms' ? 'data-ms' : 'data-en');
    });
    SWAP_ATTRS.forEach(function (attr) {
      document.querySelectorAll('[data-ms-' + attr + ']').forEach(function (el) {
        if (!el.hasAttribute('data-en-' + attr)) el.setAttribute('data-en-' + attr, el.getAttribute(attr) || '');
        el.setAttribute(attr, el.getAttribute((lang === 'ms' ? 'data-ms-' : 'data-en-') + attr));
      });
    });
    document.querySelectorAll('[data-set-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === lang));
    });
    document.dispatchEvent(new Event('langchange'));
  }

  setLang(currentLang()); // Malay, unless the script in <head> found ?lang=en or a saved choice of English

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set-lang]');
    if (!b) return;
    var lang = b.getAttribute('data-set-lang');
    setLang(lang);
    // Phones show only the other language, so the pressed button has just disappeared: move focus to its partner.
    if (!b.getClientRects().length) b.parentNode.querySelector('[aria-pressed="false"]').focus();
    try {
      localStorage.setItem('vnLang', lang);
      // Keep a ?lang= address in step, or a reload would undo the choice.
      if (/[?&]lang=/.test(location.search)) history.replaceState(null, '', location.href.replace(/([?&]lang=)\w*/, '$1' + lang));
    } catch (err) { /* storage or history blocked */ }
  });

  /* ---------- Live open/closed status + today's row (Malaysia time) ---------- */
  var lastStatus;

  function updateStatus() {
    var now = malaysiaNow();
    var s = clinicNow(now);
    document.documentElement.setAttribute('data-light', s.light);
    var html = bi.apply(null, s.text.map(function (t) {
      return '<span class="status-main">' + t[0] + '</span>' +
        t.slice(1).map(function (d) { return '<span class="status-sub"> · ' + d + '</span>'; }).join('');
    }));
    if (html !== lastStatus) { // only on a real change, so keyboard focus on the 999 link survives the timer
      lastStatus = html;
      document.querySelectorAll('[data-clinic-status]').forEach(function (el) {
        el.setAttribute('data-state', s.state);
        el.innerHTML = html;
      });
    }
    // The "now" mark on an opening-hours bar (9 AM to 10 PM)
    var hour = Number(now.slice(11, 13)) + now.slice(14, 16) / 60;
    document.querySelectorAll('[data-day-bar]').forEach(function (el) {
      el.style.setProperty('--now', ((hour - 9) / 13 * 100).toFixed(2) + '%');
      el.classList.toggle('has-now', s.state !== 'closed');
    });
    var date = now.slice(0, 10);
    var today = (new Date(date).getUTCDay() + 6) % 7;
    document.querySelectorAll('tr[data-day]').forEach(function (tr) {
      // The table shows the usual hours, so no row is "today" on a closed date.
      var on = Number(tr.getAttribute('data-day')) === today && CLOSED_DATES.indexOf(date) === -1;
      tr.classList.toggle('is-today', on);
      if (on) tr.setAttribute('aria-current', 'date'); else tr.removeAttribute('aria-current');
    });
  }
  updateStatus();
  setInterval(updateStatus, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) updateStatus(); });

  /* ---------- Sticky header shadow after scroll ---------- */
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Full-screen menu (native modal <dialog>: focus trap + Esc built in) ---------- */
  var menuDlg = document.getElementById('site-menu');
  var menuBtn = header && header.querySelector('.menu-btn');
  if (menuDlg && menuBtn && typeof menuDlg.showModal === 'function') {
    menuBtn.addEventListener('click', function () { menuDlg.showModal(); });
    menuDlg.querySelector('.menu-close').addEventListener('click', function () { menuDlg.close(); });
    // Watch the open attribute: covers Esc, the close button and links (the 'close' event is not fired by every engine).
    new MutationObserver(function () {
      menuBtn.setAttribute('aria-expanded', String(menuDlg.open));
      if (!menuDlg.open) menuBtn.focus();
    }).observe(menuDlg, { attributes: true, attributeFilter: ['open'] });
    menuDlg.addEventListener('click', function (e) { if (e.target.closest('a[href*="#"], a[aria-current]')) menuDlg.close(); });
    window.matchMedia('(min-width: 1240px)').addEventListener('change', function (m) { if (m.matches && menuDlg.open) menuDlg.close(); });
  }

  /* ---------- Lightbox (native <dialog>) ---------- */
  var lbLinks = Array.prototype.slice.call(document.querySelectorAll('a[data-lightbox]'));
  if (lbLinks.length && typeof HTMLDialogElement === 'function') {
    var dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Image viewer');
    dlg.setAttribute('data-ms-aria-label', 'Paparan gambar');
    dlg.innerHTML =
      '<button type="button" class="lb-btn lb-close">' + icon('x') + '<span class="sr-only">' + bi('Close', 'Tutup') + '</span></button>' +
      '<figure><img src="" alt=""><figcaption aria-live="polite"></figcaption></figure>' +
      '<button type="button" class="lb-btn lb-prev">' + icon('left') + '<span class="sr-only">' + bi('Previous image', 'Gambar sebelumnya') + '</span></button>' +
      '<button type="button" class="lb-btn lb-next">' + icon('right') + '<span class="sr-only">' + bi('Next image', 'Gambar seterusnya') + '</span></button>';
    document.body.appendChild(dlg);
    setLang(currentLang());

    var lbImg = dlg.querySelector('img');
    var lbCap = dlg.querySelector('figcaption');
    var group = [], idx = 0, opener = null;

    var show = function (i) {
      idx = (i + group.length) % group.length;
      var a = group[idx];
      lbImg.src = a.href;
      lbImg.alt = a.querySelector('img').alt;
      lbCap.innerHTML = a.closest('figure').querySelector('figcaption').innerHTML;
    };

    lbLinks.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        opener = a;
        group = lbLinks.filter(function (l) { return l.getAttribute('data-lightbox') === a.getAttribute('data-lightbox'); });
        dlg.querySelector('.lb-prev').hidden = dlg.querySelector('.lb-next').hidden = group.length < 2;
        show(group.indexOf(a));
        dlg.showModal();
      });
    });
    dlg.querySelector('.lb-close').addEventListener('click', function () { dlg.close(); });
    dlg.querySelector('.lb-prev').addEventListener('click', function () { show(idx - 1); });
    dlg.querySelector('.lb-next').addEventListener('click', function () { show(idx + 1); });
    dlg.addEventListener('keydown', function (e) {
      if (group.length < 2) return;
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { if (opener) opener.focus(); });
  }

  /* ---------- Panel directory search ---------- */
  var search = document.getElementById('panel-search');
  if (search) {
    var norm = function (s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-panel]'));
    var empty = document.getElementById('panel-empty');
    var count = document.getElementById('panel-count');
    var filter = function () {
      var q = norm(search.value);
      var n = 0;
      cards.forEach(function (c) {
        var hit = !q || norm(c.textContent + ' ' + c.getAttribute('data-panel')).indexOf(q) !== -1;
        c.hidden = !hit;
        if (hit) n++;
      });
      document.querySelectorAll('[data-panel-group]').forEach(function (g) {
        g.hidden = !g.querySelector('[data-panel]:not([hidden])');
      });
      empty.hidden = n > 0;
      count.innerHTML = bi(n + (n === 1 ? ' panel' : ' panels'), n + ' panel');
    };
    search.addEventListener('input', filter);
    filter();
  }

  /* Shared with forms.js */
  window.VNMedic = { site: SITE, bi: bi, lang: currentLang };
})();
