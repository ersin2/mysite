"use strict";

/* ── The opening ───────────────────────────────────────────────────────────
   The S in the name is a snake. It lies among the other letters, white and still,
   until it sheds that white skin, scale by scale, and wakes up. When the page scrolls,
   it crawls out of the word and leaves its old skin behind, so the name stays whole.
   Below the edge of this screen the snake of the page goes on.

   One unit is about half a head. z points at the visitor, the page is z = 0. */
const PULL = 0.05; /* perspective: how fast things grow towards the visitor */

const LIGHT = `
precision highp float;
const vec3 VIOLET = vec3(.505, .549, .973), PINK = vec3(.925, .282, .6);
const vec3 KEY = vec3(-.295, .717, .632);
uniform float shed, pale;
/* what the scales reflect: a soft box above, a violet wall on the left, a pink one on the right */
vec3 room(vec3 r, float blur) {
  float top = smoothstep(.62 - blur, .74 + blur, r.y + r.z * .22) * smoothstep(1.02 + blur, .92, abs(r.x) + .3);
  float left = smoothstep(.70 - blur, .80 + blur, -r.x - r.z * .30) * smoothstep(-.75, -.2, r.y);
  float right = smoothstep(.70 - blur, .80 + blur, r.x - r.z * .30) * smoothstep(-.75, -.2, r.y);
  return vec3(.74, .76, 1.) * top * .85 + VIOLET * left * 2.4 + PINK * right * 2.2 + vec3(.012, .012, .024);
}
float shine(vec3 N, vec3 H, float a) { float d = max(dot(N, H), 0.), k = d * d * (a * a - 1.) + 1.; return a * a / (3.14159 * k * k); }
/* one kind of skin for the head and the body */
vec3 lit(vec3 w, vec3 N, vec3 skin, vec3 sheen, float num, float ao, float cav) {
  vec3 V = normalize(vec3(0., 0., ${(1 / PULL).toFixed(3)}) - w), H = normalize(KEY + V);
  float nv = max(dot(N, V), 0.), key = max(dot(N, KEY), 0.), rough = mix(.42, .30, num);
  vec3 c = skin * (.10 + key * 1.2) * ao;
  c += room(reflect(-V, N), .16 + .10 * num) * (.036 + .63 * pow(1. - nv, 5.) + sheen * .040) * ao * ao * cav * cav;
  c += vec3(.86, .88, 1.) * (shine(N, H, rough) * .035 + shine(N, H, .16) * .016) * key * ao * cav;
  float rim = pow(1. - nv, 3.2) * ao * cav * .7;
  c += VIOLET * rim * smoothstep(0., -.8, N.x) + PINK * rim * smoothstep(0., .8, N.x);
  /* the last pixels of the outline go dark, or they would sparkle */
  return c * mix(.35, 1., cav) * (.2 + .8 * smoothstep(0., .16, nv));
}
vec4 seen(vec3 c) { return vec4(pow(1. - exp(-c * 2.3), vec3(.84)), 1.); }
/* before it wakes the snake is as white and flat as the letters. The old skin goes scale by scale, its edge glows */
vec4 worn(vec4 c, float u, float num, float cav, vec3 N) {
  float d = u - shed + (num - .5) * .9, old = smoothstep(-.03, .03, d);
  vec3 white = mix(vec3(.957, .957, .984), vec3(.80, .80, .93), pale) * mix(1., .80 + .20 * cav, smoothstep(1.4, 0., d));
  c.rgb += mix(VIOLET, PINK, .5 + .5 * sin(u)) * exp(-abs(d) * 3.4) * (1. - old) * 1.5 * (.4 + .6 * cav);
  return vec4(mix(c.rgb, white, old), c.a);
}`;
const PLACE = `
uniform vec4 cam;
vec4 place(vec3 w) { float d = 1. - w.z * ${PULL}; return vec4(w.xy * cam.xy + cam.zw * d, -w.z * .05, d); }`;

