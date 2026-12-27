"use strict";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

/* Less motion. Some devices ask for it: Windows does as soon as "Animation effects" is off.
   Then nothing swings or flies in, but the snake stays alive. A button turns everything on,
   and the choice is remembered. The style sheets follow the same choice. */
const calm = { asked: matchMedia('(prefers-reduced-motion: reduce)').matches, matches: false };
calm.matches = calm.asked;
function moveAll() {
  calm.matches = false;
  document.documentElement.classList.remove('calm');
  for (const sheet of document.styleSheets) {
    if (sheet.href && !sheet.href.startsWith(location.origin)) continue;
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSMediaRule) || !rule.media.mediaText.includes('prefers-reduced-motion')) continue;
      rule.media.mediaText = rule.media.mediaText.includes('no-preference') ? 'all' : 'not all';
    }
  }
  dispatchEvent(new Event('motion'));
}
/* a page inside a frame may not be allowed to remember anything */
const wish = (value) => { try { if (value === undefined) return localStorage.getItem('motion'); if (value) localStorage.setItem('motion', value); else localStorage.removeItem('motion'); } catch { /* it works for this visit only */ } return null; };
if (calm.asked) { if (wish() === 'all') moveAll(); else document.documentElement.classList.add('calm'); }

/* the layers cover the tallest screen: on a phone the address bar comes and goes */
const tallest = () => $('#bg-canvas').clientHeight || innerHeight;
/* How much is drawn. A device that can't keep up goes down this list one step at a time,
   and comes back up when it can. The picture stays sharp for as long as possible: sharpness goes last. */
const BEST = { scale: 1, dust: 1, gap: 1, mesh: 1 }, quality = { ...BEST };
const SAVINGS = [['dust', 0.4], ['mesh', 1.9], ['gap', 1.6], ['scale', 0.8], ['scale', 0.64]];

/* Everything is drawn in the screen's own pixels, up to the number of pixels in a 4K picture. */
const sharpness = (w, h) => Math.min(devicePixelRatio || 1, 4, Math.sqrt((3840 * 2160) / (w * h))) * quality.scale;
/* where the snake crosses from the opening into the page, as a part of the width */
const leave = () => (innerWidth > 1180 ? 0.74 : 0.86);

/* size a 2D canvas for the screen */
function fit(canvas, ctx, w, h) {
  const ratio = sharpness(w, h);
  canvas.width = w * ratio; canvas.height = h * ratio;
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return [w, h];
}

/* ── The snake ─────────────────────────────────────────────────────────────
   A Catmull-Rom path runs through the whole page. The snake follows it as the
   page scrolls: the head leads and the body passes through the same curve.
   It is a flat ribbon; the shader turns it into a lit, scaled body. */
