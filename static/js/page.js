"use strict";

const mouse = matchMedia('(hover: hover) and (pointer: fine)');

/* ── Headline: every letter is a small reel that stops on the right letter.
   The real text stays in place underneath, so nothing on the page moves. ── */
async function headline() {
  const title = $('h1'), pool = [...'IiltjrsfaecnuhdkEFLSTBD1!:/{}'];
  await document.fonts.ready;
  if (calm.matches || title.getBoundingClientRect().bottom < 0) return;

  // Only letters about as wide as the final one, so neighbours never collide.
  const pen = document.createElement('canvas').getContext('2d');
  pen.font = getComputedStyle(title.children[0]).font;
  const wide = (letter) => pen.measureText(letter).width;
  const similar = (letter) => pool.filter((l) => l !== letter && wide(l) <= wide(letter) * 1.02)
    .sort((a, b) => wide(b) - wide(a)).slice(0, 4);

  async function roll() {
    if (title.classList.contains('rolling')) return;
    const origin = title.getBoundingClientRect(), reels = [];
    for (const line of title.children) {
      const word = line.getBoundingClientRect(), tint = line.classList.contains('grad'), node = line.firstChild;
      const { fontSize } = getComputedStyle(line), high = parseFloat(fontSize) * 1.24;
      [...node.data].forEach((letter, i) => {
        if (!letter.trim()) return;
        const range = document.createRange();
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect(), reel = document.createElement('i');
        reel.className = tint ? 'reel tint' : 'reel';
        Object.assign(reel.style, { left: `${r.left - origin.left}px`, top: `${r.top - origin.top + r.height / 2 - high / 2}px`, height: `${high}px`, lineHeight: `${high}px`, fontStyle: 'normal' });
        const strip = document.createElement('i');
        strip.style.cssText = 'display:block;font-style:normal';
        const near = similar(letter);
        /* the reel starts on an empty place, so the line appears letter by letter */
        const letters = [letter, ...Array.from({ length: 3 }, () => near[(Math.random() * near.length) | 0] ?? letter), '\u00a0'];
        for (const each of letters) {
          const b = document.createElement('b');
          b.textContent = each;
          if (tint) { b.style.backgroundSize = `${word.width}px 100%`; b.style.backgroundPosition = `${word.left - r.left}px 0`; }
          strip.append(b);
        }
        reel.append(strip);
        reels.push([reel, strip, high * (letters.length - 1)]);
      });
    }
    title.append(...reels.map(([reel]) => reel));
    title.classList.add('rolling');
    await Promise.all(reels.map(([, strip, far], i) => strip.animate(
      [{ transform: `translateY(${-far}px)` }, { transform: 'none' }],
      { duration: 900, delay: i * 42, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)', fill: 'both' },
    ).finished));
    title.classList.remove('rolling');
    reels.forEach(([reel]) => reel.remove());
  }

  /* it waits below the opening, unseen, and spins up when it arrives */
  title.classList.add('waiting');
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    watch.disconnect(); roll(); title.classList.remove('waiting');
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.4 }).observe(title);
  if (mouse.matches) title.addEventListener('pointerenter', roll);
}

/* ── Android can enlarge every text on a page, while boxes keep their size. Reading text
   grows with that setting. The headlines and the project screens are drawings made to fit
   the width, so their letters are scaled back by the same amount. ── */
let zoom = 1;
async function textSize() {
  await document.fonts.load('100px "JetBrains Mono"');
  const probe = document.createElement('span');
  probe.textContent = 'M'.repeat(10);
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:400 100px/1 "JetBrains Mono"';
  document.body.append(probe);
  const now = probe.offsetWidth / 600; /* every letter of this font is 0.6 em wide */
  probe.remove();
  if (now < 1.03 || now > 4) return;
  zoom = now;
  document.documentElement.style.setProperty('--zoom', zoom.toFixed(3));
  const isFont = (rule) => rule instanceof CSSFontFaceRule;
  const sheet = [...document.styleSheets].find((s) => (!s.href || s.href.startsWith(location.origin)) && [...s.cssRules].some(isFont));
  for (const rule of [...sheet.cssRules].filter(isFont)) {
    const name = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
    sheet.insertRule(rule.cssText.replace(/font-family:[^;]+;/, `font-family: "${name} Fit"; size-adjust: ${(100 / zoom).toFixed(1)}%;`), sheet.cssRules.length);
  }
  sheet.insertRule('.demo.demo { font-family: "Inter Fit", sans-serif; --head: "Syne Fit", sans-serif; --mono: "JetBrains Mono Fit", monospace; }', sheet.cssRules.length);
  dispatchEvent(new Event('textsize'));
}

