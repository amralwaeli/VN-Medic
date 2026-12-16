/* "The light is on" (index.html hero): lays copies of the entrance photo in depth with CSS 3D. Drag to turn it.
   The lighting follows html[data-light], set by main.js, through scenes.css alone.
   Only browsers without CSS 3D or container units keep the plain photo. */
(function () {
  var shop = document.querySelector('[data-shopfront]');
  if (!shop || !window.CSS || !CSS.supports('width', '1cqw') || !CSS.supports('transform-style', 'preserve-3d')) return;

  var img = shop.querySelector('img');
  var MAX = 14, rest = 4, yaw = rest, held = null;

  function turn(deg) {
    yaw = Math.max(-MAX, Math.min(MAX, deg));
    shop.style.setProperty('--yaw', yaw.toFixed(2) + 'deg');
    shop.style.setProperty('--grow', (1 + Math.max(0, Math.abs(yaw) - 5) * .0045).toFixed(4)); // the turned photo must still fill its frame
  }

  function build() {
    shop.style.setProperty('--photo', 'url("' + (img.currentSrc || img.src) + '")');
    var cam = document.createElement('div');
    cam.className = 'shop-cam';
    cam.setAttribute('aria-hidden', 'true');
    cam.innerHTML = '<div class="shop-world"><div class="shop-photo shop-room"></div><div class="shop-photo shop-wall"></div>' +
      '<div class="shop-shade"></div><div class="shop-spill"></div><div class="shop-sign">' +
      ['top', 'under', 'left', 'right', 'front'].map(function (f) { return '<i class="shop-' + f + '"></i>'; }).join('') +
      '<b class="shop-halo"></b></div></div>';
    shop.appendChild(cam);
    cam.offsetWidth;                               // commit the first style, so the light fades in
    shop.classList.add('is-lit');
  }

  // A drag turns the shop and it rests there. Without a button down it leans a little towards the mouse.
  function lean(e) { var r = shop.getBoundingClientRect(); return 4 - 8 * (e.clientX - r.left) / r.width; }
  shop.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || e.button || !shop.classList.contains('is-lit')) return;
    held = { x: e.clientX, yaw: yaw };
    shop.setPointerCapture(e.pointerId);
    shop.classList.add('is-held');
  });
  shop.addEventListener('pointermove', function (e) {
    if (held && e.isPrimary) turn(held.yaw + (e.clientX - held.x) / shop.clientWidth * 50);
    else if (e.pointerType === 'mouse') turn(rest + lean(e));
  });
  function release(e) {
    if (!held) return;
    held = null;
    shop.classList.remove('is-held');
    rest = e.pointerType === 'mouse' ? yaw - lean(e) : yaw;
  }
  shop.addEventListener('pointerup', release);
  shop.addEventListener('pointercancel', release);
  shop.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !held) turn(rest); });

  function watch() {
    new IntersectionObserver(function (entries, io) {
      if (!entries[entries.length - 1].isIntersecting) return;
      io.disconnect();
      img.decode().then(build, function () {});
    }, { rootMargin: '300px 0px' }).observe(shop);
  }
  if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
})();