const VERTEX = `
attribute vec2 pos; attribute vec4 body; attribute vec2 side;
uniform vec2 size; varying vec4 b; varying vec2 n;
void main() { b = body; n = side; gl_Position = vec4(pos / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;

const FRAGMENT = `
precision highp float;
varying vec4 b; varying vec2 n;
uniform float R, L, time; uniform vec2 look;
const vec3 VIOLET = vec3(.505, .549, .973), PINK = vec3(.925, .282, .6);
void main() {
  float u = b.x, r = max(b.z, .5), v = b.y / r;
  if (b.w > .5) { gl_FragColor = vec4(PINK * 1.1, 1.) * smoothstep(1., .55, abs(v)); return; }
  float av = abs(v);
  float tail = smoothstep(L, L - R * 5., u);
  if (av > 1.) { gl_FragColor = vec4(0., 0., 0., .62 * smoothstep(R * .5, 0., (av - 1.) * r) * tail); return; }

  float th = asin(clamp(v, -1., 1.)), nz = cos(th);
  float head = smoothstep(R * 4.2, R * 3., u);

  /* overlapping diamond scales */
  float len = R * .30, cols = 6.5;
  vec2 p = vec2(u / len, th / 3.14159 * cols * 2.) * .5;
  vec2 q = vec2(p.x + p.y, p.x - p.y);
  vec2 id = floor(q) + .5, f = q - id;
  float uc = (id.x + id.y) * len, vc = sin(clamp((id.x - id.y) / cols * 1.5708, -1.57, 1.57));
  float edge = max(abs(f.x), abs(f.y)) * 2.;
  float gap = smoothstep(.72, .98, edge) * (1. - head * .85);
  vec2 slope = vec2(f.x + f.y, f.x - f.y) * (1. - head);

  vec3 N = normalize(vec3(n * (v + slope.y * .55 * nz) + vec2(-n.y, n.x) * slope.x * -.75, nz + .12));
  vec3 light = normalize(vec3(-.45, -.75, .62));
  float diff = max(dot(N, light), 0.);
  float spec = pow(max(dot(N, normalize(light + vec3(0., 0., 1.))), 0.), 26.);

  /* python saddles, coloured scale by scale */
  float period = R * 5.2;
  float m = abs(fract(uc / period) - .5) * 2.;
  float d = m * 1.05 + abs(vc) * .62;
  float saddle = 1. - step(.66, d), rim = step(.66, d) * (1. - step(.9, d));
  float dots = step(1.28, d) * step(.55, abs(vc));
  float hue = .5 + .5 * sin(uc / (R * 9.) + vc * 1.4);
  vec3 sheen = mix(VIOLET, PINK, hue);
  vec3 skin = vec3(.060, .064, .118);
  skin = mix(skin, vec3(.115, .112, .245), saddle);
  skin = mix(skin, sheen * .62, rim * .85);
  skin = mix(skin, PINK * .42, dots * .7);
  skin = mix(skin, vec3(.105, .105, .215), head);

  vec3 c = skin * (.34 + 1.25 * diff);
  c += sheen * spec * (.55 + .5 * head);
  c += sheen * pow(1. - nz, 2.2) * (.18 + .75 * max(dot(vec3(n * v, 0.), light), 0.));
  c *= 1. - gap * .62;
  c *= mix(.42, 1., smoothstep(0., .5, nz));

  /* face: u runs back from the snout, y out from the middle, both in head sizes */
  if (u < R * 4.4) {
    float x = u / R, y = av * r / R, w = r / R;
    /* fine scales, half the size of those on the body, each with a lit front edge */
    vec2 g = vec2(x * 2.5 + v * w * 3.1, x * 2.5 - v * w * 3.1), cell = fract(g) - .5;
    float rim2 = smoothstep(.36, .5, max(abs(cell.x), abs(cell.y))) * head * smoothstep(.15, .7, x);
    c *= 1. - rim2 * .55;
    c += sheen * head * smoothstep(.1, .5, -cell.x - cell.y) * (1. - rim2) * .10;
    /* light along the outline separates the head from the dark page */
    c += sheen * head * smoothstep(.16, .03, w - y) * .30;
    /* arrow mark from the brow to the neck, drawn with two bright lines */
    float mark = abs(y - (.10 + .27 * smoothstep(.7, 2.6, x) - .2 * smoothstep(2.6, 4.2, x)));
    c = mix(c, vec3(.018, .016, .04), smoothstep(.34, .0, y - .06 - .2 * smoothstep(.7, 2.6, x)) * smoothstep(.55, 1.1, x) * .55 * head);
    c += sheen * smoothstep(.055, .012, mark) * smoothstep(.6, 1.2, x) * smoothstep(4.2, 3., x) * .75;
    /* the jaw bulges behind the eye and falls into the neck */
    float jaw = exp(-pow((x - 2.35) / .62, 2.)) * smoothstep(.35, .8, y);
    c += sheen * jaw * .20 * max(dot(vec3(n * v, 0.), light) + .55, 0.);
    c *= 1. - .5 * smoothstep(2.9, 3.5, x) * smoothstep(4.3, 3.6, x);
    /* mouth line near the edge, nostril at the tip */
    c = mix(c, vec3(.01, .008, .02), smoothstep(.05, .015, abs(w - y - .085)) * smoothstep(.25, .6, x) * smoothstep(2.5, 1.9, x) * .8);
    c = mix(c, vec3(.0), smoothstep(.055, .03, length(vec2((x - .3) * .8, y - .17))));

    /* eye: narrow, set under a brow, with a slit that follows the cursor */
    vec2 e = vec2(x - 1.28, y - (.50 + .05 * (x - 1.28)));
    e = vec2(e.x * .97 - e.y * .22, e.x * .22 + e.y * .97);
    float lid = length(vec2(e.x / .23, e.y / .115));
    c = mix(c, vec3(.006, .004, .014), smoothstep(1.55, 1.05, lid));
    float in_eye = smoothstep(1.02, .9, lid);
    float turnTo = look.x * .05;
    float slit = abs(e.x - turnTo) / (.028 * (1. - .55 * pow(abs(e.y) / .115, 2.)) + .001);
    vec3 iris = mix(vec3(1., .60, .86), PINK * .78, smoothstep(.0, .2, length(e)));
    iris += vec3(.35, .12, .3) * pow(abs(sin(atan(e.y, e.x) * 9.)), 3.) * .5;
    iris = mix(vec3(.01, 0., .02), iris, smoothstep(.8, 1.25, slit));
    iris += vec3(1.) * smoothstep(.034, .012, length(e - vec2(-.07, -.035)));
    c = mix(c, iris, in_eye);
    /* light leaks from the eye onto the scales */
    c += PINK * .34 * exp(-dot(e, e) * 26.) * (1. - in_eye);
    /* brow ridge: a hard shadow with a lit edge, it cuts the top of the eye */
    float brow = y - (.40 + .10 * smoothstep(.7, 1.9, x));
    float ridge = smoothstep(.62, .95, x) * smoothstep(2.15, 1.75, x);
    c = mix(c, vec3(.02, .018, .045), smoothstep(.05, .0, abs(brow - .012)) * ridge);
    c += sheen * smoothstep(.04, .008, abs(brow + .04)) * ridge * .55;
  }
  float a = smoothstep(1., 1. - 1.6 / r, av) * tail;
  gl_FragColor = vec4(c * a, a + (1. - a) * .62 * tail * step(.5, r));
}`;

function createSnake() {
  const canvas = $('#snake-canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;

  let uniform;
  function setup() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { return false; }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    uniform = Object.fromEntries(['size', 'R', 'L', 'time', 'look'].map((k) => [k, gl.getUniformLocation(program, k)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [name, count, offset] of [['pos', 2, 0], ['body', 4, 8], ['side', 2, 24]]) {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, 32, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  if (!setup()) return null;
  /* a phone may take the graphics memory back while the page is in the background */
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { setup(); sharpen(); });

  const STEP = 5;
  /* half-width along the body, in units of R, from the snout back */
  const SHAPE = [[0, 0.1], [0.05, 0.25], [0.2, 0.4], [0.6, 0.55], [1.1, 0.68], [1.65, 0.88], [2.2, 1.06], [2.6, 1.07], [3.2, 0.8], [3.9, 0.55], [4.8, 0.58], [8, 0.82], [14, 1]];
  let W, H, R, L, path, keys, data, pins = [], windows = [];
  /* a second layer above the page shows the snake again where it passes in front of a screen */
  const front = $('#snake-front'), over = front.getContext('2d');

  const box = (selector) => boxOf($(selector));
  /* 'measure' lets go of everything that is held in place, so the page is measured as if it had not been scrolled */
  const boxOf = (el) => {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  /* Where the snake goes: beside every heading, behind every card. */
  function route() {
    const win = box('#hero-window'), hero = box('#home'), work = box('#work'), school = box('#school'), about = box('#about');
    const skills = box('#skills'), stack = box('#stack'), contact = box('#contact');
    const wide = W > 1180;
    /* it waits behind the opening and comes out from under its lower edge, where the big head has just left */
    const edge = $('#open').offsetHeight, end = hero.y + hero.h;
    const x = W * leave(), start = [[x, edge - L - 400], [x, edge - L * 0.5], [x, edge - R * 8]];
    const rest = wide
      ? [[x, edge + 20], [x, hero.y + 30], [win.x + win.w * 0.62, win.y - R * 1.15], [win.x + win.w * 0.9, win.y - R * 1.05], [W * 0.985, win.y + win.h * 0.3], [W * 0.97, win.y + win.h * 0.8], [W * 0.82, end - 30]]
      : [[x, edge + 20], [W * 0.78, hero.y + 34], [W * 0.42, hero.y + 72], [W * 0.1, hero.y + 84], [W * -0.03, hero.y + 170], [W * -0.02, win.y - 40], [W * 0.1, win.y + win.h * 0.5], [W * -0.02, win.y + win.h * 0.92], [W * -0.05, end - 24], [W * 0.26, end + 48]];
    const down = [];
    const heads = [[school, school.h], [about, about.h], [skills, skills.h], [stack, stack.h]];
    const top = parseFloat(getComputedStyle($('#work')).paddingTop);
    /* projects: past the heading, then through every scene */
    const row = box('.arc');
    pins = []; windows = [];
    const scenes = [];
    const pinned = matchMedia('(min-width: 1181px) and (min-height: 540px)').matches;
    /* where it turns back it goes round in a loop, wide enough for its own thickness */
    const loop = R * 2.6, bend = [W * 0.6, (work.y + row.y) / 2 - R * 0.6];
    if (wide) down.push([bend[0], bend[1] - loop], [bend[0] - loop, bend[1]], [bend[0], bend[1] + loop], [W * 0.84, bend[1] + loop + 6], [W * 1.02, row.y + row.h * 0.3], [W * 1.03, row.y + row.h * 0.75], [W * 0.86, row.y + row.h + 50]);
    else down.push([W * 0.9, work.y + top - 70], [W * 1.03, work.y + top + 20], [W * 1.02, row.y - 10], [W * 0.5, row.y + row.h * 0.45], [W * -0.04, row.y + row.h * 0.9]);
    $$('.stage').forEach((stage, i) => {
      const st = boxOf(stage), slab = stage.querySelector('.slab');
      if (!slab) return;
      const s = boxOf(slab), flip = i % 2;
      const x = (part, px = 0) => (flip ? s.x + s.w * (1 - part) - px : s.x + s.w * part + px);
      const show = boxOf(stage.querySelector('.scene-show')), around = stage.classList.contains('held');
      const hold = pinned ? st.h - H : around ? stage.querySelector('.scene-hold').offsetHeight - show.h : 0;
      /* over the numeral, behind the screen, round its outer edge and back in front of the corner */
      const at = wide
        ? [[x(0.16), s.y - s.h * 0.3], [x(0.34), s.y - s.h * 0.15], [x(0.56), s.y + s.h * 0.1], [x(0.86), s.y + s.h * 0.17], [x(1, R * 1.9), s.y + s.h * 0.28],
           [x(1, R * 2.3), s.y + s.h * 0.5], [x(1, R * 2.3), s.y + s.h * 0.74], [x(0.97), s.y + s.h * 0.92], [x(0.8), s.y + s.h * 0.98], [x(0.6), s.y + s.h + R * 0.4]]
        /* on narrow screens it crosses the number and goes right round the screen: behind its top, down the margin, along its lower edge and out */
        : around ? [[x(0.3), s.y - 74], [x(0.64), s.y - 8], [x(1, R * 1.3), s.y + s.h * 0.2], [x(1, R * 1.15), s.y + s.h * 0.55], [x(1, R * 0.9), s.y + s.h * 0.88], [x(0.92), s.y + s.h + R * 1.55],
           [x(0.5), s.y + s.h + R * 1.6], [x(0.1), s.y + s.h + R * 1.6], [x(0, R * -2.8), s.y + s.h + R * 4], [x(0, R * -4), st.y + st.h - 90], [x(0, R * -3), st.y + st.h - 6]]
        /* and where a screen isn't held it slides down inside the margin and never touches the words */
        : [[x(0.3), s.y - 74], [x(0.62), s.y + s.h * 0.08], [x(1, R * 2.6), s.y + s.h * 0.3], [x(1, R * 2), s.y + s.h * 0.55], [x(1, R * 1.05), s.y + s.h * 0.8], [x(1, R * 1.05), s.y + s.h + R * 2], [x(1, R * 2.4), s.y + s.h + R * 7], [x(1, R * 4), st.y + st.h - 40], [x(1, R * 3), st.y + st.h + 24]];
      /* it reaches the first screen from the right, so it turns back above its corner and goes on behind it */
      if (wide && !i) at.splice(0, 4, [x(0.3), s.y - loop * 0.9], [x(0.3) - loop, s.y + loop * 0.1], [x(0.3), s.y + loop * 1.1], [x(0.8), s.y + s.h * 0.2]);
      if (hold) {
        /* between two screens the shift fades out, from the last point of one to the first of the next */
        if (pinned) {
          const first = at[0][1], final = at.at(-1)[1], before = pins.at(-1);
          if (before) before.tail = first - before.y - before.h;
          pins.push({ y: st.y, from: st.y, h: final - st.y, hold, tail: hold + H * 0.3 });
          /* it comes round the edge as the screen arrives, waits there beside the text, and crosses the corner on the way out */
          const start = st.y - H * 0.5, beside = st.y + H * 0.12, leave = st.y + hold * 0.93, end = st.y + hold + H * 0.3;
          scenes.push({ from: down.length, when: at.map((_, k) => (k <= 5 ? start + (beside - start) * (k / 5) : leave + (end - leave) * ((k - 6) / (at.length - 7)))) });
        } else {
          const from = show.y - parseFloat(stage.style.getPropertyValue('--stick'));
          pins.push({ y: show.y, from, h: s.y + s.h + R * 2 - show.y, hold, tail: hold * 1.3 });
          const during = [0.05, 0.22, 0.4, 0.58, 0.76].map((part) => from + hold * part);
          scenes.push({ from: down.length, when: [from - H * 0.34, from - H * 0.2, from - H * 0.06, ...during, from + hold + H * 0.1] });
        }
      }
      down.push(...at);
      const middle = x(0.5), out = flip ? 0 : W;
      windows.push({ l: Math.min(middle, out), r: Math.max(middle, out), t: s.y + s.h * 0.64, b: s.y + s.h + R * 4, fade: around ? s.h * 0.3 : 0 });
    });
    /* past the short list it keeps to the edge of the page */
    const list = box('.also'), aside = wide ? W + R * 0.2 : W * 1.1;
    down.push([aside, list.y + (wide ? 0 : 40)], [aside, list.y + list.h - 20]);
    heads.forEach(([s, h], i) => {
      const title = s.y + top + (wide ? 40 : 30);
      if (s === skills && wide) { down.push([W * 0.004, s.y + top - 30], [W * 0.002, s.y + top + 210], [W * 0.1, s.y + top + 385], [W * 0.33, s.y + top + 400]); return; }
      if (!wide) {
        const under = s.y + top + $(`#${['school', 'about', 'skills', 'stack'][i]} .sec-hd`).offsetHeight;
        down.push([W * 0.9, title - 100], [W * 1.02, title - 20], [W * 1.04, under], [W * 0.7, under + 150]);
      } else down.push([W * 0.72, title - 210], [W * 0.7, title - 110], [W * 0.78, title - 20], [W * 0.92, title + 60], [W * 0.89, title + 200], [W * 0.66, title + 280]);
      let n = Math.max(1, Math.round((h - top - 200) / 620));
      /* the last section is left on the left side, or it would have to turn back on itself before the contacts */
      if (s === stack && n % 2 === 0) n--;
      /* on a wide page it crosses in equal steps, and the last one leaves room to turn before the next heading */
      const first = title + 280, lowest = s.y + h - loop * 2.5;
      for (let k = 0; k < n; k++) {
        const x = k % 2 ? W * 0.97 : W * 0.03, y = wide ? first + ((lowest - first) * (k + 1)) / n : title + 200 + ((h - top - 240) * (k + 0.75)) / n;
        if (!wide) { down.push([x, y]); continue; }
        const inner = k % 2 ? W * 0.9 : W * 0.1;
        down.push([inner, y - loop * 0.95], [x, y], [inner, y + loop * 0.95]);
      }
    });
    const close = contact.y + contact.h + (wide ? 82 : 44);
    down.push([W * 0.45, contact.y + top - 70], [W * 0.88, contact.y + top - 60], [W * 1.02, contact.y + contact.h * 0.55], [W * 0.95, close - 10], [W * 0.7, close + 4], [W * 0.5, close - 6], [W * (wide ? 0.34 : 0.3), close]);
    const shift = start.length + rest.length;
    return { points: [...start, ...rest, ...down], home: start.length - 1, scenes: scenes.map((p) => ({ ...p, from: p.from + shift })) };
  }

  /* No turn may be tighter than the body is thick, or the tube folds flat. On a circle two points of
     the path are a known distance apart. Where they are closer, both are pushed away from each other,
     so a hairpin opens into a round loop and everything else stays where it is. */
  function unfold(X, Y, n, rounds) {
    const tight = R * 1.8, spans = [0.8, 1.6, 2.6].map((part) => { const m = 2 * Math.round((tight * part) / 2 / STEP); return [m, 2 * tight * Math.sin((m * STEP) / 2 / tight)]; });
    for (let round = 0; round < rounds; round++) {
      for (const [m, apart] of spans) {
        for (let i = 1; i < n - m; i++) {
          const x = X[i + m] - X[i], y = Y[i + m] - Y[i], d = Math.hypot(x, y) || 0.01;
          if (d >= apart) continue;
          const push = ((apart - d) / d) * 0.12;
          X[i] -= x * push; Y[i] -= y * push; X[i + m] += x * push; Y[i + m] += y * push;
        }
      }
      for (let i = 1; i < n - 1; i++) {
        X[i] += ((X[i - 1] + X[i + 1]) / 2 - X[i]) * 0.5; Y[i] += ((Y[i - 1] + Y[i + 1]) / 2 - Y[i]) * 0.5;
      }
    }
  }

  function sharpen() {
    const ratio = sharpness(W, H);
    canvas.width = W * ratio; canvas.height = H * ratio;
    fit(front, over, W, H);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function layout() {
    W = innerWidth; H = tallest();
    sharpen();
    R = W > 1180 ? clamp(W * 0.027, 32, 46) : clamp(W * 0.05, 19, 34);
    L = W > 1180 ? R * 62 : R * 58;

    document.documentElement.classList.add('measure');
    const { points, home, scenes } = route();
    document.documentElement.classList.remove('measure');
    /* while a screen is held the head moves by the scroll, not by the height on the page */
    const when = new Map();
    for (const p of scenes) p.when.forEach((y, k) => when.set(p.from + k, y));
    path = []; keys = [];
    let s = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3));
      if (i >= home) keys.push([i === home ? 0 : Math.max(when.get(i) ?? b[1] - H * 0.56, keys.at(-1)[0] + 30), path.length]);
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        const at = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
        path.push([at(0), at(1), 0]);
      }
    }
    /* round off tight turns, then measure the curve */
    const half = Math.round((R * 3) / 3);
    for (let pass = 0; pass < 2; pass++) {
      const sum = [[0, 0]];
      for (const q of path) sum.push([sum.at(-1)[0] + q[0], sum.at(-1)[1] + q[1]]);
      path = path.map((q, i) => {
        const h = Math.min(half, i, path.length - 1 - i), n = 2 * h + 1;
        return [(sum[i + h + 1][0] - sum[i - h][0]) / n, (sum[i + h + 1][1] - sum[i - h][1]) / n, 0];
      });
    }
    s = 0;
    path.forEach((q, i) => { if (i) s += Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]); q[2] = s; });
    keys.forEach((k) => { k[1] = path[Math.min(k[1], path.length - 1)][2]; });
    /* the last stretch has to fit into the scroll that is left */
    const end = document.documentElement.scrollHeight - H;
    keys.push([end, s]);
    const from = keys.findLastIndex((k, i) => i < keys.length - 1 && k[0] < end * 0.86);
    for (let i = from + 1; i < keys.length; i++) keys[i][0] = keys[from][0] + ((end - keys[from][0]) * (i - from)) / (keys.length - 1 - from);
    /* even spacing, so a point is found by index */
    const even = [];
    for (let i = 0, want = 0; i < path.length - 1; i++) {
      while (want <= path[i + 1][2]) {
        const f = (want - path[i][2]) / (path[i + 1][2] - path[i][2] || 1);
        even.push([path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]);
        want += STEP;
      }
    }
    path = even;
    if (W > 1180) {
      const X = path.map((q) => q[0]), Y = path.map((q) => q[1]);
      unfold(X, Y, path.length, 40);
      path = X.map((x, i) => [x, Y[i]]);
    }
    data = new Float32Array((Math.ceil(L / STEP) + 60) * 2 * 8 + 400);
  }

  const goal = (y) => {
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < y) i++;
    const [a, b] = [keys[i - 1], keys[i]];
    return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  };
  const width = (u) => {
    const x = u / R;
    let i = 1;
    while (i < SHAPE.length && SHAPE[i][0] < x) i++;
    if (i === SHAPE.length) return R * Math.min(1, Math.max(0.02, (L - u) / (L * 0.42)) ** 0.75);
    const [a, b] = [SHAPE[i - 1], SHAPE[i]];
    let t = (x - a[0]) / (b[0] - a[0]);
    if (i > 2) t = t * t * (3 - 2 * t);
    return R * (a[1] + (b[1] - a[1]) * t);
  };
  /* A pinned scene stays on screen while the page scrolls, so its part of the path moves with it. */
  let held = [];
  function findHeld() {
    held = pins.filter((p) => scrollY > p.from && scrollY < p.y + p.h + p.hold + L);
    for (const p of held) p.slide = Math.min(scrollY - p.from, p.hold);
  }
  const pinned = (y) => {
    let off = 0;
    for (const p of held) {
      if (y < p.y - 60) continue;
      const { slide } = p, end = p.y + p.h;
      off += y < p.y ? slide * (1 - (p.y - y) / 60) : y <= end ? slide : slide * clamp(1 - (y - end) / p.tail, 0, 1);
    }
    return off;
  };

  /* The body: real points from the head back, each with its distance from the snout.
     Measured again every frame, because a pinned scene changes the lengths. */
  const MOST = 4096;
  const TX = new Float32Array(MOST), TY = new Float32Array(MOST), TD = new Float32Array(MOST);
  const SX = new Float64Array(MOST + 1), SY = new Float64Array(MOST + 1);
  const MX = new Float32Array(MOST), MY = new Float32Array(MOST), MU = new Float32Array(MOST);
  let count = 0, glance = 0;
  function trace(headAt) {
    findHeld();
    const from = clamp(headAt / STEP, 0, path.length - 1.001);
    let k = from | 0, far = 0;
    const f = from - k, low = path[k][1] + pinned(path[k][1]), high = path[k + 1][1] + pinned(path[k + 1][1]);
    let x = path[k][0] + (path[k + 1][0] - path[k][0]) * f, y = low + (high - low) * f;
    TX[0] = x; TY[0] = y; TD[0] = 0; count = 1;
    for (; k >= 0 && far < L + 20 && count < MOST; k--) {
      const qx = path[k][0], qy = path[k][1] + pinned(path[k][1]), step = Math.hypot(qx - x, qy - y);
      if (step < 0.5) continue;
      far += step; x = qx; y = qy;
      TX[count] = x; TY[count] = y; TD[count++] = far;
    }
    if (count < 2) { TX[1] = x - 1; TY[1] = y; TD[1] = 1; count = 2; }
    relax();
  }
  /* a held scene squeezes the path between two screens: round it off, the snout stays where it is */
  function relax() {
    const reach = Math.round((R * (W > 1180 ? 2.1 : 1.7)) / STEP);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) { SX[i + 1] = SX[i] + TX[i]; SY[i + 1] = SY[i] + TY[i]; }
      for (let i = 1; i < count - 1; i++) {
        const h = Math.min(reach, i, count - 1 - i), m = 2 * h + 1;
        TX[i] = (SX[i + h + 1] - SX[i - h]) / m; TY[i] = (SY[i + h + 1] - SY[i - h]) / m;
      }
    }
    for (let i = 1; i < count; i++) TD[i] = TD[i - 1] + Math.max(0.01, Math.hypot(TX[i] - TX[i - 1], TY[i] - TY[i - 1]));
  }
  /* the point at a distance from the snout lands in px, py */
  let hint = 0, px = 0, py = 0;
  const find = (u) => {
    if (hint >= count - 1 || TD[hint] > u) hint = 0;
    while (hint < count - 2 && TD[hint + 1] < u) hint++;
    const f = (u - TD[hint]) / (TD[hint + 1] - TD[hint] || 1);
    px = TX[hint] + (TX[hint + 1] - TX[hint]) * f; py = TY[hint] + (TY[hint + 1] - TY[hint]) * f;
  };
  const point = (u) => { find(u); return [px, py]; };

  let now = null, look = [0, 0], hand = null, o = 0;
  const put = (x, y, u, v, r, kind, nx, ny) => {
    data[o] = x; data[o + 1] = y; data[o + 2] = u; data[o + 3] = v; data[o + 4] = r; data[o + 5] = kind; data[o + 6] = nx; data[o + 7] = ny; o += 8;
  };
  function draw(headAt, scroll, time) {
    trace(headAt);
    /* where the body is cut into strips: from the tail, denser at the head */
    let n = 0;
    for (let u = L; u > R * 5; u -= 7 * quality.mesh) MU[n++] = u;
    for (let u = R * 5; u > 0; u -= 1.6 * quality.mesh) MU[n++] = u;
    MU[n++] = 0;

    /* the head turns a little towards the cursor */
    const neck = R * 6;
    if (hand) {
      const [ax, ay] = point(0), [bx, by] = point(R * 3);
      const line = Math.atan2(ay - by, ax - bx), to = Math.atan2(hand[1] + scroll - ay, hand[0] - ax);
      const near = 1 - clamp((Math.hypot(hand[0] - ax, hand[1] + scroll - ay) - 320) / 500, 0, 1);
      const want = clamp(Math.atan2(Math.sin(to - line), Math.cos(to - line)), -0.7, 0.7) * 0.55 * near;
      glance += (want - glance) * 0.06;
      look[0] = clamp(Math.sin(to - line) * 1.4, -1, 1) * near;
    }

    o = 0;
    if (data.length < n * 16 + 400) data = new Float32Array(n * 16 + 400);
    /* the centre line first: going from the tail, the search for a point starts over, so walk from the head */
    hint = 0;
    for (let i = n - 1; i >= 0; i--) {
      const u = MU[i];
      find(Math.max(0, u - 6)); const xa = px, ya = py;
      find(u); const x = px, y = py;
      find(u + 6);
      const l = Math.hypot(xa - px, ya - py) || 1, nx = (py - ya) / l, ny = (xa - px) / l;
      const sway = Math.sin(u / (R * 4.2) - time * 1.1) * R * 0.13 * Math.min(1, u / (R * 5) + 0.25);
      const bow = u < neck ? (1 - u / neck) ** 2 * neck * 0.5 * glance : 0;
      MX[i] = x + nx * (sway + bow); MY[i] = y + ny * (sway + bow) - scroll;
      while (hint > 0 && TD[hint] > u - 12) hint--;
    }
    let hx = 0, hy = 0, tx = 1, ty = 0;
    for (let i = 0; i < n; i++) {
      const u = MU[i], next = Math.min(i + 2, n - 1), last = Math.max(i - 2, 0), r = width(u), reach = r + R * 0.5;
      hx = MX[i]; hy = MY[i]; tx = MX[next] - MX[last]; ty = MY[next] - MY[last];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      put(hx - ty * reach, hy + tx * reach, u, reach, r, 0, -ty, tx);
      put(hx + ty * reach, hy - tx * reach, u, -reach, r, 0, -ty, tx);
    }
    const bodyCount = o / 8;

    /* tongue */
    const beat = time % 4.2, flick = beat < 0.9 ? Math.sin((beat / 0.9) * Math.PI) : 0;
    const reach = R * 1.5 * flick, bend = Math.sin(time * 26) * 0.22 * flick;
    if (flick > 0.03) {
      const strip = (x0, y0, x1, y1, w0, w1) => {
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const quad = [[x0, y0, w0, 1], [x0, y0, w0, -1], [x1, y1, w1, 1], [x0, y0, w0, -1], [x1, y1, w1, 1], [x1, y1, w1, -1]];
        for (const [x, y, w, side] of quad) put(x + nx * w * side, y + ny * w * side, 0, side * w, w, 1, nx, ny);
      };
      const mx = hx + tx * reach * 0.62 - ty * bend * R * 0.5, my = hy + ty * reach * 0.62 + tx * bend * R * 0.5;
      strip(hx - tx * R * 0.2, hy - ty * R * 0.2, mx, my, R * 0.085, R * 0.075);
      for (const k of [1, -1]) strip(mx, my, mx + tx * reach * 0.42 - ty * (k * 0.3 + bend) * reach * 0.6, my + ty * reach * 0.42 + tx * (k * 0.3 + bend) * reach * 0.6, R * 0.07, R * 0.03);
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.uniform2f(uniform.size, W, H);
    gl.uniform1f(uniform.R, R); gl.uniform1f(uniform.L, L); gl.uniform1f(uniform.time, time);
    gl.uniform2f(uniform.look, look[0], look[1]);
    if (o / 8 > bodyCount) gl.drawArrays(gl.TRIANGLES, bodyCount, o / 8 - bodyCount);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, bodyCount);
    overlay(scroll);
  }

  let shown = false;
  function overlay(scroll) {
    if (shown) { over.clearRect(0, 0, W, H); shown = false; }
    for (const w of windows) {
      const lift = pinned(w.t) - scroll, t = w.t + lift, b = w.b + lift;
      if (b < 0 || t > H) continue;
      over.save();
      over.beginPath(); over.rect(w.l, t, w.r - w.l, b - t); over.clip();
      over.drawImage(canvas, 0, 0, W, H);
      /* the body comes to the front little by little, so there is no cut */
      if (w.fade) {
        const mist = over.createLinearGradient(0, t, 0, t + w.fade);
        mist.addColorStop(0, '#000'); mist.addColorStop(1, '#0000');
        over.globalCompositeOperation = 'destination-out'; over.fillStyle = mist; over.fillRect(w.l, t, w.r - w.l, w.fade);
      }
      over.restore();
      shown = true;
    }
  }

  layout();
  let arrival;
  const spots = [];
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hand = [e.clientX, e.clientY]; }, { passive: true });

  return {
    layout,
    adapt(change) { if (change === 'scale') sharpen(); },
    get radius() { return R; },
    get head() { return now === null ? null : point(0); },
    /* centre line in page coordinates, thinned out, for whatever wants to make room for the body */
    spine() {
      let i = 0;
      if (now !== null) for (let u = R * 0.4; u < L * 0.97; u += R * 0.7) {
        find(u);
        const spot = spots[i++] ??= [0, 0, 0];
        spot[0] = px; spot[1] = py; spot[2] = width(u);
      }
      spots.length = i;
      return spots;
    },
    frame(dt, ms) {
      const target = goal(scrollY);
      /* the first visit starts with the snake outside the page */
      if (now === null) { now = scrollY < 40 && !calm.matches ? Math.max(target - R * 48, 0) : target; arrival = { at: ms, from: now }; }
      const landing = 1 - Math.min(1, (ms - arrival.at) / 2000);
      if (landing > 0 && scrollY < 40) {
        now = target + (arrival.from - target) * landing ** 3;
        draw(now, scrollY, ms / 1000);
        return;
      }
      /* after a jump through the menu, come in from nearby instead of racing across the whole page */
      const gap = target - now;
      if (Math.abs(gap) > L * 1.3) now = target - Math.sign(gap) * L * 0.5;
      now += (target - now) * (1 - Math.exp(-dt * 3.4));
      draw(now, scrollY, ms / 1000);
    },
  };
}

