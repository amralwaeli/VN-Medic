/* "The glass spiral" (services.html): one glass name plate for every test in a screening package,
   set like the steps of a spiral staircase. Drag to turn it, tap a plate to read about the test.
   All wording lives in the HTML list; the canvas only draws it. Plain WebGL2, no library.
   Slow frames lower the sharpness first. Without WebGL2, or if it stays very slow, the full list shows instead. */
(function () {
  var root = document.querySelector('[data-glassfile]');
  if (!root) return;

  var $ = function (s) { return root.querySelector(s); };
  var doc = document.documentElement;
  var items = [].slice.call(root.querySelectorAll('[data-plate]'));
  var canvas = $('canvas');
  var status = $('[data-gf-status]');
  var near = false, seen = false, failed = false;
  var plan = 'a', sel = 0, list = [], scene = null;

  function text(el) {
    var lang = doc.classList.contains('lang-ms') ? 'ms' : 'en';
    return [].map.call(el.querySelectorAll('[lang="' + lang + '"]'), function (n) { return n.textContent; }).join('. ').replace(/:\./g, ':');
  }

  /* ---------- Choice of package and plate (works without the scene) ---------- */
  function pick(i, silent) {
    sel = i;
    items.forEach(function (li) { li.classList.toggle('is-up', li === list[i]); });
    if (!silent) status.textContent = text(list[i]);
    if (scene) scene.face();
  }

  function rebuild(silent) {
    var before = list;
    plan = $('[name="gf-plan"]:checked').value;
    var key = plan === 'c' ? 'c' + $('[name="gf-sex"]:checked').value : plan;
    list = items.filter(function (li) {
      li.hidden = li.getAttribute('data-plate').split(' ').indexOf(key) === -1;
      return !li.hidden;
    });
    root.querySelectorAll('[data-gf-only]').forEach(function (el) { el.hidden = el.getAttribute('data-gf-only') !== plan; });
    root.querySelectorAll('[data-gf-letter]').forEach(function (el) { el.textContent = plan.toUpperCase(); });
    $('[data-gf-book]').href = 'appointment.html?type=screening' + plan;
    root.setAttribute('data-plan', key);
    // Show the first plate this package adds.
    var first = list.findIndex(function (li) { return before.length && before.indexOf(li) === -1; });
    pick(first === -1 ? Math.min(sel, list.length - 1) : first, silent);
  }

  root.addEventListener('change', function () { rebuild(); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gf-step]');
    if (b) pick((sel + Number(b.getAttribute('data-gf-step')) + list.length) % list.length);
  });

  /* ---------- Scene. The axis is y, the spiral has radius 1, the camera looks along -z. ---------- */
  var HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform vec4 P[${items.length}];                 // each plate: angle, height, distance from the axis, opacity
  uniform float K[${items.length}];                // and its place in the list
  uniform vec4 cam, lens;                          // sin and cos of the tilt, distance, height; scale x, y and shift y
  uniform vec3 size; uniform int mode;`;

  var VS = HEAD + `
  layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  out vec3 w, nn, eye; out vec2 uv; flat out float k, a, side;
  void main() {
    vec4 st = P[gl_InstanceID];
    k = K[gl_InstanceID]; a = st.w; side = n.z; nn = n; uv = p.xy * .5 + .5;
    vec3 q = p * size;
    if (mode == 2) { q = vec3(p.x * size.x, p.z * size.x + size.y, p.y * st.z); nn = n.xzy; } // arm: along z, above the name
    if (mode > 1) {
      float c = cos(st.x), s = sin(st.x);
      if (mode == 3) q.z += st.z;
      q.xz = vec2(q.x * c + q.z * s, q.z * c - q.x * s); q.y += st.y;
      nn.xz = vec2(nn.x * c + nn.z * s, nn.z * c - nn.x * s);
    }
    w = q; eye = vec3(0., cam.w + cam.z * cam.x, cam.z * cam.y);
    q.y -= cam.w;
    float d = cam.z - q.y * cam.x - q.z * cam.y;
    gl_Position = vec4(q.x * lens.x, (q.y * cam.y - q.z * cam.x) * lens.y + lens.z * d, (d - cam.z) * .4 * d, d);
    // Glass holds its box twice: first the faces turned away, then the ones turned to us.
    if (mode == 3 && (dot(nn, eye - w) < 0.) != (gl_VertexID < 132)) gl_Position = vec4(0.);
  }`;

  var FS = HEAD + `
  in vec3 w, nn, eye; in vec2 uv; flat in float k, a, side; out vec4 o;
  uniform vec2 band; uniform float used; uniform sampler2D T;
  const vec3 INK = vec3(.055, .165, .278), TEAL = vec3(.055, .478, .420);

  float pane(vec2 d, vec2 b, float s) { vec2 q = abs(d) - b; return smoothstep(s, -s, max(q.x, q.y)); }

  // What the glass reflects: a white room with a tall barred window and a strip light.
  vec3 room(vec3 r) {
    float az = atan(r.x, r.z), el = r.y;
    vec3 c = mix(vec3(.78, .83, .86), vec3(.95, .97, .98), smoothstep(-.4, .6, el));
    float win = pane(vec2(az + 1.15, el - .1), vec2(.36, .5), .05) * (1. - pane(vec2(az + 1.15, el), vec2(.02, 2.), .012));
    return c + 1.5 * win + 1.1 * pane(vec2(az - .95, el - .1), vec2(.08, .7), .05);
  }

  void main() {
    vec3 V = normalize(eye - w), n = normalize(nn);

    if (mode == 0) {                               // floor: the shadow of the foot, and a wider one of the plates
      float r = length(w.xz), sh = smoothstep(.75, .25, r);
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) / 255.; // no rings in the soft shadow
      o = vec4(INK, 1.) * max(.34 * sh * sh + .10 * smoothstep(1.2, .3, r) - grain, 0.);
      return;
    }
    if (mode < 3) {                                // foot, axis and arms: dark metal
      vec3 env = room(reflect(-V, n));
      float f = pow(1. - max(dot(n, V), 0.), 5.);
      vec3 c = INK * (.45 + .6 * max(dot(n, normalize(vec3(-.5, .8, .5))), 0.)) + env * env * (.12 + .4 * f) * .8;
      float m = mode == 2 ? a * mix(.25, 1., smoothstep(-1., .3, w.z)) : 1.;
      o = vec4(c, 1.) * m;
      return;
    }

    float depth = mix(.34, 1., smoothstep(-1., .3, w.z)) * a; // the far side pales
    if (abs(side) < .99) {                         // ground edges
      vec3 env = room(reflect(-V, n));
      float g = .5 + .5 * dot(n, normalize(vec3(-.4, .85, .3)));
      o = vec4(mix(TEAL * .62, vec3(.58, .87, .81), pow(g, 2.2)) + max(env - .95, 0.) * .25, 1.) * .9 * depth;
      return;
    }
    bool inner = dot(n, V) < 0.;                   // a far plate, seen from inside the spiral
    if (inner) n = -n;
    // A slight bow in the glass lets the window slide across it.
    vec3 env = room(reflect(-V, normalize(n + cross(vec3(0., 1., 0.), n) * (uv.x - .5) * .22)));
    float F = .045 + .955 * pow(1. - max(dot(n, V), 0.), 5.);
    float e = min(min(uv.x, 1. - uv.x) * size.x, min(uv.y, 1. - uv.y) * size.y) * 2., rim = exp(-e * 60.);
    float ab = .10 + .30 * rim, rf = clamp(F * 1.6, 0., 1.) * .35;
    vec3 hi = max(env - .93, 0.) * .34;
    vec3 c = mix(vec3(.62, .86, .83), TEAL, rim * .55) * ab + min(env, 1.) * rf + hi;
    float al = clamp(ab + rf + hi.g * .8, 0., 1.);

    if (side > 0.) {                               // frosted band with the name, never mirrored
      float v = (uv.y - band.x) / (band.y - band.x), f = fwidth(v), g = fwidth(uv.x), x = min(uv.x, 1. - uv.x) - .02;
      float on = smoothstep(0., f, v) * smoothstep(0., f, 1. - v) * smoothstep(0., g, x);
      vec3 frost = vec3(.975, .985, .985) * (.90 + .10 * dot(n, normalize(vec3(-.3, .5, .8)))) + max(env - .95, 0.) * .05;
      vec2 cell = vec2(mod(k, 3.), floor(k / 3.));
      vec4 t = texture(T, (cell + vec2(inner ? 1. - uv.x : uv.x, (1. - clamp(v, 0., 1.)) * used)) / vec2(3., 8.), -.5);
      if (inner) t *= .55;
      frost = frost * (1. - t.a) + t.rgb;
      c = mix(c, frost * .96, on); al = mix(al, .96, on);
    }
    o = vec4(c, al) * depth;
  }`;

  function start() {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl || gl.isContextLost()) return null;

    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var U = {};
    ['P', 'K', 'cam', 'lens', 'size', 'mode', 'band', 'used'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    /* Box with bevelled edges: 44 triangles, corners at ±1. h: half sizes, b: bevel. */
    function box(h, b) {
      var v = [], S = [-1, 1];
      function tri(a, c, d) {
        var n = norm(cross(sub(c, a), sub(d, a)));
        if (dot(n, a.map(function (k, i) { return (k + c[i] + d[i]) / h[i] / h[i]; })) < 0) n = n.map(function (k) { return -k; });
        [a, c, d].forEach(function (q) { v.push(q[0] / h[0], q[1] / h[1], q[2] / h[2], n[0], n[1], n[2]); });
      }
      function quad(a, c, d, e) { tri(a, c, d); tri(a, d, e); }
      function P(axis, s) { return s.map(function (k, i) { return k * (h[i] - (i === axis ? 0 : b)); }); }
      function at(i, x, j, y, k, z) { var r = [0, 0, 0]; r[i] = x; r[j] = y; r[k] = z; return r; }
      [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (a) {
        S.forEach(function (x) {
          var f = function (y, z) { return P(a[0], at(a[0], x, a[1], y, a[2], z)); };
          quad(f(-1, -1), f(1, -1), f(1, 1), f(-1, 1));
          S.forEach(function (y) {
            var c = function (z) { return at(a[0], x, a[1], y, a[2], z); };
            quad(P(a[0], c(-1)), P(a[1], c(-1)), P(a[1], c(1)), P(a[0], c(1)));
          });
        });
      });
      S.forEach(function (x) { S.forEach(function (y) { S.forEach(function (z) { var s = [x, y, z]; tri(P(0, s), P(1, s), P(2, s)); }); }); });
      return v;
    }
    /* A turned piece: the outline [radius, height] goes round the axis. */
    function lathe(line, sides) {
      var v = [], T = 2 * Math.PI / sides;
      for (var i = 1; i < line.length; i++) for (var j = 0; j < sides; j++) {
        var a = line[i - 1], b = line[i], m = norm([a[1] - b[1], b[0] - a[0], 0]);
        [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]].forEach(function (c) {
          var s = Math.sin((j + c[1]) * T), k = Math.cos((j + c[1]) * T);
          v.push(c[0][0] * s, c[0][1], c[0][0] * k, m[0] * s, m[1], m[0] * k);
        });
      }
      return v;
    }
    function mesh(data) {
      var m = { vao: gl.createVertexArray(), n: data.length / 6 };
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
      return m;
    }

    /* Two builds: phone and wide. size: half sizes of a plate. rise: height of one step, per package. */
    var BUILDS = [
      { size: [.47, .200, .013], rise: { a: .34, b: .142, c: .105 }, band: [.07, .86], px: 76 },
      { size: [.47, .150, .013], rise: { a: .16, b: .082, c: .066 }, band: [.08, .84], px: 62 }
    ].map(function (b) { var v = box(b.size, .004); b.mesh = mesh(v.concat(v)); return b; });
    var STEP = Math.PI * 2 / 6, FOOT = .2;
    var floor = mesh([-1, 0, -1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0]);
    var foot = mesh(lathe([[0, .05], [.36, .05], [.375, .035], [.375, 0]], 64)), axis = mesh(lathe([[0, 1], [1, 1], [1, 0]], 24)), arm = mesh(lathe([[0, 1], [1, 1], [1, 0]], 8));

    /* ---- names, printed on one 2D canvas: 3 x 8 cells ---- */
    var CW = 682, CH = 256, sheet = document.createElement('canvas'), ink = sheet.getContext('2d'), tex = gl.createTexture(), fonts = false;
    sheet.width = CW * 3; sheet.height = CH * 8;
    function print() {
      var high = CW * build.size[1] * (build.band[1] - build.band[0]) / build.size[0], room = CW - 84;
      ink.clearRect(0, 0, sheet.width, sheet.height);
      ink.textAlign = 'center'; ink.textBaseline = 'middle';
      items.forEach(function (li, i) {
        var x = i % 3 * CW, y = Math.floor(i / 3) * CH, px = build.px + 2;
        var wide = function (s) { return ink.measureText(s).width; };
        var lines = lay(text(li.querySelector('b')).split(' (')[0]);
        function lay(name) {                       // one line, or the two most equal ones
          var best = [name];
          ink.font = '500 ' + build.px + 'px "IBM Plex Sans", system-ui, sans-serif';
          if (wide(name) > room) name.split(' ').forEach(function (w, k, all) {
            var two = [all.slice(0, k).join(' '), all.slice(k).join(' ')];
            if (k && Math.max(wide(two[0]), wide(two[1])) < Math.max.apply(0, best.map(wide))) best = two;
          });
          return best;
        }
        do { px -= 2; ink.font = '500 ' + px + 'px "IBM Plex Sans", system-ui, sans-serif'; } while (Math.max.apply(0, lines.map(wide)) > room);
        ink.fillStyle = { a: '#0E2A47', b: '#1F5FAE', c: '#C8202F' }[li.getAttribute('data-group')];
        ink.fillRect(x, y + high - 14, CW, 14);
        ink.fillStyle = '#0E2A47';
        if (fonts) lines.forEach(function (s, k) { ink.fillText(s, x + CW / 2, y + (high - 10) / 2 + (k - (lines.length - 1) / 2) * px * 1.1); });
        if (li.hasAttribute('data-if')) {
          ink.strokeStyle = '#4A5A6D'; ink.lineWidth = 4; ink.setLineDash([16, 11]);
          ink.strokeRect(x + 26, y + 12, CW - 52, high - 38);
        }
      });
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      ['S', 'T'].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); });
      var an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.uniform1f(U.used, high / CH);
      kick();
    }

    /* ---- camera: fits the spiral at any tilt ---- */
    var build, W, H, ratio, sharp = 2, DIST = 4.6, fit;
    function pixels(most) {
      ratio = Math.min(devicePixelRatio || 1, most);
      canvas.width = W * ratio; canvas.height = H * ratio;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function layout() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W) return;
      pixels(sharp);
      var b = BUILDS[W < 600 ? 0 : 1];
      if (b !== build) { build = b; print(); }
      kick();
    }
    function aim() {
      var s = Math.sin(tilt.x), c = Math.cos(tilt.x), top = FOOT + size.x, mid = top / 2;
      function up(y, z) { y -= mid; return (y * c - z * s) / (DIST - y * s - z * c); }
      var hi = Math.max(up(top, 1.4), up(top + .06, 0), up(top, -1)), lo = Math.min(up(FOOT, 1.4), up(0, .5)), pad = H * .03;
      var scale = Math.min((H - 2 * pad) / (hi - lo), W * 1.69);
      fit = { s: s, c: c, mid: mid, scale: scale, y: H / 2 + (hi + lo) / 2 * scale };
    }
    function project(v) {                          // the same sums as the vertex shader
      var y = v[1] - fit.mid, d = DIST - y * fit.s - v[2] * fit.c;
      return [W / 2 + v[0] / d * fit.scale, fit.y - (y * fit.c - v[2] * fit.s) / d * fit.scale, d];
    }

    /* ---- movement: springs, and frames only while something moves ---- */
    var raf = 0, last = 0, frames = -3, spent = 0, slow = 0, running = false, rest, order = [], P = new Float32Array(items.length * 4), K = new Float32Array(items.length);
    var turn = { x: seen ? 0 : -2.2, v: 0 }, goal = turn.x, tilt = { x: .16, v: 0 }, rise = { x: 0, v: 0 }, size = { x: 0, v: 0 };
    var plates = items.map(function (li, i) { return { i: i, slot: { x: 0, v: 0 }, out: { x: 0, v: 0 }, push: { x: 0, v: 0 }, up: { x: 0, v: 0 }, a: { x: 0, v: 0 }, wait: 0 }; });

    function height() { return (list.length - 1) * build.rise[plan] + 2 * build.size[1]; }
    function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function face() {                              // turn the chosen plate to the front, the short way round
      if (seen) goal = -sel * STEP + 2 * Math.PI * Math.round((turn.x + sel * STEP) / 2 / Math.PI);
      var now = performance.now(), fresh = 0;
      plates.forEach(function (p) {
        var s = list.indexOf(items[p.i]);
        if (s !== -1 && p.a.x < .01) { p.slot.x = s; p.up.x = .5; p.wait = now + 40 * fresh++; }
      });
      kick();
    }

    function frame(now) {
      raf = 0;
      if (scene !== self) return;
      var gone = Math.max(now - last, 0), dt = gone / 1000, busy = false;
      last = now;
      clearTimeout(rest);
      if (ratio > sharp) pixels(sharp);
      if (running && ++frames > 0) spent += gone;  // the first frames do not count: they include compiling
      if (frames === 8) { pace(spent / 8); frames = spent = 0; if (failed) return; }
      function to(o, aim, w) {                     // a spring without overshoot, exact for any frame time
        var d = o.x - aim, t = (o.v + w * d) * dt, e = Math.exp(-w * dt);
        o.v = (o.v - w * t) * e; o.x = aim + (d + t) * e;
        if (Math.abs(o.x - aim) < .0006 && Math.abs(o.v) < .006) { o.x = aim; o.v = 0; } else busy = true;
      }
      to(turn, goal, 6);
      if (!rise.x) { rise.x = build.rise[plan]; size.x = height(); }
      to(rise, build.rise[plan], 8); to(size, height(), 8);
      plates.forEach(function (p) {
        var s = list.indexOf(items[p.i]), on = s !== -1;
        if (on && now < p.wait) { busy = true; return; }
        if (on) to(p.slot, s, 8);
        to(p.up, on ? 0 : .5, 9); to(p.a, on ? 1 : 0, on ? 9 : 16);
        to(p.out, on && s === sel ? .4 : 0, 10); to(p.push, on && s === self.hover ? .07 : 0, 12);
      });
      draw();
      running = busy;
      if (busy) raf = requestAnimationFrame(frame);
      else if (sharp < 2) rest = setTimeout(function () { if (scene === self) { pixels(2); draw(); } }, 250); // at rest the names are always sharp
    }
    /* Under 28 frames a second: fewer pixels. The full list comes only if the lowest setting still gives under 4. */
    function pace(ms) {
      if (ms > 36 && ratio > .75) { sharp = ratio > 1.5 ? 1.5 : ratio > 1 ? 1 : .75; layout(); }
      else if (ms > 250 && ++slow > 2) { failed = true; sync(); }
    }

    function place(p) {                            // the chosen plate slides out as it comes to the front, so it never leaves the canvas
      var a = turn.x + p.slot.x * STEP, c = Math.max(Math.cos(a), 0);
      return [a, FOOT + build.size[1] + p.slot.x * rise.x + p.up.x, 1 + p.out.x * c * c + p.push.x];
    }
    function at(q, x, y, z) { z += q[2]; return project([x * Math.cos(q[0]) + z * Math.sin(q[0]), q[1] + y, z * Math.cos(q[0]) - x * Math.sin(q[0])]); }

    function pass(mode, m, size, count) {
      gl.uniform1i(U.mode, mode); gl.uniform3fv(U.size, size);
      gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, count);
    }
    function draw() {
      aim();
      order = plates.filter(function (p) { return p.a.x > .004; });
      order.forEach(function (p) { p.q = place(p); p.d = at(p.q, 0, 0, 0)[2]; });
      order.sort(function (a, b) { return b.d - a.d; }); // far to near
      order.forEach(function (p, i) { P.set(p.q, i * 4); P[i * 4 + 3] = p.a.x; K[i] = p.i; });
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
      gl.uniform4fv(U.P, P); gl.uniform1fv(U.K, K); gl.uniform2fv(U.band, build.band);
      gl.uniform4f(U.cam, fit.s, fit.c, DIST, fit.mid);
      gl.uniform4f(U.lens, 2 * fit.scale / W, 2 * fit.scale / H, 1 - 2 * fit.y / H, 0);
      gl.depthMask(false);
      pass(0, floor, [1.4, 0, 1.4], 1);
      gl.depthMask(true);
      pass(1, foot, [1, 1, 1], 1);
      pass(1, axis, [.024, FOOT + size.x + .03, .024], 1);
      pass(2, arm, [.0065, build.size[1] * .87, 0], order.length);
      gl.depthMask(false);
      pass(3, build.mesh, build.size, order.length);
      gl.depthMask(true);
    }

    /* Which plate is drawn at this point? Near to far. */
    function hit(x, y) {
      for (var i = order.length - 1; i >= 0; i--) {
        var p = order[i], s = list.indexOf(items[p.i]), side = 0, h = build.size;
        if (s !== -1 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return at(p.q, c[0] * h[0], c[1] * h[1], h[2]); }).every(function (a, k, q) {
          var b = q[(k + 1) % 4], t = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
          if (side && t * side < 0) return false;
          side = t || side;
          return true;
        })) return s;
      }
      return -1;
    }

    var self = {
      face: face, print: print, layout: layout, hit: hit, hover: -1, kick: kick,
      grab: function () { goal = turn.x; turn.v = tilt.v = 0; return { turn: turn.x, tilt: tilt.x }; },
      drag: function (from, dx, dy) {
        var px = fit.scale / (DIST - 1);           // pixels per radian at the front of the spiral
        goal = turn.x = from.turn + dx / px;
        tilt.x = Math.max(.04, Math.min(.5, from.tilt + dy / px));
        kick();
      },
      let: function (v) { turn.v = v * (DIST - 1) / fit.scale; goal = turn.x + turn.v / 6; kick(); } // glides out
    };
    layout();
    var ready = function () { fonts = true; if (scene === self) print(); };
    document.fonts.load('500 60px "IBM Plex Sans"').then(ready, ready);
    return self;
  }

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }

  /* Live scene, or full list? */
  function sync() {
    root.classList.toggle('is-live', !failed);     // first, because the scene measures its box
    if (failed) scene = null;
    else if (near && !scene) {
      scene = start();
      if (scene) scene.face(); else root.classList.remove('is-live');
    }
  }

  /* ---------- Pointer: drag to turn, tap a plate to choose it. The buttons do the same. ---------- */
  var held = null;
  function spot(e) { var r = canvas.getBoundingClientRect(); return scene.hit(e.clientX - r.left, e.clientY - r.top); }
  function over(e) {
    scene.hover = e.pointerType === 'touch' ? -1 : spot(e);
    canvas.style.cursor = scene.hover === -1 ? '' : 'pointer';
    scene.kick();
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (!scene || !e.isPrimary || e.button) return;
    held = { x: e.clientX, y: e.clientY, from: scene.grab(), far: 0, at: e.clientX, time: e.timeStamp, v: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!scene || !e.isPrimary) return;
    if (!held) { over(e); return; }
    var dx = e.clientX - held.x, dy = e.pointerType === 'touch' ? 0 : e.clientY - held.y, gone = e.timeStamp - held.time;
    held.far = Math.max(held.far, Math.hypot(dx, dy));
    if (gone > 0) { held.v += ((e.clientX - held.at) / gone * 1000 - held.v) * Math.min(1, gone / 40); held.at = e.clientX; held.time = e.timeStamp; }
    scene.hover = -1;
    canvas.style.cursor = 'grabbing';
    scene.drag(held.from, dx, dy);
  });
  function release(e) {
    if (!held) return;
    var h = held, s;
    held = null;
    if (!scene) return;
    if (e.type === 'pointerup') {
      s = h.far < 8 ? spot(e) : -1;
      if (s !== -1) pick(s);
      else if (h.far >= 8 && e.timeStamp - h.time < 60) scene.let(h.v);
    }
    over(e);
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', function () { if (scene && !held) { scene.hover = -1; scene.kick(); } });

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();                            // lets the browser give it back
    scene = null;
    root.classList.remove('is-live');
  });
  canvas.addEventListener('webglcontextrestored', sync);
  new MutationObserver(function () { status.textContent = ''; if (scene) scene.print(); }).observe(doc, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Start: after the page has loaded, and just before the scene is in view ---------- */
  rebuild(true);
  sync();
  window.addEventListener('pageshow', function () { rebuild(true); }); // after Back the browser restores the choice without an event
  function when(options, go) {
    new IntersectionObserver(function (entries, io) {
      if (entries[entries.length - 1].isIntersecting) { io.disconnect(); go(); }
    }, options).observe(canvas);
  }
  function watch() {
    when({ rootMargin: '300px 0px' }, function () {
      near = true;
      sync();
      new ResizeObserver(function () { if (scene) scene.layout(); }).observe(canvas);
    });
    when({ threshold: .5 }, function () { seen = true; if (scene) scene.face(); }); // the entrance: it turns to the front
  }
  if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
})();
