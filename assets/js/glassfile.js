/* "The glass file" (services.html): one glass plate for every test in a screening package.
   All wording lives in the HTML list; the canvas only draws it. Plain WebGL2, no library.
   Otherwise (reduced motion, Save-Data, weak phone, slow frames, no WebGL2) the still picture and full list stay. */
(function () {
  var root = document.querySelector('[data-glassfile]');
  if (!root) return;

  var $ = function (s) { return root.querySelector(s); };
  var doc = document.documentElement;
  var items = [].slice.call(root.querySelectorAll('[data-plate]'));
  var canvas = $('canvas');
  var status = $('[data-gf-status]');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var weak = !!(navigator.connection && navigator.connection.saveData) || navigator.deviceMemory <= 2;
  var near = false;
  var MAX = 21;                                    // slots in the base: package C for women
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
    if (scene) scene.kick();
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
    if (scene) scene.print();
  }

  root.addEventListener('change', function () { rebuild(); });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gf-step]');
    if (b) pick((sel + Number(b.getAttribute('data-gf-step')) + list.length) % list.length);
  });

  /* ---------- Scene ---------- */
  var HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform vec4 P[21]; uniform vec3 size, base; uniform int mode;`;

  var VS = HEAD + `
  layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  uniform mat4 VP;
  out vec3 w, nn; out vec2 uv; flat out int id; flat out vec4 st;
  void main() {
    id = gl_InstanceID; st = P[id]; nn = n; uv = p.xy / size.xy * .5 + .5;
    vec3 q = p;
    if (mode == 0) q = vec3(p.x * 13., -2. * base.y, p.z * 13.);
    if (mode == 1) {                               // plate: leans about its slot, then lifts
      q.y += size.y + st.y;
      float c = cos(st.w), s = sin(st.w);
      q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c);
      nn.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
      q.z += st.x;
    }
    if (mode == 2) q.y -= size.y;
    w = q; gl_Position = VP * vec4(q, 1.);
  }`;

  var FS = HEAD + `
  in vec3 w, nn; in vec2 uv; flat in int id; flat in vec4 st; out vec4 o;
  uniform vec3 eye; uniform float sweep, gap, focus; uniform sampler2D T;
  const float N = 21.;
  const vec3 INK = vec3(.055, .165, .278), TEAL = vec3(.055, .478, .420);

  float pane(vec2 d, vec2 b, float s) { vec2 q = abs(d) - b; return smoothstep(s, -s, max(q.x, q.y)); }

  // What the glass reflects: a white room with a barred window and a strip light; "sweep" slides them.
  vec3 room(vec3 r) {
    float az = atan(r.x, r.z) - sweep, el = asin(clamp(r.y, -1., 1.));
    az = mod(az + 3.14159, 6.28318) - 3.14159;
    vec3 c = mix(vec3(.80, .84, .87), vec3(.95, .97, .98), smoothstep(-.3, .7, el));
    c = mix(c, vec3(.42, .52, .60), smoothstep(.05, -.5, el) * .6);
    float win = pane(vec2(az + .55, el - .42), vec2(.34, .40), .035)
      * (1. - pane(vec2(az + .55, el - .42), vec2(.018, .5), .01))
      * (1. - pane(vec2(az + .55, el - .50), vec2(.5, .014), .01));
    return c + 1.5 * win + 1.15 * pane(vec2(az - .75, el - .55), vec2(.07, .6), .04);
  }

  void main() {
    vec3 V = normalize(eye - w), n = normalize(nn);

    if (mode == 0) {                               // floor: shadow, and a streak of light per plate
      vec2 d = abs(w.xz - vec2(.18, -.12)) - base.xz;
      float sh = 1. - smoothstep(-.25, 1.25, length(max(d, 0.)) + min(max(d.x, d.y), 0.));
      float a = .34 * sh * sh, c = 0., run = w.x - size.x * .9;
      float u = (w.z - run * .42) / gap + (N - 1.) * .5;
      int i0 = int(floor(u));                      // only the two nearest plates can light this point
      if (run > 0.) for (int j = 0; j < 2; j++) {
        int i = i0 + j; if (i < 0 || i > 20) continue;
        c += P[i].z * smoothstep(.55, 0., abs(u - float(i))) * smoothstep(0., .5, run) * smoothstep(2.9 + P[i].y * 1.6, .5, run);
      }
      float ca = min(c, 1.) * .30;
      o = vec4(INK * a * (1. - ca) + vec3(.36, .80, .74) * ca, a * (1. - ca) + ca) * smoothstep(12.5, 8., length(w.xz));
      return;
    }

    vec3 env = room(reflect(-V, n));
    float F = pow(1. - max(dot(n, V), 0.), 5.);

    if (mode == 2) {                               // base: dark metal, one slot per plate
      vec3 c = INK * (.55 + .75 * max(dot(n, normalize(vec3(-.5, .9, .45))), 0.));
      if (n.y > .5) {
        float s = w.z / gap + (N - 1.) * .5, f = abs(fract(s + .5) - .5) * gap;
        float inside = step(-.5, s) * step(s, N - .5) * step(abs(w.x), size.x - .16);
        c = mix(c, INK * .25, smoothstep(.062, .045, f) * inside);
        c += smoothstep(.02, 0., abs(f - .066)) * inside * .10;
      }
      o = vec4(c + env * (.05 + .5 * F) * .9, 1.);
      return;
    }

    if (st.z < .004) discard;
    F = .045 + .955 * F;

    if (max(abs(uv.x - .5), abs(uv.y - .5)) > .5 - .001 || abs(n.x) > .3) { // ground edges
      float g = .5 + .5 * dot(n, normalize(vec3(-.4, .85, .3)));
      vec3 c = mix(TEAL * .62, vec3(.60, .93, .87), pow(g, 2.2)) + max(env - .9, 0.) * .55 + F * .2;
      o = vec4(c, 1.) * .94 * st.z;
      return;
    }
    float e = min(min(uv.x, 1. - uv.x) * size.x, min(uv.y, 1. - uv.y) * size.y) * 2., rim = exp(-e * 9.);
    float ab = .085 + .30 * rim;
    vec3 hi = max(env - .93, 0.) * (.34 - .7 * abs(st.w)), refl = min(env, 1.) * clamp(F * 1.6, 0., 1.) * .35;
    vec3 c = mix(vec3(.62, .86, .83), TEAL, rim * .55) * ab + refl + hi;
    float a = clamp(ab + clamp(F * 1.6, 0., 1.) * .35 + hi.g * .8, 0., 1.);

    // frosted band; only the raised and the front plate show their names, so names never overlap
    vec3 frost = vec3(.975, .985, .985) * (.92 + .08 * dot(n, normalize(vec3(-.3, .5, .8)))) + max(env - .95, 0.) * .05;
    vec4 t = texture(T, vec2(uv.x, (float(id) + clamp((1. - uv.y) / .30, 0., 1.)) / N));
    float raised = 1. - smoothstep(.1, .9, abs(N - 1. - float(id) - focus)), front = step(N - 1.5, float(id));
    t *= nn.z < 0. ? 0. : max(step(.272, 1. - uv.y), max(raised, front));
    frost = frost * (1. - t.a) + t.rgb;
    float band = smoothstep(.700, .704, uv.y);
    o = vec4(mix(c, frost * .95, band), mix(a, .95, band)) * st.z;
  }`;

  function start() {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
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
    ['VP', 'P', 'size', 'base', 'eye', 'mode', 'sweep', 'gap', 'focus'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    /* Box with bevelled edges: 44 triangles. h: half sizes, b: bevel. */
    function box(h, b) {
      var v = [], S = [-1, 1];
      function sub(a, c) { return [a[0] - c[0], a[1] - c[1], a[2] - c[2]]; }
      function tri(a, c, d) {
        var n = norm(cross(sub(c, a), sub(d, a)));
        if (dot(n, a.map(function (k, i) { return (k + c[i] + d[i]) / h[i] / h[i]; })) < 0) { n = n.map(function (k) { return -k; }); var t = c; c = d; d = t; }
        [a, c, d].forEach(function (q) { v.push.apply(v, q.concat(n)); });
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
    function mesh(data) {
      var m = { vao: gl.createVertexArray(), n: data.length / 6 };
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
      return m;
    }

    var PLATE = [1.75, 1, .036];
    var plate = mesh(box(PLATE, .012));
    var floor = mesh([-1, 0, -1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0]);
    var bases = [.3, .5].map(function (gap) {      // phone, wide
      var size = [1.95, .17, (MAX - 1) * gap / 2 + .28];
      return { gap: gap, size: size, mesh: mesh(box(size, .03)) };
    });

    /* ---- camera ---- */
    var base, eye, VP;
    function layout() {
      var W = canvas.clientWidth, H = canvas.clientHeight, narrow = W < 600;
      if (!W) return;
      var dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = W * dpr; canvas.height = H * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
      base = bases[narrow ? 0 : 1];
      var yaw = narrow ? .8 : .92, pitch = narrow ? .46 : .36, dist = 26, ty = narrow ? .95 : .62;
      eye = [dist * Math.sin(yaw) * Math.cos(pitch), ty + dist * Math.sin(pitch), dist * Math.cos(yaw) * Math.cos(pitch)];
      // Half the visible width; the second value keeps short, wide canvases from cropping the top.
      var f = dist / Math.max(narrow ? 4.2 : 8.3, (narrow ? 3.7 : 3.3) * W / H), n = 5, far = 60;
      var z = norm([eye[0], eye[1] - ty, eye[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
      var view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
      var proj = [f, 0, 0, 0, 0, f * W / H, 0, 0, 0, 0, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0];
      VP = new Float32Array(16);
      for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) VP[c * 4 + r] += proj[k * 4 + r] * view[c * 4 + k];
    }

    /* ---- names, printed on one 2D canvas ---- */
    var WIDE = 512, ROW = 88, sheet = document.createElement('canvas'), ink = sheet.getContext('2d'), tex = gl.createTexture(), fonts = false;
    sheet.width = WIDE; sheet.height = MAX * ROW;
    function print() {
      ink.clearRect(0, 0, WIDE, sheet.height);
      list.forEach(function (li, s) {
        var y = (MAX - 1 - s) * ROW;               // plates are drawn back to front
        var name = text(li.querySelector('b')).split(' (')[0], px = 54;
        ink.fillStyle = { a: '#0E2A47', b: '#1F5FAE', c: '#C8202F' }[li.getAttribute('data-group')];
        ink.fillRect(0, y + ROW - 8, WIDE, 8);
        ink.fillStyle = '#0E2A47';
        do { px -= 2; ink.font = '400 ' + px + 'px Newsreader, Georgia, serif'; } while (ink.measureText(name).width * 1.2 > WIDE - 40);
        ink.scale(1.2, 1);                         // the viewing angle narrows the letters
        if (fonts) ink.fillText(name, 18, y + 56);
        ink.resetTransform();
        if (li.hasAttribute('data-if')) {
          ink.strokeStyle = '#4A5A6D'; ink.lineWidth = 3; ink.setLineDash([10, 7]);
          ink.strokeRect(6, y + 6, WIDE - 12, ROW - 20);
        }
      });
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      ['S', 'T'].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); });
      var an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      kick();
    }

    /* ---- movement: springs, and frames only while something moves ---- */
    var HIGH = 2.4, plates = [], raf = 0, last = 0, focus = sel, sweep = -.5, data = new Float32Array(MAX * 4);
    var frames = 0, spent = 0;
    for (var i = 0; i < MAX; i++) plates.push({ y: HIGH, v: 0, a: 0, lean: 0, wait: 0, on: false });

    function kick() {
      var now = performance.now(), fresh = 0;
      plates.forEach(function (p, s) {
        var on = s < list.length;
        if (on && !p.on) { p.y = HIGH; p.v = 0; p.wait = now + 35 * fresh++; }
        p.on = on;
      });
      if (!raf) { last = now; raf = requestAnimationFrame(frame); }
    }

    function frame(now) {
      raf = 0;
      if (scene !== self) return;
      var gone = Math.max(now - last, 1), dt = Math.min(gone / 1000, .033), busy = false;
      last = now;
      // 40 frames may take 24 ms each on average. The first five do not count: they include compiling.
      if (++frames > 5 && frames <= 45 && (spent += Math.min(gone, 100)) > 960) { weak = true; sync(); return; }
      function ease(from, to, rate, eps) {
        if (Math.abs(to - from) < eps) return to;
        busy = true;
        return from + (to - from) * Math.min(1, dt * rate);
      }
      focus = ease(focus, sel, 14, .01);
      sweep = ease(sweep, self.sweep, 8, .002);
      plates.forEach(function (p, s) {
        var k = s - sel, goal = !p.on ? HIGH : k === 0 ? 1.02 : s === self.hover ? .16 : 0;
        // Plates beside the raised one lean away from it, like records in a crate.
        var lean = k && p.on ? Math.max(0, .4 - base.gap * .42 * (Math.abs(k) - 1)) * (k < 0 ? 1 : -1) : 0;
        if (p.on && now < p.wait) busy = true;
        else {
          p.lean = ease(p.lean, lean, 12, .004);
          p.a = ease(p.a, p.on ? 1 : 0, 14, .01);
          var w = p.on ? 15 : 9;
          p.v += (w * w * (goal - p.y) - 2 * w * p.v) * dt; p.y += p.v * dt;
          if (Math.abs(goal - p.y) > .002 || Math.abs(p.v) > .01) busy = true; else { p.y = goal; p.v = 0; }
        }
        data.set([z(s), p.y - .1, p.a, p.lean], (MAX - 1 - s) * 4);
      });
      draw();
      if (busy) raf = requestAnimationFrame(frame);
    }
    function z(s) { return ((MAX - 1) / 2 - s) * base.gap; }

    function pass(mode, m, size, count) {
      gl.uniform1i(U.mode, mode); gl.uniform3fv(U.size, size);
      gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, count);
    }
    function draw() {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(U.VP, false, VP); gl.uniform3fv(U.eye, eye); gl.uniform4fv(U.P, data);
      gl.uniform3fv(U.base, base.size); gl.uniform1f(U.gap, base.gap); gl.uniform1f(U.sweep, sweep); gl.uniform1f(U.focus, focus);
      pass(0, floor, PLATE, 1);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      pass(2, base.mesh, base.size, 1);
      gl.depthMask(false);                         // glass: far faces, then near faces, back to front
      gl.cullFace(gl.FRONT); pass(1, plate, PLATE, MAX);
      gl.cullFace(gl.BACK); pass(1, plate, PLATE, MAX);
      gl.depthMask(true);
      root.classList.add('has-drawn');
    }

    /* Which plate is under this point? Front to back. */
    function hit(x, y) {
      var W = canvas.clientWidth, H = canvas.clientHeight;
      return list.findIndex(function (li, s) {
        var p = plates[s], side = 0;
        var q = [[-1, 0], [1, 0], [1, 2], [-1, 2]].map(function (c) {
          var h = p.y - .1 + c[1], v = [c[0] * PLATE[0], h * Math.cos(p.lean), z(s) + h * Math.sin(p.lean), 1], o = [0, 0, 0, 0];
          for (var r = 0; r < 4; r++) for (var k = 0; k < 4; k++) o[r] += VP[k * 4 + r] * v[k];
          return [(o[0] / o[3] * .5 + .5) * W, (.5 - o[1] / o[3] * .5) * H];
        });
        return q.every(function (a, k) {
          var b = q[(k + 1) % 4], t = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
          if (side && t * side < 0) return false;
          side = t || side;
          return true;
        });
      });
    }

    var self = { kick: kick, print: print, hit: hit, layout: function () { layout(); kick(); }, sweep: -.5, hover: -1 };
    layout();
    print();
    var ready = function () { fonts = true; if (scene === self) print(); };
    document.fonts.load('400 52px Newsreader').then(ready, ready);
    return self;
  }

  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }

  /* Live scene, or still picture and full list? */
  function sync() {
    var ok = !weak && !calm.matches;
    if (!ok) scene = null;
    else if (near && !scene) { scene = start(); if (scene) scene.kick(); }
    root.classList.toggle('is-live', ok && (!near || !!scene));
    if (!scene) root.classList.remove('has-drawn');
  }

  /* ---------- Pointer: tap a plate, or slide sideways to flip. The buttons do the same. ---------- */
  var downX = null, downSel = 0;
  function at(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width]; }
  canvas.addEventListener('pointerdown', function (e) {
    if (!scene || !e.isPrimary) return;
    downX = e.clientX; downSel = sel;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!scene || !e.isPrimary) return;
    var p = at(e);
    if (downX !== null) {
      var n = Math.max(0, Math.min(list.length - 1, downSel + Math.round((downX - e.clientX) / 16)));
      if (n !== sel) pick(n);
    } else {
      scene.hover = scene.hit(p[0], p[1]);
      canvas.style.cursor = scene.hover === -1 ? '' : 'pointer';
    }
    scene.sweep = -.5 + (p[0] / p[2] - .5) * .9;
    scene.kick();
  });
  canvas.addEventListener('pointerup', function (e) {
    if (!scene || downX === null) return;
    var p = at(e), s = Math.abs(e.clientX - downX) < 8 ? scene.hit(p[0], p[1]) : -1;
    downX = null;
    if (s !== -1) pick(s);
  });
  canvas.addEventListener('pointercancel', function () { downX = null; });
  canvas.addEventListener('pointerleave', function () { if (scene) { scene.hover = -1; scene.kick(); } });

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();                            // lets the browser give it back
    scene = null;
    root.classList.remove('is-live', 'has-drawn');
  });
  canvas.addEventListener('webglcontextrestored', sync);
  calm.onchange = sync;
  new MutationObserver(function () { status.textContent = ''; if (scene) scene.print(); }).observe(doc, { attributes: true, attributeFilter: ['class'] });

  /* ---------- Start: after the page has loaded, and just before the scene is in view ---------- */
  rebuild(true);
  sync();
  window.addEventListener('pageshow', function () { rebuild(true); }); // after Back the browser restores the choice without an event
  function watch() {
    new IntersectionObserver(function (entries, io) {
      if (!entries[entries.length - 1].isIntersecting) return;
      io.disconnect();
      near = true;
      sync();
      new ResizeObserver(function () { if (scene) scene.layout(); }).observe(canvas);
    }, { rootMargin: '300px 0px' }).observe(root);
  }
  if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
})();