/* ── Dust: drifts up, moves away from the cursor and links to it ── */
function createDust() {
  const canvas = $('#bg-canvas'), ctx = canvas.getContext('2d');
  let W, H, dots = [], words = [], drawn = null;
  /* a dot next to a letter reads as a comma, so dots fade out over text */
  const clear = (x, y) => {
    for (const [l, t, r, b] of words) {
      const away = Math.max(l - x, x - r, t - y, y - b);
      if (away < 24) return Math.max(0, away) / 24;
    }
    return 1;
  };
  const at = { x: -999, y: -999 };
  addEventListener('pointermove', (e) => { at.x = e.clientX; at.y = e.clientY; }, { passive: true });

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      /* dots that are no longer wanted fade out before they go */
      d.show += ((i < dots.length * quality.dust ? 1 : 0) - d.show) * Math.min(1, dt * 2);
      if (d.show < 0.02) continue;
      const dx = d.x - at.x, dy = d.y - at.y, near = Math.hypot(dx, dy) || 1;
      if (near < 170) {
        d.vx += (dx / near) * dt * 26; d.vy += (dy / near) * dt * 26;
        ctx.strokeStyle = `rgba(150,140,248,${0.4 * (1 - near / 170)})`;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(at.x, at.y); ctx.stroke();
      }
      d.vx *= 0.96; d.vy *= 0.96;
      d.x = (d.x + d.vx * dt * 8 + W) % W;
      d.y = (d.y + (d.vy * 8 - 9 * d.z) * dt + H) % H;
      ctx.fillStyle = d.pink ? '#ec4899' : '#818cf8';
      ctx.globalAlpha = d.show * (0.25 + d.z * 0.5) * clear(d.x, d.y + scrollY);
      ctx.beginPath(); ctx.arc(d.x, d.y, d.z * 1.9, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function layout() {
    const captions = innerWidth > 1180 ? [] : $$('.scene-stack');
    words = [...$$('.hero-copy, .kpis, .sec-hd > *, .arc'), ...captions].map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top + scrollY, r.right, r.bottom + scrollY];
    });
    /* a pinned project stays on screen while its stage scrolls by */
    for (const el of $$('.scene-text')) {
      const r = el.getBoundingClientRect(), s = el.closest('.stage').getBoundingClientRect();
      words.push([r.left, s.top + scrollY, r.right, s.bottom + scrollY]);
    }
    if (innerWidth === W && tallest() === H) return;
    [W, H] = fit(canvas, ctx, innerWidth, tallest());
    dots = Array.from({ length: Math.round(clamp(W * H / 17000, 26, 80)) }, () => ({
      x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7, vx: 0, vy: 0, show: 1, pink: Math.random() < 0.35,
    }));
    draw(0);
  }
  layout();
  return {
    layout,
    adapt(change) { if (change === 'scale') { fit(canvas, ctx, W, H); draw(0); } },
    frame(dt) {
      if (!calm.matches) draw(dt);
      else if (drawn !== scrollY) { drawn = scrollY; draw(0); }
    },
  };
}