const SHADERS = {
  head: [`${PLACE}
attribute vec3 pos; attribute vec2 uv; uniform mat3 turn; uniform vec4 at; varying vec3 q, w; varying vec2 t;
void main() { q = pos * 1.5; t = uv; w = turn * q * at.w + at.xyz; gl_Position = place(w); }`, `${LIGHT}
varying vec3 q, w; varying vec2 t; uniform mat3 turn; uniform sampler2D normals, relief;
void main() {
  vec3 N = normalize(turn * (texture2D(normals, t).xyz * 2. - 1.)), m = texture2D(relief, t).xyz;
  float back = 1. - q.z, line = abs(q.x) - (.11 + .22 * smoothstep(.45, 1.35, back) - .06 * smoothstep(1.5, 2.1, back));
  float top = smoothstep(.02, .12, q.y);
  vec3 sheen = mix(VIOLET, PINK, .5 + .5 * sin(m.z * 2.4 + q.z * 2.6 + q.x * 1.3));
  vec3 skin = mix(vec3(.013, .012, .030), vec3(.034, .031, .074), m.z);
  /* the mark of the page snake: a dark arrow between two bright lines */
  skin = mix(skin, vec3(.010, .009, .022), smoothstep(.02, -.03, line) * top * smoothstep(.35, .6, back));
  skin = mix(skin, sheen * .34, smoothstep(.055, .02, abs(line - .03)) * top * smoothstep(.45, .7, back) * .75);
  skin = mix(skin, vec3(.075, .064, .130), smoothstep(-.10, -.22, q.y) * .7);
  gl_FragColor = worn(seen(lit(w, N, skin, sheen, m.z, m.x, m.y)), -q.z - .95, m.z, m.y, N);
}`],
  eye: [`${PLACE}
attribute vec3 pos; uniform mat3 turn; uniform vec4 at; uniform float side; varying vec3 n, w;
void main() { n = pos; w = turn * (pos * .122 + vec3(.380 * side, .155, .478)) * at.w + at.xyz; gl_Position = place(w); }`, `${LIGHT}
varying vec3 n, w; uniform mat3 turn; uniform float side; uniform vec2 look;
void main() {
  vec3 V = normalize(vec3(0., 0., ${(1 / PULL).toFixed(3)}) - w), N = normalize(turn * n);
  float inner = -n.x * side, lid = n.y - (.40 - .42 * inner - .25 * inner * inner), low = -.62 - n.y - .15 * inner;
  vec3 A = normalize(vec3(.52 * side + look.x * .35, look.y * .3 - .02, .85)), X = normalize(cross(vec3(0., 1., 0.), A)), Y = cross(A, X);
  /* the iris lies under the cornea, so it shifts as the head turns */
  vec3 p = n - V * turn * .10;
  vec2 e = vec2(dot(p, X), dot(p, Y)); float r = length(e), a = atan(e.y, e.x);
  float fibre = (.5 + .5 * sin(a * 34. + sin(a * 9.) * 3. + r * 9.)) * (.6 + .4 * sin(a * 71. + r * 22.));
  vec3 iris = mix(vec3(1., .58, .84), PINK * .80, smoothstep(.10, .55, r));
  iris = mix(iris, VIOLET * .75, smoothstep(.55, .86, r) * .75) * (.55 + .75 * fibre) * smoothstep(1., .62, r);
  float slit = abs(e.x) / (.115 * sqrt(max(0., 1. - pow(abs(e.y) / .80, 2.))) + .004);
  iris = mix(vec3(.004, 0., .010), iris, smoothstep(.85, 1.25, slit));
  vec3 c = iris * step(0., dot(n, A)) * 1.15 * smoothstep(-.02, -.42, lid), R = reflect(-V, N);
  float f = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  f = min(f, .3);
  c += room(R, 0.) * (f * .8 + .03);
  c += smoothstep(.965, .985, dot(R, normalize(vec3(-.45, .62, .75)))) * .9 * smoothstep(0., -.1, lid);
  /* lids: the upper one is cut at a slant, that is what gives the look */
  vec3 s = vec3(.020, .019, .044) * (.25 + 1.4 * max(dot(N, KEY), 0.)) + room(R, .3) * (f * .5 + .03);
  s += mix(VIOLET, PINK, .5 + .5 * N.x) * smoothstep(.09, 0., abs(lid - .035)) * .22;
  gl_FragColor = worn(seen(mix(c, s, max(smoothstep(-.02, .02, lid), smoothstep(-.03, .03, low)))), -1.4, .5, 1., N);
}`],
  body: [`${PLACE}
attribute vec3 pos, out_; attribute vec3 along; attribute vec2 uv; varying vec3 w, n, l; varying vec2 t;
void main() { w = pos; n = out_; l = along; t = uv; gl_Position = place(w); }`, `${LIGHT}
varying vec3 w, n, l; varying vec2 t; uniform float fine;
void main() {
  /* scales too small to draw melt into an even skin instead of flickering */
  float crisp = smoothstep(1.6, 5., fine * length(l.xy) / (1. - w.z * .22));
  float u = t.x, th = t.y, belly = smoothstep(2.15, 2.45, abs(th));
  vec3 N = normalize(n), T = normalize(l), B = cross(N, T);
  /* overlapping diamond scales, the same as on the page snake */
  const float len = .112, cols = 10.;
  vec2 p = vec2(u / len, th / 3.14159 * cols * 2.) * .5, q = vec2(p.x + p.y, p.x - p.y), id = floor(q) + .5, f = q - id;
  float uc = (id.x + id.y) * len, vc = (id.x - id.y) / cols, num = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
  float edge = max(abs(f.x), abs(f.y)) * 2., gap = smoothstep(.74, .97, edge);
  vec2 slope = vec2(f.x + f.y, f.x - f.y);
  /* wide plates under the belly */
  float plate = fract(u / .17) - .5;
  gap = mix(.35, mix(gap, smoothstep(.40, .48, abs(plate)), belly), crisp); slope = mix(slope, vec2(plate * .9, 0.), belly) * crisp;
  float keel = smoothstep(.10, .0, abs(f.x - f.y)) * (1. - belly);
  N = normalize(N + T * (slope.x * -.62) + B * (slope.y * .55) + N * keel * .1);
  /* python saddles, coloured scale by scale */
  float m = abs(fract(uc / 2.2) - .5) * 2., d = m * 1.05 + abs(vc) * 1.1;
  float saddle = 1. - step(.66, d), rim = step(.66, d) * (1. - step(.90, d)), dots = step(1.30, d) * step(.5, abs(vc));
  vec3 sheen = mix(VIOLET, PINK, .5 + .5 * sin(uc / 3.8 + vc * 1.4 + 1.2));
  vec3 skin = mix(vec3(.013, .012, .030), vec3(.030, .028, .066), num);
  skin = mix(skin, vec3(.042, .040, .098), saddle);
  skin = mix(skin, sheen * .34, rim * .9);
  skin = mix(skin, PINK * .22, dots * .7);
  skin = mix(skin, vec3(.075, .064, .130), belly * .8);
  gl_FragColor = worn(seen(lit(w, N, skin, sheen, num, 1. - .5 * smoothstep(1.2, 2.9, abs(th)), 1. - gap * .82)), u, num, 1. - gap, N);
}`],
  /* snakes never blink. They taste the air instead */
  tongue: [`${PLACE}
attribute vec3 pos; uniform mat3 turn; uniform vec4 at; uniform float out_, wave; varying float s;
void main() {
  s = pos.x;
  float far = s * out_, fork = max(0., s - .58);
  vec3 q = vec3(pos.y * (.017 - .014 * s) + pos.z * fork * .20, -.185 - far * far * .22 + sin(wave - s * 2.4) * .12 * far, .90 + far * .30);
  gl_Position = place(turn * q * at.w + at.xyz);
}`, `${LIGHT}
varying float s;
void main() { gl_FragColor = vec4(mix(PINK * .25, PINK * .95, smoothstep(.0, .5, s)), 1.); }`],
  /* the shadow under the body and, later, the empty skin */
  shade: [`${PLACE}
attribute vec3 pos; attribute vec2 uv; varying vec2 t;
void main() { t = uv; gl_Position = place(pos); }`, `precision highp float;
varying vec2 t; uniform float dark;
void main() { float a = smoothstep(1., .25, abs(t.y)); gl_FragColor = vec4(0., 0., .01, .62 * a * a * smoothstep(0., .6, t.x) * dark); }`],
  husk: [`${PLACE}
attribute vec3 pos, out_; attribute vec2 uv; varying vec3 n; varying vec2 t;
void main() { n = out_; t = uv; gl_Position = place(pos); }`, `${LIGHT}
varying vec3 n; varying vec2 t; uniform float ghost;
void main() {
  const float len = .15, cols = 8.;
  vec2 p = vec2(t.x / len, t.y / 3.14159 * cols * 2.) * .5, q = vec2(p.x + p.y, p.x - p.y), id = floor(q) + .5, f = q - id;
  float edge = max(abs(f.x), abs(f.y)) * 2., net = smoothstep(.80, .96, edge), num = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
  float rim = pow(1. - abs(normalize(n).z), 1.6);
  float a = (.10 + .10 * num + .34 * net + .75 * rim) * 1.3 * ghost * step(0., n.z);
  gl_FragColor = vec4(vec3(.86, .87, 1.), 1.) * a;
}`],
};

