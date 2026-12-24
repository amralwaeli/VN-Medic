/* "The glass file" (services.html): one glass plate for every test in a screening package, in a dark base.
   It sways slowly by itself. Drag to turn it. Tap a plate and it comes out, facing you, with what the test looks for.
   All wording lives in the HTML list; the canvas only draws it. Plain WebGL2, no library.
   Slow frames lower the sharpness first, then stop the sway. Without WebGL2 the full list shows instead. */
(function () {
  var root = document.querySelector('[data-glassfile]');
  if (!root) return;

  var $ = function (s) { return root.querySelector(s); };
  var doc = document.documentElement;
  var items = [].slice.call(root.querySelectorAll('[data-plate]'));
  var canvas = $('canvas');
  var status = $('[data-gf-status]');
  var near = false, seen = false, shown = false;
  var plan = 'a', sel = -1, list = [], scene = null; // sel: the plate that is out, -1 for none

  function text(el) {
    var lang = doc.classList.contains('lang-ms') ? 'ms' : 'en';
    return [].map.call(el.querySelectorAll('[lang="' + lang + '"]'), function (n) { return n.textContent; }).join('. ').replace(/:\./g, ':');
  }

  /* ---------- Choice of package and plate (works without the scene) ---------- */
  function pick(i, silent) {
    sel = i;
    items.forEach(function (li) { li.classList.toggle('is-up', li === list[i]); });
    if (!silent && i !== -1) status.textContent = text(list[i]);
    if (scene) scene.kick();
  }

  function rebuild(silent) {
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
    pick(-1, silent);
    if (scene) scene.fill();
  }

  root.addEventListener('change', function () { rebuild(); });
  // the price buttons at the top of the page open their own package
  document.querySelectorAll('[data-gf-pick]').forEach(function (a) {
    a.addEventListener('click', function () { $('[name="gf-plan"][value="' + a.getAttribute('data-gf-pick') + '"]').checked = true; rebuild(); });
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-gf-step]');
    var step = b && Number(b.getAttribute('data-gf-step'));
    if (b) pick(sel === -1 ? (step > 0 ? 0 : list.length - 1) : (sel + step + list.length) % list.length);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sel !== -1) pick(-1); });

  /* ---------- Scene. The plates stand along z and the rack turns about y. The camera looks along -z. ---------- */
  var HEAD = `#version 300 es
  precision highp float; precision highp int;
  uniform vec4 P[${items.length}];                 // each plate: place, height, opacity, strength of its name
  uniform float K[${items.length}];                // and its number in the list
  uniform float O[${items.length}];                // and how far it is out of the rack: 0 in its slot, 1 in front of the viewer
  uniform vec4 cam, lens;                          // sin and cos of the tilt, distance, sin of the turn; scale x, y, shift y, cos of the turn
  uniform vec3 size, row, front; uniform int mode; // row: gap between the slots, place of the first one, how many; front: where a plate floats`;

  var VS = HEAD + `
  layout(location=0) in vec3 p; layout(location=1) in vec3 n;
  out vec3 w, l, nn, eye; out vec2 uv; flat out float k, fly; flat out vec3 st;
  vec3 turned(vec3 v) { return vec3(v.x * lens.w + v.z * cam.w, v.y, v.z * lens.w - v.x * cam.w); }
  vec3 spin(vec3 v, float a, float f) {            // lean back by f, then turn by a
    v = vec3(v.x, v.y * cos(f) - v.z * sin(f), v.y * sin(f) + v.z * cos(f));
    return vec3(v.x * cos(a) + v.z * sin(a), v.y, v.z * cos(a) - v.x * sin(a));
  }
  void main() {
    vec4 o = P[gl_InstanceID];
    k = K[gl_InstanceID]; fly = O[gl_InstanceID]; st = vec3(o.zw, n.z); uv = p.xy * .5 + .5;
    l = p * size;
    if (mode != 2) l.y -= size.y;
    if (mode == 0) l.y = -.34;
    w = turned(l); nn = turned(n);
    if (mode == 2) {                               // on its way out it stops turning with the rack and faces the camera
      float a = atan(cam.w, lens.w) * (1. - fly), f = -atan(cam.x, cam.y) * fly;
      w = spin(l, a, f) + mix(turned(vec3(0., size.y + o.y, o.x)), front, fly); nn = spin(n, a, f);
    }
    eye = vec3(0., 1. + cam.z * cam.x, cam.z * cam.y);
    vec3 q = w - vec3(0., 1., 0.);
    float d = cam.z - q.y * cam.x - q.z * cam.y;
    gl_Position = vec4(q.x * lens.x, (q.y * cam.y - q.z * cam.x) * lens.y + lens.z * d, (d - cam.z) * .04 * d, d);
    // Glass holds its box twice: first the faces turned away, then the ones turned to us.
    if (mode == 2 && (dot(nn, eye - w) < 0.) != (gl_VertexID < 132)) gl_Position = vec4(0.);
  }`;

  var FS = HEAD + `
  in vec3 w, l, nn, eye; in vec2 uv; flat in float k, fly; flat in vec3 st; out vec4 o;
  uniform vec3 base; uniform float pick; uniform sampler2D T, C;
  const vec3 INK = vec3(.055, .165, .278), TEAL = vec3(.055, .478, .420);

  float pane(vec2 d, vec2 b, float s) { vec2 q = abs(d) - b; return smoothstep(s, -s, max(q.x, q.y)); }

  // What the glass reflects: a white room with a tall window and a strip light.
  vec3 room(vec3 r) {
    float az = atan(r.x, r.z), el = r.y;
    vec3 c = mix(vec3(.80, .84, .87), vec3(.95, .97, .98), smoothstep(-.3, .7, el));
    return c + 1.5 * pane(vec2(az + 1.15, el), vec2(.36, .8), .12) + 1.1 * pane(vec2(az - .95, el), vec2(.08, .8), .05);
  }

  void main() {
    vec3 V = normalize(eye - w), n = normalize(nn);

    if (mode == 0) {                               // floor: the shadow of the base, always on the same side of the room
      vec2 d = abs(l.xz - vec2(.18 * lens.w + .12 * cam.w, .18 * cam.w - .12 * lens.w)) - base.xz;
      float sh = 1. - smoothstep(-.25, 1.1, length(max(d, 0.)) + min(max(d.x, d.y), 0.));
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) / 255.; // no rings in the soft shadow
      o = vec4(INK, 1.) * max(.36 * sh * sh - grain, 0.);
      return;
    }

    float F = pow(1. - max(dot(n, V), 0.), 5.);
    bool face = mode == 2 && abs(st.z) > .99, back = face && dot(n, V) < 0.; // back: seen through the glass
    if (back) n = -n;
    // A slight bow in the glass lets the window slide across it.
    vec3 env = room(reflect(-V, face ? normalize(n + cross(vec3(0., 1., 0.), n) * (uv.x - .5) * .22) : n));

    if (mode == 1) {                               // base: dark metal, one slot per plate
      vec3 c = INK * (.55 + .85 * max(dot(n, normalize(vec3(-.5, .9, .45))), 0.));
      if (l.y > -.001) {
        float s = (row.y - l.z) / row.x, f = abs(fract(s + .5) - .5) * row.x;
        float inside = step(-.5, s) * step(s, row.z - .5) * step(abs(l.x), size.x - .16);
        c = mix(c, INK * .25, smoothstep(.062, .045, f) * inside);
        c += smoothstep(.02, 0., abs(f - .066)) * inside * .10;
      }
      o = vec4(c + env * (.05 + .5 * F) * .9, 1.);
      return;
    }

    if (!face) {                                   // ground edges
      float g = .5 + .5 * dot(n, normalize(vec3(-.4, .85, .3)));
      o = vec4(mix(TEAL * .68, vec3(.58, .91, .86), pow(g, 2.2)) + max(env - .95, 0.) * .3, 1.) * .94 * st.x;
      return;
    }
    F = clamp((.045 + .955 * F) * 1.6, 0., 1.) * .35;
    float e = min(min(uv.x, 1. - uv.x) * size.x, min(uv.y, 1. - uv.y) * size.y) * 2., rim = exp(-e * 9.);
    vec3 hi = max(env - .93, 0.) * .09;
    float deep = (uv.x + 1. - uv.y) * .5, ab = .07 + .25 * rim; // the glass is greener towards the lower corner
    vec3 tint = mix(vec3(.62, .86, .83), TEAL, rim * .55);
    if (st.z > 0.) { ab += .22; tint = mix(vec3(.64, .84, .81), vec3(.17, .55, .50), max(deep, rim * .6)); }
    vec3 c = tint * ab + min(env, 1.) * F + hi;
    float a = clamp(ab + F + hi.g * .8, 0., 1.);

    if (st.z > 0.) {                               // frosted band with the name, never mirrored; out of the rack the whole plate frosts over
      float v = (uv.y - .7) / .3, x = min(uv.x, 1. - uv.x) - .005 - fwidth(uv.x), u = back ? 1. - uv.x : uv.x;
      float on = smoothstep(0., fwidth(uv.y), uv.y - mix(.7, .012, fly)) * smoothstep(0., fwidth(uv.x), x);
      vec2 cell = vec2(mod(k, 2.), floor(k / 2.));
      vec4 t = texture(T, (cell + vec2(u, 1. - clamp(v, 0., 1.))) / vec2(2., 12.), -.5) * step(0., v);
      t *= max(st.y, step(v, .12));                // the colour bar always shows
      if (abs(k - pick) < .5) t = mix(t, texture(C, vec2(u, 1. - uv.y)), smoothstep(.5, .9, fly)); // name and description, printed at screen size
      vec3 frost = vec3(.965, .976, .976) * (.95 + .05 * dot(n, normalize(vec3(-.3, .5, .8)))) + max(env - .95, 0.) * .05;
      float op = mix(.96, 1., fly);                // out of the rack nothing shows through
      c = mix(c, (frost * (1. - t.a) + t.rgb) * op, on); a = mix(a, op, on);
    }
    o = vec4(c, a) * st.x;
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
    ['P', 'K', 'O', 'cam', 'lens', 'size', 'row', 'front', 'mode', 'base', 'pick', 'C'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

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
    function mesh(data) {
      var m = { vao: gl.createVertexArray(), n: data.length / 6 };
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
      return m;
    }

    /* Two views: phone and wide. gap: between two plates, per package. */
    var VIEWS = [
      { turn: -.5, tilt: .64, gap: { a: .48, b: .26, c: .235 }, px: 108, wide: .9 },
      { turn: -.85, tilt: .64, gap: { a: .52, b: .42, c: .38 }, px: 86, wide: 1.14 }
    ];
    var PLATE = [1.75, 1, .036], SINK = .1, HIGH = 2.4, UP = 1.02, SWAY = .22, DIST = 24;
    var v = box(PLATE, .012), plate = mesh(v.concat(v)), foot = mesh(box([1.95, .17, 2], .03));
    var floor = mesh([-1, 0, -1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0]);

    /* ---- names, printed on one 2D canvas: 2 x 12 cells ---- */
    var CW = 1024, CH = 170, sheet = document.createElement('canvas'), ink = sheet.getContext('2d'), tex = gl.createTexture(), fonts = false;
    sheet.width = CW * 2; sheet.height = CH * 12;
    function print() {
      ink.clearRect(0, 0, sheet.width, sheet.height);
      ink.textAlign = 'center';
      ink.font = '600 ' + view.px + 'px Figtree, sans-serif';
      items.forEach(function (li, i) {
        var x = i % 2 * CW, y = Math.floor(i / 2) * CH, name = text(li.querySelector('b')).split(' (')[0];
        ink.fillStyle = { a: '#0E2A47', b: '#1F5FAE', c: '#C8202F' }[li.getAttribute('data-group')];
        ink.fillRect(x, y + CH - 13, CW, 13);
        ink.fillStyle = '#0E2A47';
        ink.setTransform(Math.min(view.wide, (CW - 60) / ink.measureText(name).width), 0, 0, 1, x + CW / 2, y + 10 + view.px * .72); // "wide" makes up for the viewing angle
        if (fonts) ink.fillText(name, 0, 0);
        ink.resetTransform();
        if (li.hasAttribute('data-if')) {
          ink.strokeStyle = '#4A5A6D'; ink.lineWidth = 4; ink.setLineDash([16, 11]);
          ink.strokeRect(x + 14, y + 8, CW - 28, CH - 30);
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
      kick();
    }

    /* ---- the plate that is out: its name and what the test looks for, printed 1:1 for its size on screen ---- */
    var board = document.createElement('canvas'), pen = board.getContext('2d'), face = gl.createTexture(), printed = '';
    gl.uniform1i(U.C, 1);
    function lines(words, font, room) {
      pen.font = font;
      return words.reduce(function (a, w) {
        var l = a.length - 1;
        if (l >= 0 && pen.measureText(a[l] + ' ' + w).width <= room) a[l] += ' ' + w; else a.push(w);
        return a;
      }, []);
    }
    function card(li, pw, ph) {
      var r = Math.min(devicePixelRatio || 1, 2, 2048 / pw), pad = Math.max(12, pw * .05), room = pw - 2 * pad, band = ph * .3;
      var sans = getComputedStyle(root).fontFamily, ns = Math.max(15, pw / 22), ds = Math.max(13.5, pw / 36);
      var name = text(li.querySelector('b')), note = li.querySelector('.gf-if');
      var body = (note ? text(note) + '. ' : '') + text(li.querySelector('.gf-what')), n, d;
      for (;;) {                                   // the largest type that fits
        n = lines(name.split(' '), '700 ' + ns + 'px Figtree, sans-serif', room);
        d = lines(body.split(' '), '400 ' + ds + 'px ' + sans, room);
        if ((n.length * ns * 1.15 < band * .86 && d.length * ds * 1.4 < ph - band - pad * 1.3) || ds < 11) break;
        ns *= .94; ds *= .94;
      }
      var m = pw * .08, top = band + pad * .6;     // then the largest description, up to .7 of the name, that fits with 8% margins, centred under the rule
      for (var z = Math.max(ns * .7, ds); ; z = Math.max(ds, z * .96)) {
        var t = lines(body.split(' '), '400 ' + z + 'px ' + sans, pw - 2 * m);
        if (t.length * z * 1.4 <= ph - band - 2 * m) { ds = z; d = t; pad = m; top = band + (ph - band - t.length * z * 1.4) / 2 + z * .2; break; }
        if (z === ds) break;
      }
      board.width = Math.round(pw * r); board.height = Math.round(ph * r);
      pen.setTransform(r, 0, 0, r, 0, 0);
      pen.fillStyle = { a: '#0E2A47', b: '#1F5FAE', c: '#C8202F' }[li.getAttribute('data-group')];
      pen.fillRect(0, band - band * .076, pw, band * .076);
      pen.fillStyle = '#0E2A47'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      pen.font = '700 ' + ns + 'px Figtree, sans-serif';
      n.forEach(function (l, i) { pen.fillText(l, pw / 2, band * .46 + (i - (n.length - 1) / 2) * ns * 1.15); });
      pen.textAlign = 'left'; pen.textBaseline = 'top';
      pen.font = '400 ' + ds + 'px ' + sans;
      d.forEach(function (l, i) { pen.fillText(l, pad, top + i * ds * 1.4); });
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, face);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, board);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      ['S', 'T'].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); });
      gl.activeTexture(gl.TEXTURE0);
    }

    /* ---- camera ---- */
    var view, W, H, ratio, sharp = 2, sin, cos, s, c;
    function pixels(most) {
      ratio = Math.min(devicePixelRatio || 1, most);
      canvas.width = W * ratio; canvas.height = H * ratio;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function layout() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W) return;
      pixels(sharp);
      var now = VIEWS[W < 600 ? 0 : 1];
      if (now !== view) { view = now; turn.x = goal = view.turn; tilt.x = view.tilt; gap.x = view.gap[plan]; print(); }
      zoom.x = 0;                                  // frame it at once
      kick();
    }
    function look(a) { sin = Math.sin(a); cos = Math.cos(a); s = Math.sin(tilt.x); c = Math.cos(tilt.x); }
    function turned(x, y, z) { return [x * cos + z * sin, y, z * cos - x * sin]; }
    function depth(v) { return DIST - (v[1] - 1) * s - v[2] * c; }
    function flat(v) { var d = depth(v); return [v[0] / d, ((v[1] - 1) * c - v[2] * s) / d]; } // the same sums as the vertex shader, before scaling
    function project(v) { var p = flat(v); return [W / 2 + p[0] * zoom.x * W, (shift.x - p[1] * zoom.x * W / H) * H]; }
    /* A point of a plate (x, y from its centre), in the room: in its slot, out in front of the camera, or on its way. */
    function pose(p, x, y) {
      var t = p.out.x, a = Math.atan2(sin, cos) * (1 - t), f = -tilt.x * t, h = 1 + p.y.x - SINK, o = z(p);
      var l = y * Math.sin(f); y *= Math.cos(f);
      return [x * Math.cos(a) + l * Math.sin(a) + o * sin * (1 - t) + front[0] * t, y + h * (1 - t) + front[1] * t, l * Math.cos(a) - x * Math.sin(a) + o * cos * (1 - t) + front[2] * t];
    }
    /* The scale and height that show the whole package through the whole sway. */
    function frameAll() {
      var x = 0, lo = 9, hi = -9, half = long();
      [-SWAY, SWAY].forEach(function (a) {
        look(turn.x + a);
        [-1, 1].forEach(function (i) { [[-.7, half], [-.7, -half], [1.9, half], [1.9, -half]].forEach(function (q) {
          var p = flat(turned(i * 1.95, q[0], q[1]));
          x = Math.max(x, Math.abs(p[0])); lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]);
        }); });
      });
      var scale = Math.min(.93 * H / W / (hi - lo), .445 / x);
      return [scale, .5 + (hi + lo) / 2 * scale * W / H];
    }

    /* ---- movement: springs, a slow sway, and frames only while something moves ---- */
    var raf = 0, last = 0, frames = -3, late = 0, stuck = 0, running = false, rest, wake, swaying = true, tired = false, order = [], mouse = null;
    var P = new Float32Array(items.length * 4), K = new Float32Array(items.length), O = new Float32Array(items.length), front = [0, 0, 0];
    function spring() { return { x: 0, v: 0 }; }
    var turn = spring(), goal = 0, tilt = spring(), gap = spring(), count = spring(), zoom = spring(), shift = spring(), sway = spring(), phase = 0;
    var plates = items.map(function (li, i) { return { i: i, slot: spring(), y: spring(), a: spring(), name: spring(), out: spring(), wait: 0, on: false }; });
    count.x = list.length;

    function first() { return (count.x - 1) / 2 * gap.x; }
    function long() { return first() + .28; }      // half the base
    function kick() { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function fill() {                              // plates drop into their slots, or leave
      var now = performance.now(), fresh = 0;
      plates.forEach(function (p) {
        var at = list.indexOf(items[p.i]), on = shown && at !== -1;
        if (on && !p.on && p.a.x < .01) { p.slot.x = at; p.y.x = HIGH; p.wait = now + 35 * fresh++; }
        p.on = on;
      });
      kick();
    }

    function frame(now) {
      raf = 0;
      if (scene !== self || !seen || !W) return;
      var gone = Math.max(now - last, 0), dt = gone / 1000, busy = false;
      last = now;
      clearTimeout(rest);
      if (ratio > sharp) pixels(sharp);
      if (running && ++frames > 0) { late += gone > 36; stuck += gone > 250; } // the first frames do not count: they include compiling
      if (frames === 16) { pace(); frames = late = stuck = 0; }
      function to(o, aim, w) {                     // a spring without overshoot, exact for any frame time
        var d = o.x - aim, t = (o.v + w * d) * dt, e = Math.exp(-w * dt);
        o.v = (o.v - w * t) * e; o.x = aim + (d + t) * e;
        if (Math.abs(o.x - aim) < .0006 && Math.abs(o.v) < .006) { o.x = aim; o.v = 0; } else busy = true;
      }
      to(turn, goal, 6); to(gap, view.gap[plan], 7); to(count, list.length, 7); to(sway, swaying && shown ? SWAY : 0, 1.6);
      phase += Math.min(dt, .1) * 2 * Math.PI / 9; // one swing takes 9 seconds
      if (!zoom.x) { var f = frameAll(); zoom.x = f[0]; shift.x = f[1]; }
      var want = frameAll();
      to(zoom, want[0], 5); to(shift, want[1], 5);
      look(turn.x + sway.x * Math.sin(phase));
      // The plate that is out floats square to the camera, in the middle of the canvas, as large as the canvas allows.
      var pw = Math.min(W * .9, 240 + W * .25, H * .78 * 1.75), d = zoom.x * W * 3.5 / pw, m = DIST - d, up = (shift.x - .5) * H * 3.5 / pw;
      front = [0, 1 + m * s + up * c, m * c - up * s];
      var key = [sel, pw, H, doc.className, fonts].join();
      if (sel !== -1 && key !== printed) { card(list[sel], pw, pw / 1.75); printed = key; }
      var under = mouse ? hit(mouse[0], mouse[1]) : -1;
      canvas.style.cursor = held ? 'grabbing' : under === -1 ? '' : 'pointer';
      // How much of a name the plate in front leaves free.
      var free = gap.x * s / Math.max(Math.abs(cos), .2) / (view.px * .85 * .6 / CH * c), peek = Math.max(0, Math.min(1, (free - .8) / .2));
      var lead = list[cos > 0 ? 0 : list.length - 1];
      plates.forEach(function (p) {
        var at = list.indexOf(items[p.i]), out = p.on && at === sel;
        if (p.on && now < p.wait) { busy = true; return; }
        if (p.on) to(p.slot, at, 8);
        to(p.out, out ? 1 : 0, 9);
        to(p.y, !p.on ? HIGH : out || p.out.x > .2 ? UP : 0, p.on ? 13 : 9); to(p.a, p.on ? 1 : 0, 14); // up out of the slot first, and back down last
        to(p.name, out || p.out.x > .01 || items[p.i] === lead ? 1 : peek, 12);
      });
      draw();
      running = busy = busy || (swaying && shown);
      if (busy) raf = requestAnimationFrame(frame);
      else if (sharp < 2) rest = setTimeout(function () { if (scene === self) { pixels(2); draw(); } }, 250); // at rest the names are always sharp
    }
    /* Most frames under 28 a second: fewer pixels. Still under 4 at the lowest setting: it moves only by hand. */
    function pace() {
      if (late > 10 && ratio > .75) { sharp = ratio > 1.5 ? 1.5 : ratio > 1 ? 1 : .75; pixels(sharp); }
      else if (stuck > 10) { tired = true; swaying = false; }
    }

    function z(p) { return first() - p.slot.x * gap.x; }
    function pass(mode, m, size, n) {
      gl.uniform1i(U.mode, mode); gl.uniform3fv(U.size, size);
      gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n);
    }
    function draw() {
      var base = [1.95, .17, long()];
      order = plates.filter(function (p) { return p.a.x > .004; });
      order.forEach(function (p) { p.d = depth(pose(p, 0, 0)); });
      order.sort(function (a, b) { return b.d - a.d; }); // far to near
      order.forEach(function (p, i) { P.set([z(p), p.y.x - SINK, p.a.x, p.name.x], i * 4); K[i] = p.i; O[i] = p.out.x; });
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
      gl.uniform4fv(U.P, P); gl.uniform1fv(U.K, K); gl.uniform1fv(U.O, O); gl.uniform3fv(U.front, front);
      gl.uniform1f(U.pick, sel === -1 ? -9 : items.indexOf(list[sel]));
      gl.uniform4f(U.cam, s, c, DIST, sin);
      gl.uniform4f(U.lens, 2 * zoom.x, 2 * zoom.x * W / H, 1 - 2 * shift.x, cos);
      gl.uniform3f(U.row, gap.x, first(), count.x); gl.uniform3fv(U.base, base);
      gl.depthMask(false);
      pass(0, floor, [base[0] + 2, 0, base[2] + 2], 1);
      gl.depthMask(true);
      pass(1, foot, base, 1);
      gl.depthMask(false);
      pass(2, plate, PLATE, order.length);
      gl.depthMask(true);
    }

    /* Which plate is drawn at this point? Near to far. */
    function hit(x, y) {
      for (var i = order.length - 1; i >= 0; i--) {
        var p = order[i], at = list.indexOf(items[p.i]), side = 0;
        if (at !== -1 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (q) { return project(pose(p, q[0] * PLATE[0], q[1])); }).every(function (a, k, q) {
          var b = q[(k + 1) % 4], t = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
          if (side && t * side < 0) return false;
          side = t || side;
          return true;
        })) return at;
      }
      return -1;
    }

    function radius() { return Math.hypot(1.95, long()) * zoom.x * W / DIST; } // pixels per radian at the near corner
    var self = {
      kick: kick, fill: fill, print: print, layout: layout, hit: hit,
      enter: function () { turn.x = goal - .5; fill(); }, // the plates drop in while the rack turns to its place
      hover: function (at) { mouse = at; kick(); },
      grab: function () {                          // stops where it is
        clearTimeout(wake);
        swaying = false;
        goal = turn.x += sway.x * Math.sin(phase);
        turn.v = sway.x = sway.v = 0;
        return { turn: turn.x, tilt: tilt.x };
      },
      drag: function (from, dx, dy) {
        goal = turn.x = from.turn + dx / radius();
        tilt.x = Math.max(.2, Math.min(.95, from.tilt + dy / radius()));
        kick();
      },
      let: function (v) {                          // glides out, and sways on after a rest
        turn.v = v / radius(); goal = turn.x + turn.v / 6;
        wake = setTimeout(function () { phase = 0; swaying = !tired; kick(); }, 6000);
        kick();
      }
    };
    layout();
    var ready = function () { fonts = true; if (scene === self) print(); };
    Promise.all(['400', '600', '700'].map(function (w) { return document.fonts.load(w + ' 60px Figtree'); })).then(ready, ready);
    return self;
  }

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }

  /* Live scene, or full list? */
  function sync() {
    root.classList.add('is-live');                 // first, because the scene measures its box
    if (near && !scene) {
      scene = start();
      if (scene) scene.fill(); else root.classList.remove('is-live');
    }
  }

  /* ---------- Pointer: drag to turn, tap a plate to choose it. The buttons do the same. ---------- */
  var held = null;
  function spot(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  canvas.addEventListener('pointerdown', function (e) {
    if (!scene || !e.isPrimary || e.button) return;
    held = { x: e.clientX, y: e.clientY, from: scene.grab(), far: 0, at: e.clientX, time: e.timeStamp, v: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!scene || !e.isPrimary) return;
    if (!held) { if (e.pointerType !== 'touch') scene.hover(spot(e)); return; }
    var dx = e.clientX - held.x, dy = e.pointerType === 'touch' ? 0 : e.clientY - held.y, gone = e.timeStamp - held.time;
    held.far = Math.max(held.far, Math.hypot(dx, dy));
    if (gone > 0) { held.v += ((e.clientX - held.at) / gone * 1000 - held.v) * Math.min(1, gone / 40); held.at = e.clientX; held.time = e.timeStamp; }
    scene.hover(null);
    scene.drag(held.from, dx, dy);
  });
  function release(e) {
    if (!held) return;
    var h = held, p = spot(e), i;
    held = null;
    if (!scene) return;
    scene.let(h.far >= 8 && e.timeStamp - h.time < 60 ? h.v : 0);
    if (e.type !== 'pointerup' || h.far >= 8) return;
    i = scene.hit(p[0], p[1]);                     // the plate that is out goes back; another one swaps with it; empty space puts it back
    pick(i === sel ? -1 : i);
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', function () { if (scene) scene.hover(null); });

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
  function watch() {
    new IntersectionObserver(function (entries, io) {
      if (!entries[entries.length - 1].isIntersecting) return;
      io.disconnect();
      near = true;
      sync();
      new ResizeObserver(function () { if (scene) scene.layout(); }).observe(canvas);
      new IntersectionObserver(function (entries) { // off screen it stands still
        var e = entries[entries.length - 1], now = e.intersectionRatio > .3 && !shown;
        seen = e.isIntersecting;
        shown = shown || now;
        if (scene) { if (now) scene.enter(); else scene.kick(); }
      }, { threshold: [0, .35] }).observe(canvas);
    }, { rootMargin: '300px 0px' }).observe(canvas);
  }
  if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
})();