/* ── Line field: hangs like cloth behind the first and the last screen. The snake
   pushes the lines apart as it passes, and the cursor drags them. ── */
function createField(snake, canvas, measure, finale, slide = () => 0) {
  const ctx = canvas.getContext('2d');
  const beside = [];
  let W, H, base = 0, Y = 0, drawn = null, began = null, gap, step, cols, rows, points, line, ink;
  const hand = { x: -999, y: -999, vx: 0, vy: 0 };
  addEventListener('pointermove', (e) => {
    const x = e.clientX, y = e.clientY + scrollY - Y;
    if (hand.x > -900) { hand.vx += clamp(x - hand.x, -40, 40) * 0.5; hand.vy += clamp(y - hand.y, -40, 40) * 0.5; }
    hand.x = x; hand.y = y;
  }, { passive: true });

  function layout(again) {
    const [y, h] = measure(), w = innerWidth;
    base = Y = y; drawn = null; canvas.style.top = `${Y}px`;
    if (w === W && h === H && !again) return;
    [W, H] = fit(canvas, ctx, w, h);
    gap = (W > 760 ? 19 : 15) * quality.gap; step = 14 * Math.min(quality.gap, 1.4);
    cols = Math.ceil(W / gap) + 3; rows = Math.ceil(H / step) + 3;
    points = new Float32Array(cols * rows * 4); /* offset x, y and speed x, y */
    line = new Float32Array(rows * 2);
    /* quiet under the words, brighter where the snake lives */
    ink = ctx.createLinearGradient(0, 0, W, 0);
    const stops = finale ? [[0, '#3b3a80'], [0.5, '#7a4fb8'], [1, '#a8487f']] : W > 1180
      ? [[0, '#262b55'], [0.42, '#30305f'], [0.52, '#6a5fd6'], [0.8, '#b04fb0'], [1, '#93408c']]
      : [[0, '#262a52'], [0.7, '#352c5c'], [1, '#8a3f86']];
    for (const [at, colour] of stops) ink.addColorStop(at, colour);
  }

  function frame(dt, ms) {
    Y = base + slide();
    if (scrollY > Y + H || scrollY + innerHeight < Y || document.hidden) return;
    if (calm.matches && drawn === scrollY) return;
    drawn = scrollY;
    const t = calm.matches ? 8 : ms / 1000, R = snake ? snake.radius : 30, room = R * (snake?.room ?? 4.6);
    const spine = snake ? snake.spine() : [];
    const pull = calm.matches ? 1 : 1 - Math.exp(-dt * 9), slow = Math.exp(-dt * 5);
    /* when the page opens, the lines drop from the top, one after another */
    began ??= ms;
    const age = finale || calm.matches || scrollY > 40 ? 9 : (ms - began) / 1000;
    /* only the rows on the screen, and for each row only the parts of the body near it */
    const top = clamp(Math.floor((scrollY - Y) / step) - 6, 0, rows - 1), end = clamp(Math.ceil((scrollY - Y + innerHeight) / step) + 8, 0, rows);
    for (let r = top; r < end; r++) {
      const list = beside[r] ??= [], y = (r - 1) * step + Y;
      list.length = 0; list.left = 1e9; list.right = -1e9;
      for (const spot of spine) {
        if (Math.abs(y - spot[1]) >= room) continue;
        list.push(spot);
        list.left = Math.min(list.left, spot[0] - room); list.right = Math.max(list.right, spot[0] + room);
      }
    }
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    for (let c = 0; c < cols; c++) {
      const drop = age > 2.5 ? 1 : clamp((age - Math.abs(c / cols - 0.62) * 1.1) / 1.1, 0, 1), low = rows * (1 - (1 - drop) ** 3);
      const x0 = (c - 1) * gap, slowWave = Math.sin(x0 * 0.0042 + t * 0.17) * 2.1 + t * 0.32, quickWave = x0 * 0.006 - t * 0.24;
      let bent = false;
      for (let r = top; r < end; r++) {
        const y0 = (r - 1) * step, i = (c * rows + r) * 4;
        let x = x0 + Math.sin(y0 * 0.0052 + slowWave) * gap * 1.5 + Math.sin(y0 * 0.011 + quickWave) * gap * 0.55;
        let y = y0;
        let near = 1e9, at = null;
        const list = beside[r];
        if (x > list.left && x < list.right) {
          for (const s of list) {
            const dx = x - s[0], dy = y + Y - s[1], d = dx * dx + dy * dy;
            if (d < near) { near = d; at = s; }
          }
        }
        if (at && near < room * room) {
          const d = Math.sqrt(near) || 1, edge = at[2] * (snake.push ?? 1.25), to = edge + d * (room - edge) / room;
          x += (x - at[0]) / d * (to - d); y += (y + Y - at[1]) / d * (to - d);
          bent = true;
        }
        const hx = x - hand.x, hy = y - hand.y, reach = 1 - Math.min(1, Math.hypot(hx, hy) / 170);
        if (reach > 0) { points[i + 2] += hand.vx * reach * reach * 26 * dt * 9; points[i + 3] += hand.vy * reach * reach * 26 * dt * 3; }
        points[i + 2] *= slow; points[i + 3] *= slow;
        line[r * 2] = x - x0; line[r * 2 + 1] = y - y0;
      }
      /* iron out the corners where a line changes sides of the body */
      for (let pass = 0; bent && pass < 4; pass++) {
        for (let j = top * 2 + 2; j < end * 2 - 2; j++) line[j] = (line[j - 2] + 2 * line[j] + line[j + 2]) / 4;
      }
      let fromX = 0, fromY = 0;
      for (let r = top; r < end; r++) {
        const i = (c * rows + r) * 4;
        points[i] += (line[r * 2] - points[i]) * pull + points[i + 2] * dt;
        points[i + 1] += (line[r * 2 + 1] - points[i + 1]) * pull + points[i + 3] * dt;
        const px = x0 + points[i], py = (r - 1) * step + points[i + 1];
        if (r > low) continue;
        /* a curve through the points, so no corner shows on a sharp screen */
        if (r > top) ctx.quadraticCurveTo(fromX, fromY, (fromX + px) / 2, (fromY + py) / 2); else ctx.moveTo(px, py);
        fromX = px; fromY = py;
      }
    }
    hand.vx *= 0.8; hand.vy *= 0.8;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  layout();
  return {
    layout: () => layout(), frame,
    adapt(change) {
      if (change === 'scale') layout(true);
      if (change !== 'gap') return;
      /* fewer lines: the field fades out, changes, and fades in again */
      canvas.style.opacity = 0;
      setTimeout(() => { layout(true); canvas.style.opacity = ''; }, 500);
    },
  };
}

/* ── Light: the snake's head shines on the cards that it passes ── */
function createLight(snake) {
  const cards = $$('.tool, .tile, .matrix-wrap, .stack, .contact').map((el) => ({ el, lit: false }));
  const REACH = 420;
  function layout() {
    for (const c of cards) {
      const r = c.el.getBoundingClientRect();
      Object.assign(c, { x: r.left, y: r.top + scrollY, w: r.width, h: r.height });
    }
  }
  function frame() {
    const head = snake.head;
    if (!head) return;
    for (const c of cards) {
      const x = head[0] - c.x, y = head[1] - c.y;
      const lit = x > -REACH && y > -REACH && x < c.w + REACH && y < c.h + REACH;
      if (lit) { c.el.style.setProperty('--lx', `${x.toFixed(1)}px`); c.el.style.setProperty('--ly', `${y.toFixed(1)}px`); }
      if (lit !== c.lit) { c.lit = lit; c.el.classList.toggle('lit', lit); }
    }
  }
  layout();
  return { layout, frame };
}

/* ── One clock for everything that moves. It also watches how often the screen really
   gets a new frame. When that stays below about 50 a second, one thing is made cheaper,
   and the clock measures again. After some seconds of smooth frames one thing comes back. ── */
function runScene() {
  const snake = createSnake();
  const face = createFace(), opening = $('#open'), hero = $('#home'), last = $('#contact');
  const parts = [
    snake,
    snake && createLight(snake),
    createField(snake, $('#field'), () => [hero.offsetTop, hero.offsetHeight]),
    face,
    createField(face, $('#field-open'), () => [0, opening.firstElementChild.offsetHeight], false, () => face?.slide ?? clamp(scrollY, 0, opening.offsetHeight - innerHeight)),
    createField(snake, $('#field-end'), () => [last.offsetTop, document.body.scrollHeight - last.offsetTop], true),
    createDust(),
  ].filter(Boolean);
  const first = parts.slice(-4, -2); /* the opening and its lines */
  let covered = 0;
  new ResizeObserver(() => { covered = opening.offsetHeight - tallest(); parts.forEach((part) => part.layout()); }).observe(document.body);
  /* the first seconds, while the page still loads, say nothing about the device */
  const gaps = new Float32Array(45);
  let before = 0, seen = -240, step = 0, calmFor = 0, lowest = 0;
  function change(to) {
    const what = SAVINGS[Math.min(step, to)][0];
    step = to;
    Object.assign(quality, BEST, Object.fromEntries(SAVINGS.slice(0, step)));
    parts.forEach((part) => part.adapt?.(what));
    if (step === SAVINGS.length) dispatchEvent(new Event('slow'));
    seen = -30;
  }
  function watch(gap) {
    /* a hidden page or a one-off pause says nothing about the device */
    if (gap > 250 || document.hidden) return;
    if (seen >= 0) gaps[seen] = gap;
    if (++seen < gaps.length) return;
    seen = 0;
    if (gaps.sort()[30] > 20) {
      /* a step that was taken back too early is not taken back again */
      if (calmFor < 0) lowest = step + 1;
      calmFor = 0;
      if (step < SAVINGS.length) change(step + 1);
    } else if (step > lowest && ++calmFor > 7) { change(step - 1); calmFor = -7; }
  }
  requestAnimationFrame(function tick(ms) {
    const gap = ms - before, dt = clamp(gap / 1000, 0.001, 0.05);
    before = ms;
    if (!calm.matches) watch(gap);
    /* nothing else can be seen while the opening fills the window */
    for (const part of scrollY < covered ? first : parts) part.frame(dt, ms);
    requestAnimationFrame(tick);
  });
}

runScene();