/* ── The opening ends by itself, or at once when the visitor does anything ── */
function opening() {
  const root = document.documentElement;
  const end = () => { root.classList.add('opened'); for (const type of ['scroll', 'keydown', 'pointerdown']) removeEventListener(type, end); };
  for (const type of ['scroll', 'keydown', 'pointerdown']) addEventListener(type, end, { passive: true });
  if (calm.matches || scrollY > 40) end(); else setTimeout(end, 2600);
}

/* ── Projects: every one is a scene. It arrives, holds the screen, and leaves ── */
function stages() {
  const work = $('#work'), arc = $('.arc'), rail = $('#rail'), ticks = [...rail.children], numerals = [...$('#numerals').children];
  const list = $$('.stage').map((el, i) => ({ el, slab: el.querySelector('.slab'), show: el.querySelector('.scene-show'), number: numerals[i] }));
  const root = document.documentElement;
  let H, pinned, last = -1, slow = false;

  for (const { slab } of list) slab?.append(...['side', 'under'].map((name) => Object.assign(document.createElement('i'), { className: name })));
  arc.style.setProperty('--n', list.length);
  const wake = () => list.forEach(({ el }) => el.classList.add('live', 'still'));
  if (!calm.matches) wake();

  const place = (el) => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  /* Below the desktop a screen is held in place for a while, if it fits between the menu and the lower edge.
     The space it gets doesn't change when a phone hides its address bar. */
  function hold(s) {
    const room = root.clientHeight, bar = innerWidth > 760 ? 92 : 84;
    const up = s.slab.offsetTop, size = s.slab.offsetWidth / 2.14, blank = up - size * 0.5, seen = s.show.offsetHeight - blank;
    const spare = room - bar - seen, held = !pinned && innerWidth <= 1180 && spare > 0 && !calm.matches;
    s.stick = held ? Math.round(bar - blank + spare * 0.42) : 0;
    for (const el of [s.el, s.number]) { el.classList.toggle('held', held); el.style.setProperty('--stick', `${s.stick}px`); }
  }
  function measure() {
    H = innerHeight;
    root.classList.add('measure');
    pinned = matchMedia('(min-width: 1181px) and (min-height: 540px)').matches;
    list.forEach((s) => s.slab && hold(s));
    list.forEach((s, i) => {
      s.top = place(s.el)[1]; s.height = s.el.offsetHeight; s.middle = s.top + s.height / 2;
      s.number.hidden = !s.slab;
      if (!s.slab) return;
      const [x, y] = place(s.slab), w = s.slab.offsetWidth, h = s.slab.offsetHeight, up = y - s.top;
      s.middle = y + h / 2;
      if (!pinned) {
        const box = place(s.show)[1], held = s.el.classList.contains('held'), tall = s.show.offsetHeight, spare = held ? s.show.parentElement.offsetHeight - tall : 0;
        /* scroll positions: the screen stands straight from the first to the second, then leaves */
        s.rest = held ? box - s.stick : Math.min(y + h - H * 0.94, y - H * 0.3);
        s.leave = Math.max(y + spare - (held ? 128 : 84), s.rest + spare + H * 0.08);
        s.gone = Math.max(h * 0.85, H * 0.34);
        s.number.style.setProperty('--tall', `${tall}px`);
        if (held) { s.numberTop = box; s.numberTall = tall + spare; } else { s.numberTop = s.top; s.numberTall = s.height; }
      } else { s.numberTop = s.top; s.numberTall = s.height; }
      /* the number stands behind the screen, two thirds of it above the edge */
      const set = (name, value) => s.number.style.setProperty(name, `${Math.round(value)}px`);
      set('--size', 100);
      const part = s.number.querySelector('b').offsetWidth / 100, flip = i % 2;
      /* below the desktop all numbers have one size: the widest, 06, is 2.14 em wide and fills the row */
      const wide = innerWidth > 1180, size = wide ? Math.min(w * 0.5, up * 1.9) : w / 2.14;
      s.number.style.top = `${s.numberTop}px`; s.number.style.height = `${s.numberTall}px`;
      const at = y - s.numberTop;
      set('--size', size / zoom); set('--y', at - size * 0.5);
      set('--x', !wide ? x - size * 0.06 : flip ? x + w * 0.97 - size * part : x + w * 0.03);
      set('--gx', x - w * 0.22); set('--gw', w * 1.44); set('--gy', at - h * 0.42); set('--gh', h * 1.84);
    });
    $('#numerals').classList.add('placed');
    arc.y = place(arc)[1]; arc.tall = arc.offsetHeight;
    root.classList.remove('measure');
    last = -1;
  }

  function update() {
    if (scrollY === last) return;
    last = scrollY;
    let here = -1;
    list.forEach((s, i) => {
      let t;
      if (pinned) {
        const spare = s.height - H;
        t = clamp((s.top - scrollY) / H, 0, 1) - clamp((scrollY - s.top - spare) / H, 0, 1);
      } else if (scrollY < s.rest) {
        t = clamp((s.rest - scrollY) / (H * 0.68), 0, 1) ** 1.2;
      } else t = -(clamp((scrollY - s.leave) / s.gone, 0, 1) ** 1.25);
      if (Math.abs(t) < 0.3 && s.el.classList.contains('still')) s.el.classList.remove('still');
      if (calm.matches || (slow && !pinned)) t = 0;
      if (s.top < scrollY + H * 0.5 && s.top + s.height > scrollY + H * 0.5) here = i;
      if (t === s.t) return;
      s.t = t;
      const value = (Math.sign(t) * Math.abs(t) ** 1.1).toFixed(4);
      s.el.style.setProperty('--t', value);
      s.number.style.setProperty('--t', value);
      const moving = Math.abs(t) > 0.0004;
      if (moving !== s.moving) { s.moving = moving; for (const el of [s.el, s.number.firstElementChild]) el.classList.toggle('moving', moving); }
    });
    ticks.forEach((a, i) => {
      a.classList.toggle('here', i === here);
      if (i === here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    rail.classList.toggle('on', here >= 0);
    const seen = (scrollY + H - arc.y) / (H + arc.tall);
    if (seen > 0 && seen < 1 && !calm.matches && !arc.querySelector(':focus-visible')) arc.style.setProperty('--turn', `${((0.5 - seen) * list.length * (innerWidth > 760 ? 11 : 13.5)).toFixed(2)}deg`);
  }

  /* a project in the row may be out of sight, so the row turns to the one in focus */
  arc.addEventListener('focusin', (e) => {
    const link = e.target.closest('a');
    if (link?.matches(':focus-visible')) arc.style.setProperty('--turn', `calc(${[...arc.children].indexOf(link) - (list.length - 1) / 2} * var(--step))`);
  });

  measure(); update();
  new ResizeObserver(() => { measure(); update(); }).observe(document.body);
  addEventListener('scroll', update, { passive: true });
  addEventListener('textsize', () => { measure(); update(); });
  /* a phone that can't keep up shows the screens standing still */
  addEventListener('slow', () => { slow = true; last = -1; update(); });

  addEventListener('motion', () => { wake(); measure(); update(); });

  if (!mouse.matches) return;
  for (const s of list) {
    if (!s.slab) continue;
    s.show.addEventListener('pointermove', (e) => {
      if (calm.matches) return;
      const r = s.show.getBoundingClientRect();
      s.slab.style.setProperty('--py', (((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(2));
      s.slab.style.setProperty('--px', (((e.clientY - r.top) / r.height - 0.5) * 7).toFixed(2));
    });
    s.show.addEventListener('pointerleave', () => { s.slab.style.setProperty('--py', 0); s.slab.style.setProperty('--px', 0); });
  }
}

/* ── Phone menu ── */
function menu() {
  const button = $('.menu-button'), root = document.documentElement;
  const set = (open) => { root.classList.toggle('menu-open', open); button.setAttribute('aria-expanded', open); };
  button.addEventListener('click', () => set(!root.classList.contains('menu-open')));
  $('#menu').addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { set(false); button.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', () => set(false));
}

/* ── Small things that answer the visitor ── */
function details() {
  const nav = $('#nav'), bar = $('#scroll-progress'), links = $$('.nav-links a');
  const sections = links.map((a) => $(a.hash));
  const onScroll = () => {
    nav.classList.toggle('clear', scrollY <= 24);
    bar.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`;
    const here = sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.45);
    links.forEach((a, i) => a.classList.toggle('here', i === here));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (calm.matches) addEventListener('motion', lively, { once: true }); else lively();
}

function lively() {
  /* These play once, when the visitor reaches them */
  const scenes = $$('.matrix, .alerts, .funnel, .paper');
  scenes.forEach((el) => el.classList.add('wait'));
  $$('.matrix td.on').forEach((td, i) => td.style.setProperty('--i', i));
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.querySelector('.wait').classList.remove('wait');
    seen.unobserve(e.target);
  }), { rootMargin: '0px 0px -18% 0px' });
  scenes.forEach((el) => seen.observe(el.closest('.tool, .matrix-wrap')));

  /* The ticker speeds up with the page */
  const ticker = $('.ticker-row').getAnimations()[0];
  let from = scrollY, speed = 0;
  requestAnimationFrame(function frame() {
    speed += (Math.abs(scrollY - from) * 0.35 - speed) * 0.08;
    from = scrollY;
    if (ticker && scrollY < innerHeight * 3) ticker.playbackRate = 1 + Math.min(speed, 9);
    requestAnimationFrame(frame);
  });

  $$('[data-count]').forEach((el) => {
    const to = +el.dataset.count, began = performance.now();
    requestAnimationFrame(function frame(ms) {
      const t = clamp((ms - began) / 1100, 0, 1);
      el.textContent = Math.round(to * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(frame);
    });
  });

  if (!mouse.matches) return;

  $$('[data-tilt]').forEach((el) => {
    const max = +el.dataset.tilt;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(1100px) rotateY(${x * max * 2}deg) rotateX(${-y * max * 2}deg)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.22}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`;
    });
    el.addEventListener('pointerleave', () => { el.style.translate = ''; });
  });

  const ring = $('#cursor'), dot = $('#cursor-dot'), text = ring.firstElementChild;
  let x = 0, y = 0, rx = 0, ry = 0, shown = false;
  addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; rx = x; ry = y; document.body.classList.add('has-cursor'); }
    dot.style.transform = `translate(${x}px,${y}px)`;
    const label = e.target.closest?.('[data-cursor]');
    ring.classList.toggle('label', !!label);
    ring.classList.toggle('on', !label && !!e.target.closest?.('a, button'));
    text.textContent = label ? label.dataset.cursor : '';
  }, { passive: true });
  requestAnimationFrame(function frame() {
    rx += (x - rx) * 0.2; ry += (y - ry) * 0.2;
    ring.style.transform = `translate(${rx}px,${ry}px)`;
    requestAnimationFrame(frame);
  });
}

/* ── A device that asks for less motion gets a button for all of it ── */
function motionButton() {
  const button = $('#motion');
  if (!calm.asked) return;
  const name = () => { button.textContent = calm.matches ? 'Turn on motion' : 'Less motion'; };
  button.hidden = false; name();
  button.addEventListener('click', () => {
    if (calm.matches) { wish('all'); moveAll(); name(); } else { wish(null); location.reload(); }
  });
}

/* ── The time where Ersin is, so a visitor knows when to expect an answer ── */
function clock() {
  const faces = $$('#clock, .clock');
  const format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
  const show = () => {
    const now = new Date();
    faces.forEach((face) => { face.textContent = format.format(now); });
    setTimeout(show, 60000 - (now % 60000));
  };
  show();
}

/* ── Leave requests: the visitor plays the manager ── */
function approval() {
  const button = $('#approve');
  button.addEventListener('click', () => {
    button.textContent = 'Approved';
    button.classList.add('done');
    button.setAttribute('aria-disabled', 'true');
  });
}

/* ── Fee calculator: whole ringgit, three terms, sample prices ── */
function calculator() {
  const level = $('#calc-level'), award = $('#calc-award');
  const money = (n) => `RM ${n.toLocaleString('en-US')}`;
  const update = () => {
    const year = level.value * 3, saved = Math.round((year * award.value) / 100);
    $('#calc-share').textContent = `${award.value}%`;
    $('#calc-pay').textContent = money(year - saved);
    $('#calc-save').textContent = money(saved);
    $('#calc-fill').style.transform = `scaleX(${1 - award.value / 100})`;
  };
  level.addEventListener('change', update);
  award.addEventListener('input', update);
  update();
}

/* ── Contact form ── */
function contactForm() {
  const form = $('#contact-form'), status = $('#form-status');
  if (!form) return; /* the static copy has no form */
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, {
        method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' },
      });
      const { message, errors } = await response.json();
      status.textContent = message;
      if (response.ok) form.reset();
      for (const name of ['name', 'email', 'message']) {
        form.elements[name].setAttribute('aria-invalid', name in (errors ?? {}));
      }
    } catch {
      status.textContent = navigator.onLine
        ? 'The message was not sent. Reload the page and try again.'
        : 'No connection. Check your internet and send again.';
    }
    button.disabled = false;
  });
}

textSize();
opening();
motionButton();
contactForm();
calculator();
approval();
clock();
menu();
details();
stages();
headline();