function createFace() {
  const canvas = $('#face'), stage = $('#open'), copy = $('.open-copy');
  const gl = canvas?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;

  /* ── geometry that never changes ── */
  const RINGS = 260, SIDES = 20;
  const grid = (cols, rows, split) => {
    const list = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * (cols + 1) + i, across = split?.(i, j);
      if (across) list.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      else list.push(k, k + 1, k + cols + 2, k, k + cols + 2, k + cols + 1);
    }
    return new Uint16Array(list);
  };
  let deepest, programs, buffers, model = null, ready = false;
  function build(source) {
    const program = gl.createProgram();
    source.forEach((text, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('The opening scene could not be compiled');
    const at = {}, set = {};
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(program, i); set[name.replace('[0]', '')] = gl.getUniformLocation(program, name); }
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) - 1; i >= 0; i--) { const { name } = gl.getActiveAttrib(program, i); at[name] = gl.getAttribLocation(program, name); }
    return { program, at, set };
  }
  const buffer = (data, type = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, use); return b; };
  function picture(unit, source) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setup() {
    deepest = gl.getExtension('EXT_blend_minmax');
    programs = Object.fromEntries(Object.entries(SHADERS).map(([name, source]) => [name, build(source)]));
    const ball = [], S = 22;
    for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const a = (j / S) * Math.PI, b = (i / S) * 2 * Math.PI; ball.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)); }
    const round = grid(S, S), tube = grid(SIDES, RINGS - 1);
    const fork = [], T = 14;
    for (const prong of [-1, 1]) for (let i = 0; i < T; i++) { const a = i / T, b = (i + 1) / T; fork.push(a, -1, prong, a, 1, prong, b, -1, prong, a, 1, prong, b, 1, prong, b, -1, prong); }
    buffers = {
      tongue: buffer(new Float32Array(fork)), tongues: fork.length / 3,
      ball: buffer(new Float32Array(ball)), round: buffer(round, gl.ELEMENT_ARRAY_BUFFER), rounds: round.length,
      body: buffer(4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), tube: buffer(tube, gl.ELEMENT_ARRAY_BUFFER), tubes: tube.length,
    };
    if (model) skin();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function skin() {
    const n = Math.round(Math.sqrt(model.points.length / 3)), uv = new Float32Array(n * n * 2);
    for (let k = 0; k < n * n; k++) { uv[k * 2] = (k % n) / (n - 1); uv[k * 2 + 1] = ((k / n) | 0) / (n - 1); }
    /* the surface is an unfolded octahedron, its diagonals run differently in each quarter */
    const faces = grid(n - 1, n - 1, (i, j) => (i + 0.5 - (n - 1) / 2) * (j + 0.5 - (n - 1) / 2) > 0);
    Object.assign(buffers, { head: buffer(model.points), uv: buffer(uv), faces: buffer(faces, gl.ELEMENT_ARRAY_BUFFER), count: faces.length });
    picture(0, model.normals); picture(1, model.relief);
  }
  try { setup(); } catch { return null; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; stage.classList.remove('live'); });
  canvas.addEventListener('webglcontextrestored', () => { setup(); ready = !!model; layout(); stage.classList.toggle('live', ready); });

  /* ── the path: through the letter S from its foot to its tip, then down over the lower edge ── */
  const STEP = 0.05;
  let W, H, S, cx, cy, top, room, low, small, px, py, sizes, count, home, gone, long;
  function layout() {
    const box = canvas.getBoundingClientRect(), spot = $('#open-s').getBoundingClientRect(), ratio = sharpness(box.width, box.height);
    W = box.width; H = box.height;
    top = stage.getBoundingClientRect().top + scrollY; room = Math.max(0, stage.offsetHeight - H);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);

    /* the letter fills its place among the others; the body is as thick as one stroke of it */
    /* where the name stands in three lines, a lane on the right stays free for the way down */
    const lane = spot.width > spot.height * 0.9 ? 1.15 : 0, high = spot.height;
    S = lane ? Math.min(spot.width / (4.7 + lane), high / 4.4) : Math.min(spot.width / 4.7, high / 6);
    const wide = Math.min(spot.width - lane * S, high * (lane ? 1.8 : 1.5)), over = 0.34 * S; /* the head is wider than the body */
    cx = spot.left - box.left + (lane ? (spot.width - lane * S) / 2 : spot.width / 2); cy = spot.top - box.top + (high + over) / 2;
    const a = (wide / S - 0.94) / 2, b = ((high - over) / S - 0.94) / 2;
    low = (cy - H) / S;
    const X = (W * leave() - cx) / S;
    small = (snakeSize() / S) / 0.47;
    /* two bowls; the way between them is the spine of the letter */
    const bowl = (y, ...angles) => angles.map((g) => { const c = Math.cos(g / 57.296), d = Math.sin(g / 57.296), n = 0.86; return [Math.sign(c) * Math.abs(c) ** n * a, y + Math.sign(d) * Math.abs(d) ** n * b * 0.5]; });
    const letter = [...bowl(-b / 2, 188, 212, 240, 270, 300, 330, 0, 32), [0, 0], ...bowl(b / 2, 212, 180, 150, 120, 90), [a * 0.36, b * 0.985]];
    const right = lane ? (W - box.left - 20 - cx) / S - 0.6 : a + 1.15;
    const out = [[Math.max(a * 0.36 + 0.8, a * 0.8), b * 0.86], [right - 0.12, b * 0.5], [right, b * 0.5 - 1.5], [lane ? right : (right + X) / 2 + 0.3, (b * 0.4 + low) / 2], [X, low * 0.76], [X, low - 1], [X, low - 5], [X, low - 30]];
    const points = [...letter, ...out].map((p) => [...p, 0]), mark = letter.length - 1;
    const xs = [], ys = [], zs = [];
    let cut = 0;
    for (let i = 0; i < points.length - 1; i++) {
      if (i === mark) cut = xs.length;
      const [a, b, c, e] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 0.02);
      for (let k = 0; k < n; k++) {
        const t = k / n, at = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t);
        xs.push(at(0)); ys.push(at(1)); zs.push(at(2));
      }
    }
    /* even spacing */
    const even = [[xs[0], ys[0], zs[0]]];
    let far = 0; home = 0;
    for (let i = 1; i < xs.length; i++) {
      far += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1], zs[i] - zs[i - 1]);
      if (i === cut) home = far;
      while (even.length * STEP <= far) even.push([xs[i], ys[i], zs[i]]);
    }
    count = even.length; long = home - STEP * 2;
    [px, py, sizes] = Array.from({ length: 3 }, () => new Float32Array(count));
    even.forEach((p, i) => { [px[i], py[i]] = p; });
    for (const a of [px, py]) for (let pass = 0; pass < 2; pass++) { const c = a.slice(); for (let i = 1; i < count - 1; i++) { const h = Math.min(9, i, count - 1 - i); let s = 0; for (let k = -h; k <= h; k++) s += c[i + k]; a[i] = s / (2 * h + 1); } }
    /* it gets smaller on the way down; `gone` is where the edge of the screen cuts the path */
    const start = Math.round(home / STEP);
    gone = 0;
    for (let i = start; i < count && !gone; i++) if (py[i] < low) gone = i * STEP;
    for (let i = 0; i < count; i++) { const k = clamp((i * STEP - home - 1) / (gone - home - 1), 0, 1); sizes[i] = 1 + (small - 1) * k * k * (3 - 2 * k); }
    husk();
  }
  const heading = (i) => {
    const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 1), x = px[b] - px[a], y = py[b] - py[a], l = Math.hypot(x, y) || 1;
    return [x / l, y / l, 0];
  };
  const snakeSize = () => (innerWidth > 1180 ? clamp(innerWidth * 0.027, 32, 46) : clamp(innerWidth * 0.05, 19, 34));

  let look = 0, raise = 0, turned = 0, taste = 0, next = 0, shed = -2;
  /* half-width of the body behind the head */
  const ease = (a, b, u) => { const t = clamp((u - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const thick = (u) => (0.39 + 0.09 * ease(0, 0.45, u) - 0.09 * ease(0.8, 1.9, u) + 0.08 * ease(1.9, 4, u)) * Math.min(1, Math.max(0, (long - u) / 3) ** 0.6);
  const FLOATS = 11, data = new Float32Array(RINGS * (SIDES + 1) * FLOATS), under = new Float32Array(RINGS * 2 * 5), spots = [];
  const cos = [], sin = [], angle = [];
  for (let i = 0; i <= SIDES; i++) { angle[i] = ((i / SIDES) * 2 - 1) * Math.PI; cos[i] = Math.cos(angle[i]); sin[i] = Math.sin(angle[i]); }
  const turn = new Float32Array(9), at = new Float32Array(4);

  function shape(head, time, alive) {
    const rear = raise * alive;
    let f = clamp(head / STEP, 1, count - 2), o = 0, s = 0;
    /* it shrinks from the head backwards, the tail last. Rings sit closer together near the head */
    const size = sizes[f | 0], lag = (1 - size) * 0.75 * (1 - clamp((head - gone) / 4, 0, 1));
    const at = (u) => size + lag * clamp(u / 10, 0, 1);
    let u = 0;
    spots.length = 0;
    for (let ring = 0; ring < RINGS; ring++) {
      const want = long * (ring / (RINGS - 1)) ** 1.15;
      while (u < want && f > 1) { const step = Math.min(0.5, ((want - u) * at(u)) / STEP + 1e-4); f -= step; u += (step * STEP) / at(u); }
      const i = f | 0, t = f - i, mix = (a) => a[i] + (a[i + 1] - a[i]) * t;
      const k = at(want), r = thick(want) * k, neck = Math.max(0, 1 - want / 2.4), nod = turned * (1 - ease(0.4, 2.6, want));
      let [tx, ty, tz] = heading(i);
      /* and turns with it */
      const bx = nod * want * k * ty, by = -nod * want * k * tx, cn = Math.cos(nod), dn = Math.sin(nod);
      [tx, ty] = [tx * cn - ty * dn, tx * dn + ty * cn];
      /* the neck rises from the page to the head */
      tz = neck * rear; { const l = Math.hypot(1, tz); tx /= l; ty /= l; tz /= l; }
      const vx = -tx * tz, vy = -ty * tz, vz = 1 - tz * tz;
      const flat = Math.hypot(tx, ty) || 1, sx = -ty / flat, sy = tx / flat, sz = 0, vl = Math.hypot(vx, vy, vz);
      const sway = Math.sin(want * 1.1 - time * 1.1) * 0.05 * Math.min(1, want / 1.5) * k * alive, breath = 1 + Math.sin(time * 1.5 - want * 0.5) * 0.014 * alive;
      const x = mix(px) + bx + sx * sway, y = mix(py) + by + sy * sway, z = 1.2 * neck * neck * rear * k;
      for (let j = 0; j <= SIDES; j++) {
        const c = cos[j] / vl, nx = vx * c + sx * sin[j], ny = vy * c + sy * sin[j], nz = vz * c + sz * sin[j], q = r * breath;
        data[o] = x + nx * q; data[o + 1] = y + ny * q; data[o + 2] = z + nz * q; data[o + 3] = nx; data[o + 4] = ny; data[o + 5] = nz;
        data[o + 6] = -tx; data[o + 7] = -ty; data[o + 8] = -tz; data[o + 9] = want; data[o + 10] = angle[j]; o += FLOATS;
      }
      for (const side of [-1, 1]) {
        const q = r * 2.1 * side;
        under[s] = x + sx * q + 0.16 * k; under[s + 1] = y + sy * q - 0.30 * k; under[s + 2] = -0.5; under[s + 3] = want; under[s + 4] = side; s += 5;
      }
      if (ring % 7 === 0) spots.push([cx + x * S, top + slide + cy - y * S, r * S * 1.15]);
    }
  }
  /* the old skin keeps the form of the letter */
  let empty = null;
  function husk() {
    shape(home, 0, 0);
    empty = data.slice();
    for (let i = 0; i < empty.length; i += FLOATS) for (const j of [0, 1, 2]) empty[i + j] -= empty[i + 3 + j] * 0.012 + (j === 2 ? 0.03 : 0);
    if (gl.isContextLost()) return;
    if (buffers.empty) gl.deleteBuffer(buffers.empty);
    buffers.empty = buffer(empty);
  }

  /* the head lies a little raised, so that its face can be seen */
  function aim(head, time, alive) {
    const rest = 1 - ease(0, 1.6, Math.abs(head - home));
    raise = 0.22 + 0.93 * rest;
    const i = clamp(Math.round(head / STEP), 1, count - 2), k = sizes[i];
    /* the direction over the whole length of the neck, so the head never breaks away from it */
    const a = Math.max(0, i - 14), b = Math.min(count - 1, i + 6), far = Math.hypot(px[b] - px[a], py[b] - py[a]);
    look = (Math.sin(time * 0.7) * 0.13 + Math.sin(time * 0.31) * 0.09) * alive;
    turned = look - 0.34 * rest * alive;
    const line = Math.atan2(py[b] - py[a], px[b] - px[a]) + turned, lift = Math.atan(raise * alive) + Math.sin(time * 0.5) * 0.05 * alive;
    const f = [Math.cos(line) * Math.cos(lift), Math.sin(line) * Math.cos(lift), Math.sin(lift)];
    const up = [-Math.cos(line) * Math.sin(lift), -Math.sin(line) * Math.sin(lift), Math.cos(lift)];
    const s = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]];
    turn.set([...s, ...up, ...f]);
    const reach = 0.92 * k;
    at.set([px[i] + f[0] * reach, py[i] + f[1] * reach, 1.2 * raise * alive * k + f[2] * reach, k]);
  }

  function draw(head, time, alive) {
    aim(head, time, alive);
    shape(head, time, alive);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = (name) => {
      const p = programs[name];
      gl.useProgram(p.program);
      gl.uniform4f(p.set.cam, (2 * S) / W, (2 * S) / H, (cx / W) * 2 - 1, 1 - (cy / H) * 2);
      gl.uniform1f(p.set.shed, shed); gl.uniform1f(p.set.pale, 0.5);
      gl.uniformMatrix3fv(p.set.turn, false, turn); gl.uniform4fv(p.set.at, at);
      return p;
    };
    const feed = (p, name, size, type = gl.FLOAT, stride = 0, offset = 0) => { const i = p.at[name]; if (i === undefined) return; gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, type === gl.SHORT, stride, offset); };
    const stop = (p) => Object.values(p.at).forEach((i) => gl.disableVertexAttribArray(i));
    const tube = (p) => { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.tube); gl.drawElements(gl.TRIANGLES, buffers.tubes, gl.UNSIGNED_SHORT, 0); stop(p); };

    gl.depthMask(false);
    let p;
    if (head > home + 0.05) {
      p = use('husk');
      gl.uniform1f(p.set.ghost, clamp((head - home) / 2, 0, 1));
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.empty);
      feed(p, 'pos', 3, gl.FLOAT, 44, 0); feed(p, 'out_', 3, gl.FLOAT, 44, 12); feed(p, 'uv', 2, gl.FLOAT, 44, 36);
      tube(p);
    }
    p = use('shade');
    gl.uniform1f(p.set.dark, alive);
    if (deepest) gl.blendEquation(deepest.MAX_EXT); /* where the shadow folds over itself it gets no darker */
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.body); gl.bufferData(gl.ARRAY_BUFFER, under, gl.DYNAMIC_DRAW);
    feed(p, 'pos', 3, gl.FLOAT, 20, 0); feed(p, 'uv', 2, gl.FLOAT, 20, 12); gl.drawArrays(gl.TRIANGLE_STRIP, 0, RINGS * 2); stop(p);
    gl.blendEquation(gl.FUNC_ADD);
    gl.depthMask(true);

    p = use('body');
    gl.uniform1f(p.set.fine, 0.112 * S * sizes[clamp(Math.round(head / STEP), 0, count - 1)]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.body); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    feed(p, 'pos', 3, gl.FLOAT, 44, 0); feed(p, 'out_', 3, gl.FLOAT, 44, 12); feed(p, 'along', 3, gl.FLOAT, 44, 24); feed(p, 'uv', 2, gl.FLOAT, 44, 36);
    tube(p);
    if (!ready) return;
    p = use('head');
    gl.uniform1i(p.set.normals, 0); gl.uniform1i(p.set.relief, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.head); feed(p, 'pos', 3, gl.SHORT); gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv); feed(p, 'uv', 2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.faces); gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0); stop(p);
    p = use('eye');
    gl.uniform2f(p.set.look, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.ball); feed(p, 'pos', 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.round);
    for (const side of [1, -1]) { gl.uniform1f(p.set.side, side); gl.drawElements(gl.TRIANGLES, buffers.rounds, gl.UNSIGNED_SHORT, 0); }
    stop(p);
    if (taste > 0) {
      p = use('tongue');
      gl.uniform1f(p.set.out_, Math.min(1, taste * 5, (1 - taste) * 6)); gl.uniform1f(p.set.wave, time * 26);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.tongue); feed(p, 'pos', 3); gl.drawArrays(gl.TRIANGLES, 0, buffers.tongues); stop(p);
    }
  }

  /* ── load the head once the words are on the screen ── */
  const image = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };
  async function load() {
    const [points, normals, relief] = await Promise.all([
      fetch(canvas.dataset.model).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), image(canvas.dataset.normals), image(canvas.dataset.relief)]);
    model = { points: new Int16Array(points), normals, relief };
    skin(); ready = true; stage.classList.add('live');
  }
  let now = null, began = null, slide = 0;
  document.fonts.load('700 100px Syne').then(() => { layout(); load().catch(() => {}); });
  layout();

  return {
    layout,
    adapt(change) { if (change === 'scale') layout(); },
    /* where the body is on the page: the lines behind it make room */
    get slide() { return slide; },
    room: 2.6, push: 0.5,
    get radius() { return S * 0.47; },
    spine: () => (ready ? spots : []),
    frame(dt, ms) {
      const y = scrollY - top;
      if (!ready || y > stage.offsetHeight || document.hidden || gl.isContextLost()) return;
      slide = clamp(y, 0, room);
      /* the edge of this screen passes the head of the flat snake when it is a little below the middle of the window */
      const pass = room + H * 0.44, t = clamp(y / pass, 0, 1);
      let target = home + (gone - home) * (t < 0.05 ? 0 : ((t - 0.05) / 0.95) ** 1.25);
      if (y > pass) target = gone + ((y - pass) / S) * 1.6;
      if (now === null) now = target;
      now += (target - now) * (1 - Math.exp(-dt * 3.4));
      const words = clamp(1.4 - (now - home) * 0.5, 0, 1);
      copy.style.opacity = words; copy.style.visibility = words ? '' : 'hidden';
      /* it lies still as a letter for a moment, then sheds from the head to the tail. Scrolling wakes it at once */
      began ??= ms;
      const age = (ms - began) / 1000, front = age < 0.9 ? -2 : -2 + ((age - 0.9) / 2.3) ** 1.5 * (long + 3);
      shed = clamp(Math.max(shed, front, now > home + 0.02 ? shed + dt * 30 : -2), -2, long + 2);
      const alive = clamp((shed + 1) / 6, 0, 1);
      if (age > next) { if (next) taste = 1; next = age + (next ? 3 + Math.random() * 3 : 2.1); }
      taste = Math.max(0, taste - dt * 1.05);
      draw(now, ms / 1000, alive);
    },
  };
}
