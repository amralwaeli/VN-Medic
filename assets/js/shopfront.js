/* "The light is on" (index.html hero): lays copies of the entrance photo in depth with CSS 3D.
   The lighting follows html[data-light], set by main.js, through scenes.css alone.
   The plain photo stays for Save-Data, weak phones, old browsers and slow frames. */
(function () {
  var shop = document.querySelector('[data-shopfront]');
  if (!shop || (navigator.connection && navigator.connection.saveData) || navigator.deviceMemory <= 2) return;
  if (!window.CSS || !CSS.supports('width', '1cqw') || !CSS.supports('transform-style', 'preserve-3d')) return;

  var img = shop.querySelector('img');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var cam;

  function turn(x) {                               // x: 0 at the left edge, 1 at the right
    shop.style.setProperty('--yaw', calm.matches ? '' : (5 - 8 * x).toFixed(1) + 'deg');
  }

  function build() {
    shop.style.setProperty('--photo', 'url("' + (img.currentSrc || img.src) + '")');
    cam = document.createElement('div');
    cam.className = 'shop-cam';
    cam.setAttribute('aria-hidden', 'true');
    cam.innerHTML = '<div class="shop-world"><div class="shop-photo shop-room"></div><div class="shop-photo shop-wall"></div>' +
      '<div class="shop-shade"></div><div class="shop-spill"></div><div class="shop-sign">' +
      ['top', 'under', 'left', 'right', 'front'].map(function (f) { return '<i class="shop-' + f + '"></i>'; }).join('') +
      '<b class="shop-halo"></b></div></div>';
    shop.appendChild(cam);
    cam.offsetWidth;                               // commit the first style, so the light fades in
    shop.classList.add('is-lit');

    // Too slow while it fades in? Go back to the photo.
    var n = 0, t0;                                 // the first two frames do not count: they prepare the layers
    requestAnimationFrame(function check(now) {
      if (++n === 3) t0 = now;
      if (n < 4 || now - t0 < 600) requestAnimationFrame(check);
      else if ((now - t0) / (n - 3) > 24) { cam.remove(); shop.classList.remove('is-lit'); }
    });
  }

  // Mouse: the shop turns towards the pointer. Touch: a tap on either side turns it that way.
  function where(e) { var r = shop.getBoundingClientRect(); turn((e.clientX - r.left) / r.width); }
  shop.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') where(e); });
  shop.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') turn(0); });
  shop.addEventListener('click', where);

  function watch() {
    new IntersectionObserver(function (entries, io) {
      if (!entries[entries.length - 1].isIntersecting) return;
      io.disconnect();
      img.decode().then(build, function () {});
    }, { rootMargin: '300px 0px' }).observe(shop);
  }
  if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
})();
